import Constants from "expo-constants";

const API_URL = (Constants.expoConfig?.extra?.apiUrl || "").replace(/\/$/, "");

export async function ai(action: string, payload: any) {
  if (!API_URL || API_URL.includes("YOUR_SERVER_IP")) {
    throw new Error("Укажи apiUrl в app.json.");
  }
  const r = await fetch(`${API_URL}/ai`, {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({ action, payload })
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}