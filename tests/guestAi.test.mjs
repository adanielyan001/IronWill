import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { createApp } from "../server/index.mjs";
import { ai, AIUnavailable } from "../lib/ai.ts";

async function start(t, env, provider) {
  const server = createApp(env, provider).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  return "http://127.0.0.1:" + server.address().port;
}

test("fresh clients use all AI features without operator input and renew an invalid session once", async t => {
  globalThis.__DEV__ = true;
  const origin = await start(t, { AI_GUEST_ACCESS: "true", GROQ_API_KEY: "test-only" },
    async (_, action) => ({ action }));
  const old = process.env.EXPO_PUBLIC_AI_PROXY_URL;
  process.env.EXPO_PUBLIC_AI_PROXY_URL = origin;
  t.after(() => {
    if (old === undefined) delete process.env.EXPO_PUBLIC_AI_PROXY_URL;
    else process.env.EXPO_PUBLIC_AI_PROXY_URL = old;
    delete globalThis.__DEV__;
  });
  const fetchReal = globalThis.fetch;
  let issued = 0;
  let expire = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/session")) issued++;
    if (url.endsWith("/ai") && expire) {
      expire = false;
      return new Response(null, { status: 401 });
    }
    return fetchReal(url, init);
  });
  const modes = ["coach", "study", "plan", "recovery"];
  assert.deepEqual(await Promise.all(modes.map(mode => ai(mode, { language: "en" }))), modes.map(action => ({ action })));
  assert.equal(issued, 1);
  expire = true;
  assert.deepEqual(await ai("coach", {}), { action: "coach" });
  assert.equal(issued, 2);
  delete process.env.EXPO_PUBLIC_AI_PROXY_URL;
  await assert.rejects(ai("coach", {}), error => error instanceof AIUnavailable && !/proxy|token|API key/i.test(error.message));
});

test("guest mode is explicit, provider access requires a session and guest quotas span sessions", async t => {
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  const closed = await start(t, { GROQ_API_KEY: "test-only" });
  assert.equal((await fetch(closed + "/session", { method: "POST" })).status, 503);
  const origin = await start(t, { GROQ_API_KEY: "test-only", AI_GUEST_ACCESS: "true" }, async () => ({ text: "ok" }));
  const issue = () => fetch(origin + "/session", { method: "POST" });
  const call = token => fetch(origin + "/ai", { method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ action: "coach", payload: {} }) });
  assert.equal((await call("invalid")).status, 401);
  const a = await (await issue()).json();
  const b = await (await issue()).json();
  assert.notEqual(a.token, b.token);
  assert.ok(a.expiresAt > Date.now());
  for (let i = 0; i < 20; i++) assert.equal((await call(a.token)).status, 200);
  assert.equal((await call(a.token)).status, 429);
  for (let i = 0; i < 10; i++) assert.equal((await call(b.token)).status, 200);
  assert.equal((await call(b.token)).status, 429);
});
