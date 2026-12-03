import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function initializeNotifications() {
  configureNotifications();
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Notification permission denied");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("ai-calls", {
      name: "IronWill AI Calls",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
      vibrationPattern: [0, 500, 300, 500, 300, 800],
      lockscreenVisibility:
        Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
}

export async function registerNotificationActions() {
  await Notifications.setNotificationCategoryAsync("AI_CALL", [
    {
      identifier: "DONE",
      buttonTitle: "✓ Done",
      options: { opensAppToForeground: false },
    },
    {
      identifier: "SNOOZE",
      buttonTitle: "⏰ +10m",
      options: { opensAppToForeground: false },
    },
  ]);
}

export async function scheduleNotification(
  callId: string,
  title: string,
  message: string,
  scheduledAt: Date,
  taskId?: string
) {
  if (scheduledAt.getTime() <= Date.now()) {
    throw new Error("AI Call time must be in the future");
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `🦁 IronWill — ${title}`,
      body: message,
      sound: "default",
      priority: Notifications.AndroidNotificationPriority.MAX,
      categoryIdentifier: "AI_CALL",
      data: {
        type: "TASK_CALL",
        callId,
        taskId,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: scheduledAt,
      channelId: "ai-calls",
    },
  });
}

export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "sounds": [
            "./assets/sounds/go_home.wav",
            "./assets/sounds/tasks_pending.wav",
            "./assets/sounds/task_start.wav"
          ]
        }
      ]
    ]
  }
}
