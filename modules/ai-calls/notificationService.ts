import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { AICallSoundTemplate } from "./types";

export const AI_CALL_CHANNELS: Record<
  AICallSoundTemplate,
  { id: string; name: string; androidSound: string; iosSound: string }
> = {
  go_home: {
    id: "ai-calls-go-home-v2",
    name: "IronWill — Пора домой",
    androidSound: "go_home",
    iosSound: "go_home.wav",
  },
  tasks_pending: {
    id: "ai-calls-tasks-pending-v2",
    name: "IronWill — Задачи на сегодня",
    androidSound: "tasks_pending",
    iosSound: "tasks_pending.wav",
  },
  task_start: {
    id: "ai-calls-task-start-v2",
    name: "IronWill — Начало задачи",
    androidSound: "task_start",
    iosSound: "task_start.wav",
  },
};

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

  const permissions = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
      allowCriticalAlerts: true,
    },
  });
  if (!permissions.granted) {
    throw new Error("Notification permission denied");
  }

  if (Platform.OS === "android") {
    for (const channel of Object.values(AI_CALL_CHANNELS)) {
      await Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        importance: Notifications.AndroidImportance.HIGH,
        sound: channel.androidSound,
        vibrationPattern: [600, 300, 600, 300, 900],
        bypassDnd: true,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  }
}

export async function registerNotificationActions() {
  await Notifications.setNotificationCategoryAsync("AI_CALL", [
    { identifier: "DONE", buttonTitle: "✓ Выполнил" },
    { identifier: "SNOOZE", buttonTitle: "⏰ +10 мин" },
  ]);
}

export async function scheduleNotification(
  callId: string,
  title: string,
  message: string,
  scheduledAt: Date,
  taskId?: string,
  soundTemplate: AICallSoundTemplate = "task_start"
) {
  if (scheduledAt.getTime() <= Date.now()) {
    throw new Error("AI Call time must be in the future");
  }

  const channel =
    AI_CALL_CHANNELS[soundTemplate] ?? AI_CALL_CHANNELS.task_start;

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: `📞 IronWill — ${title}`,
      body: message,
      data: {
        type: "TASK_CALL",
        callId,
        taskId: taskId ?? "",
        soundTemplate,
        title,
        message,
      },
      sound: channel.iosSound,
      categoryIdentifier: "AI_CALL",
      interruptionLevel: "timeSensitive",
      priority: "max",
      vibrate: [600, 300, 600, 300, 900],
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: scheduledAt,
      channelId: channel.id,
    },
  });

  return notificationId;
}

export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
  await Notifications.dismissNotificationAsync(notificationId);
}
