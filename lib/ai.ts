type Session = { token: string; expiresAt: number };
let cached: Session | undefined;
let pending: Promise<Session> | undefined;

export class AIUnavailable extends Error {}

const messages = {
  en: ["AI is temporarily unavailable. Please try again later.", "AI is busy. Please try again later."],
  ru: ["ИИ временно недоступен. Попробуйте позже.", "ИИ перегружен. Попробуйте позже."],
  hy: ["AI-ն ժամանակավորապես անհասանելի է։ Փորձիր ավելի ուշ։", "AI-ն զբաղված է։ Փորձիր ավելի ուշ։"],
};

export async function ai(action: "plan" | "recovery" | "coach" | "study", payload: object) {
  const lang = "language" in payload ? payload.language : "en";
  const [unavailable, busy] = messages[lang === "hy" || lang === "ru" ? lang : "en"];
  try {
    const url = new URL(process.env.EXPO_PUBLIC_AI_PROXY_URL ?? "");
    const loopback = __DEV__ && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((!loopback && url.protocol !== "https:") || url.username || url.password) throw new Error();
    async function newSession(): Promise<Session> {
      const response = await fetch(url.origin + "/session", { method: "POST", redirect: "error" });
      if (!response.ok) throw new AIUnavailable(response.status === 429 ? busy : unavailable);
      const session = await response.json();
      if (typeof session.token !== "string" || !session.token || !Number.isFinite(session.expiresAt)) throw new Error();
      cached = session;
      return session;
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const session = cached && cached.expiresAt > Date.now() + 5000 ? cached :
        await (pending ??= newSession().finally(() => { pending = undefined; }));
      const response = await fetch(url.origin + "/ai", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.token },
        body: JSON.stringify({ action, payload }), redirect: "error",
      });
      if (response.ok) return await response.json();
      if (response.status !== 401) throw new AIUnavailable(response.status === 429 ? busy : unavailable);
      if (cached === session) cached = undefined;
    }
  } catch (error) {
    if (error instanceof AIUnavailable) throw error;
  }
  throw new AIUnavailable(unavailable);
}
