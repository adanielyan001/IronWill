import "../lib/location";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import {
  configureNotifications,
  initializeNotifications,
  registerNotificationActions,
  completeAICall,
  snoozeAICall,
  getAICall,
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

    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        async (response) => {
          const data = response.notification.request.content.data as {
            callId?: string;
            taskId?: string;
          };
          const callId = data?.callId;
          if (!callId) return;

          if (response.actionIdentifier === "DONE") {
            await getAICall(callId);
            await completeAICall(callId);
          } else if (response.actionIdentifier === "SNOOZE") {
            await snoozeAICall(callId, 10);
          }
        }
      );

    return () => subscription.remove();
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
