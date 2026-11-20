import Constants from "expo-constants";

const configuredUrl = Constants.expoConfig?.extra?.apiUrl || "";
const API_URL = configuredUrl
  ? `${/^https?:\/\//i.test(configuredUrl) ? "" : "http://"}${configuredUrl}`.replace(/\/$/, "")
  : "";
const TIMEOUT_MS = 30000;

export async function ai(action: string, payload: any) {
  if (!API_URL) throw new Error("AI server URL is missing. Set extra.apiUrl in app.json.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error || `AI server returned HTTP ${response.status}`);
    return data;
  } catch (error: any) {
    if (error?.name === "AbortError") throw new Error("AI request timed out. Check that the AI server is running and reachable.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
