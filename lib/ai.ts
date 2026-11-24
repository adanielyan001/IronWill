import { getAccessToken } from "./proxyAccess";

export async function ai(action: "plan" | "recovery" | "coach" | "study", payload: object) {
  const endpoint = process.env.EXPO_PUBLIC_AI_PROXY_URL;
  if (!endpoint) throw new Error("Set EXPO_PUBLIC_AI_PROXY_URL to the AI proxy origin.");
  const url = new URL(endpoint);
  const local = __DEV__ && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== "https:" && !local)) throw new Error("The AI proxy requires HTTPS.");
  const token = await getAccessToken();
  if (!token) throw new Error("Enter your AI proxy access token in goal setup or Settings.");
  const response = await fetch(new URL("/ai", url.origin).toString(), {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ action, payload }), redirect: "error",
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error("Update your AI proxy access token in goal setup or Settings.");
    throw new Error(`AI request failed (${response.status}).`);
  }
  return response.json();
}
