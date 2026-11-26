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

useEffect(() => {
  configureNotifications();

  async function initialize() {
    try {
      await initializeNotifications();
      await registerNotificationActions();
    } catch (error) {
      console.error(
        "AI Calls initialization error:",
        error
      );
    }
  }

  initialize();

  const subscription =
    Notifications.addNotificationResponseReceivedListener(
      async (response) => {
        const data =
          response.notification.request.content.data;

        const callId = data.callId as string | undefined;

        if (!callId) return;

        const action = response.actionIdentifier;

        if (action === "DONE") {
          const call = await getAICall(callId);

          if (call?.taskId) {
            // TODO: connect this to your existing task service.
            // Mark the actual task as completed in your database.
          }

          await completeAICall(callId);
        }

        if (action === "SNOOZE") {
          await snoozeAICall(callId, 10);
        }

        // DEFAULT_ACTION means the user opened the notification.
        if (
          action ===
          Notifications.DEFAULT_ACTION_IDENTIFIER
        ) {
          // TODO: navigate to the relevant task or AI Call screen.
        }
      }
    );

  return () => subscription.remove();
}, []);
