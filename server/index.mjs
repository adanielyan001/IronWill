import "dotenv/config";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { pathToFileURL } from "node:url";
import express from "express";
import cors from "cors";

const instructions = {
  plan: 'Create at most three achievable tasks for today. Adapt to the goal, deadline, schedule, energy and history. Return {"tasks":[{"title":"...","time":"18:00","min":25,"quiz":[{"q":"...","a":"..."}]}]}.',
  recovery: 'Simplify each unfinished task into a five-minute step, considering the reason. Preserve input IDs. Return {"tasks":[{"id":"...","title":"...","min":5}]}.',
  study: 'Create up to eight flashcards from the supplied material. Return {"cards":[{"q":"...","a":"..."}]}.',
  coach: "Give a practical next step in up to four sentences. Use the saved exchanges and coach style when relevant.",
};
const digest = value => createHash("sha256").update(value).digest();

async function askProvider(env, action, payload) {
  const json = action !== "coach";
  const system = "You are the respectful IronWill goal coach. Respond in " +
    (["en", "hy", "ru"].includes(payload.language) ? payload.language : "ru") + ". " + instructions[action];
  const groq = Boolean(env.GROQ_API_KEY);
  const url = groq ? "https://api.groq.com/openai/v1/chat/completions" :
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
  const content = JSON.stringify(payload);
  const body = groq ? {
    model: "openai/gpt-oss-20b", messages: [{ role: "system", content: system }, { role: "user", content }],
    ...(json && { response_format: { type: "json_object" } }),
  } : {
    systemInstruction: { parts: [{ text: system }] }, contents: [{ parts: [{ text: content }] }],
    generationConfig: json ? { responseMimeType: "application/json" } : {},
  };
  const response = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(45000),
    headers: { "Content-Type": "application/json", ...(groq ? { Authorization: "Bearer " + env.GROQ_API_KEY } : { "x-goog-api-key": env.GEMINI_API_KEY }) },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Upstream request failed");
  const data = await response.json();
  const raw = groq ? data.choices?.[0]?.message?.content : data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("Empty upstream response");
  return json ? JSON.parse(raw.replace(/^```json\s*/i, "").replace(/\s*```$/, "")) : { text: raw.trim() };
}

export function createApp(env = process.env, provider = askProvider) {
  const tokens = (env.AI_ACCESS_TOKENS ?? "").split(",").map(s => s.trim()).filter(s => s.length >= 32).map(digest);
  const origins = (env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).filter(Boolean);
  const quotas = new Map();
  const guests = new Map();
  const issuances = new Map();
  let minute = -1;
  let day = -1;
  let guestMinuteCalls = 0;
  let guestDailyCalls = 0;
  const guestAccess = env.AI_GUEST_ACCESS === "true";
  const configured = Boolean(env.GROQ_API_KEY || env.GEMINI_API_KEY);
  function refreshWindows(now) {
    if (minute !== Math.floor(now / 60000)) {
      minute = Math.floor(now / 60000);
      guestMinuteCalls = 0;
      issuances.clear();
      for (const [key, session] of guests) if (session.expiresAt <= now) guests.delete(key);
    }
    if (day !== Math.floor(now / 86400000)) {
      day = Math.floor(now / 86400000);
      guestDailyCalls = 0;
    }
  }
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: origins }));
  app.get("/health", (_, res) => res.json({ ok: true }));
  app.post("/session", (req, res) => {
    if (!guestAccess || !configured) return res.sendStatus(503);
    const now = Date.now();
    refreshWindows(now);
    const source = req.socket.remoteAddress;
    const issued = issuances.get(source) ?? 0;
    if (issued >= 20 || guests.size >= 1000 || guestDailyCalls >= 500) return res.sendStatus(429);
    const token = randomBytes(32).toString("base64url");
    const expiresAt = now + 3600000;
    guests.set(digest(token).toString("hex"), { expiresAt, used: 0, minute });
    issuances.set(source, issued + 1);
    return res.set("Cache-Control", "no-store").json({ token, expiresAt });
  });
  app.post("/ai", (req, res, next) => {
    if ((!tokens.length && !guestAccess) || !configured) return res.sendStatus(503);
    const bearer = /^Bearer (\S+)$/.exec(req.get("authorization") ?? "");
    const hash = bearer && digest(bearer[1]);
    const identity = hash ? tokens.findIndex(token => timingSafeEqual(hash, token)) : -1;
    const now = Date.now();
    if (identity < 0) {
      refreshWindows(now);
      const session = hash && guests.get(hash.toString("hex"));
      if (!session || session.expiresAt <= now) return res.sendStatus(401);
      if (session.minute !== minute) { session.minute = minute; session.used = 0; }
      if (session.used >= 20 || guestMinuteCalls >= 30 || guestDailyCalls >= 500) return res.sendStatus(429);
      session.used++;
      guestMinuteCalls++;
      guestDailyCalls++;
      return next();
    }
    let quota = quotas.get(identity);
    if (!quota || now >= quota.until) quotas.set(identity, quota = { until: now + 60000, used: 0 });
    if (++quota.used > 20) return res.sendStatus(429);
    next();
  }, express.json({ limit: "128kb" }), async (req, res) => {
    const { action, payload } = req.body ?? {};
    if (typeof action !== "string" || !Object.hasOwn(instructions, action) || !payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.sendStatus(400);
    }
    try { res.set("Cache-Control", "no-store").json(await provider(env, action, payload)); }
    catch { res.status(502).json({ error: "AI provider unavailable" }); }
  });
  app.use((error, req, res, next) => res.sendStatus(error.status === 413 ? 413 : 400));
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
}
