import Constants from "expo-constants";

const rawUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.apiUrl ||
  "http://185.167.217.93:3000";

const API_URL = `${/^https?:\/\//i.test(rawUrl) ? "" : "http://"}${rawUrl}`.replace(/\/$/, "");
const TIMEOUT_MS = 30000;

export async function ai(action: string, payload: any) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}/ai`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ action, payload }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let data: any = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(`Сервер вернул не JSON (HTTP ${response.status}): ${rawText.slice(0, 120)}`);
    }

    if (!response.ok) {
      throw new Error(data?.error || `Ошибка сервера HTTP ${response.status}`);
    }
    return data;
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error("Таймаут запроса (30 сек). Проверь, запущен ли сервер на порту 3000.");
    }
    if (error?.message?.includes("Network request failed")) {
      throw new Error("Нет связи с сервером. На Android для http:// нужен usesCleartextTraffic или HTTPS.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
