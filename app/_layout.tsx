import "../lib/location";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import {
  configureNotifications,
  initializeNotifications,
  registerNotificationActions,
} from "../modules/ai-calls";

export default function Layout() {
  useEffect(() => {
    configureNotifications();

    async function initialize() {
      try {
        await initializeNotifications();
        await registerNotificationActions();
      } catch (error) {
        console.error("AI Calls initialization error:", error);
      }
    }

    initialize();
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
