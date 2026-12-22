import "../lib/location";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import {
  configureNotifications,
  registerNotificationActions,
} from "../modules/ai-calls";

export default function Layout() {
  useEffect(() => {
    configureNotifications();

    registerNotificationActions().catch((error) => {
      console.warn("Could not register notification actions:", error);
    });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
        }}
      />
    </SafeAreaProvider>
  );
}
