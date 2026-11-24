import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const key = "ironwill.proxy.access.v1";
let sessionToken = "";

export async function getAccessToken() {
  return Platform.OS === "web" ? sessionToken : (await SecureStore.getItemAsync(key)) ?? "";
}

export async function setAccessToken(value: string) {
  const token = value.trim();
  if (Platform.OS === "web") sessionToken = token;
  else if (token) await SecureStore.setItemAsync(key, token);
  else await SecureStore.deleteItemAsync(key);
}
