import notifee, {
  AndroidCategory,
  AndroidImportance,
  AndroidVisibility,
  AuthorizationStatus,
  EventType,
  TriggerType,
} from "@notifee/react-native";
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

  const settings = await notifee.requestPermission({
    alert: true,
    sound: true,
    badge: true,
    criticalAlert: true,
  });

  if (
    settings.authorizationStatus === AuthorizationStatus.DENIED
  ) {
    throw new Error("Notification permission denied");
  }

  if (Platform.OS === "android") {
    for (const ch of Object.values(AI_CALL_CHANNELS)) {
      await notifee.createChannel({
        id: ch.id,
        name: ch.name,
        importance: AndroidImportance.HIGH,
        sound: ch.androidSound,
        vibration: true,
        vibrationPattern: [600, 300, 600, 300, 900],
        bypassDnd: true,
        visibility: AndroidVisibility.PUBLIC,
      });
    }
  }
}

export async function registerNotificationActions() {
  await notifee.setNotificationCategories([
    {
      id: "AI_CALL",
      actions: [
        { id: "DONE", title: "✓ Выполнил" },
        { id: "SNOOZE", title: "⏰ +10 мин" },
      ],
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

  await notifee.createTriggerNotification(
    {
      id: callId,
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
      android: {
        channelId: channel.id,
        category: AndroidCategory.CALL,
        importance: AndroidImportance.HIGH,
        sound: channel.androidSound,
        loopSound: true,
        ongoing: true,
        autoCancel: false,
        pressAction: { id: "default", launchActivity: "default" },
        fullScreenAction: { id: "default", launchActivity: "default" },
        actions: [
          { title: "✓ Выполнил", pressAction: { id: "DONE" } },
          { title: "⏰ +10 мин", pressAction: { id: "SNOOZE" } },
        ],
      },
      ios: {
        sound: channel.iosSound,
        interruptionLevel: "timeSensitive",
        categoryId: "AI_CALL",
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: scheduledAt.getTime(),
      alarmManager: {
        allowWhileIdle: true,
      },
    }
  );

  return callId;
}

export async function cancelNotification(notificationId: string) {
  await notifee.cancelNotification(notificationId);
}

export { notifee, EventType };
