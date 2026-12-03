import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { AICallSoundTemplate } from "./types";

export const AI_CALL_CHANNELS: Record<
  AICallSoundTemplate,
  { id: string; name: string; sound: string }
> = {
  go_home: {
    id: "ai-calls-go-home",
    name: "IronWill — Пора домой",
    sound: "go_home.wav",
  },
  tasks_pending: {
    id: "ai-calls-tasks-pending",
    name: "IronWill — Задачи на сегодня",
    sound: "tasks_pending.wav",
  },
  task_start: {
    id: "ai-calls-task-start",
    name: "IronWill — Начало задачи",
    sound: "task_start.wav",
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
  const permission = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowSound: true,
      allowBadge: true,
      allowCriticalAlerts: true,
    },
  });
  if (!permission.granted) {
    throw new Error("Notification permission denied");
  }

  if (Platform.OS === "android") {
    for (const ch of Object.values(AI_CALL_CHANNELS)) {
      await Notifications.setNotificationChannelAsync(ch.id, {
        name: ch.name,
        importance: Notifications.AndroidImportance.MAX,
        sound: ch.sound,
        vibrationPattern: [0, 600, 300, 600, 300, 900],
        enableVibrate: true,
        bypassDnd: true,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  }
}

export async function registerNotificationActions() {
  await Notifications.setNotificationCategoryAsync("AI_CALL", [
    {
      identifier: "DONE",
      buttonTitle: "✓ Выполнил",
      options: { opensAppToForeground: false },
    },
    {
      identifier: "SNOOZE",
      buttonTitle: "⏰ +10 мин",
      options: { opensAppToForeground: false },
    },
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

  const channel = AI_CALL_CHANNELS[soundTemplate] ?? AI_CALL_CHANNELS.task_start;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `📞 IronWill — ${title}`,
      body: message,
      sound: channel.sound,
      priority: Notifications.AndroidNotificationPriority.MAX,
      interruptionLevel: "timeSensitive",
      categoryIdentifier: "AI_CALL",
      data: {
        type: "TASK_CALL",
        callId,
        taskId,
        soundTemplate,
        title,
        message,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: scheduledAt,
      channelId: channel.id,
    },
  });
}

export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
