import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { createApp } from "../server/index.mjs";

test("proxy authenticates before dispatch, restricts actions and suppresses upstream errors", async t => {
  const token = randomBytes(32).toString("hex");
  const called = [];
  const server = createApp({ AI_ACCESS_TOKENS: token, GROQ_API_KEY: "test-only" }, async (_env, action) => {
    called.push(action);
    if (action === "study") throw new Error("private upstream detail");
    return { text: "Take a short walk." };
  }).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = (action, access) => fetch("http://127.0.0.1:" + server.address().port + "/ai", {
    method: "POST", headers: { "Content-Type": "application/json", ...(access && { Authorization: "Bearer " + access }) },
    body: JSON.stringify({ action, payload: { language: "en" } }),
  });
  assert.equal((await post("coach")).status, 401);
  assert.equal((await post("coach", "wrong")).status, 401);
  assert.equal((await post("invalid", token)).status, 400);
  assert.deepEqual(await (await post("coach", token)).json(), { text: "Take a short walk." });
  const failed = await post("study", token);
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private upstream detail/);
  assert.deepEqual(called, ["coach", "study"]);
  for (let i = 3; i < 20; i++) await post("coach", token);
  assert.equal((await post("coach", token)).status, 429);
});
