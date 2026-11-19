import Constants from "expo-constants";

const API_URL = (Constants.expoConfig?.extra?.apiUrl || "").replace(/\/$/, "");
const TIMEOUT_MS = 20000;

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
