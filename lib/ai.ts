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

