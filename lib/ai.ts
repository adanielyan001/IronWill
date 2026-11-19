import Constants from "expo-constants";

const API_URL = (Constants.expoConfig?.extra?.apiUrl || "").replace(/\/$/, "");
const TIMEOUT_MS = 20000;

const GEMINI_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || "";
const MODEL = "gemini-2.5-flash";

export async function ai(action: string, payload: any) {
  if (!GEMINI_KEY) {
    throw new Error("Задай EXPO_PUBLIC_GEMINI_API_KEY в окружении.");
  }

  const prompt = `Action: ${action}\nPayload: ${JSON.stringify(payload)}\nОтветь строго валидным JSON без markdown-ограждений.`;

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );

  const data = await r.json();
  if (!r.ok) {
    throw new Error(data?.error?.message || `HTTP ${r.status}`);
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(text);
}

export async function ai(action: string, payload: unknown) {
  if (!API_URL || API_URL.includes("YOUR_SERVER_IP")) {
    throw new Error("Укажи apiUrl в app.json.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const r = await fetch(`${API_URL}/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
      signal: controller.signal,
    });

    const text = await r.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {}

    if (!r.ok) {
      throw new Error(data?.error || data?.message || `HTTP ${r.status}`);
    }
    return data;
  } catch (e: any) {
    if (e?.name === "AbortError") {
      throw new Error("Сервер AI не ответил вовремя (таймаут 20 сек).");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
