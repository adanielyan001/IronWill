
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Поведение уведомлений, когда приложение открыто
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Инициализация системы
export async function initializeAICalls() {
  const permission =
    await Notifications.requestPermissionsAsync();

  if (!permission.granted) {
    throw new Error("Notification permission denied");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      "ai-calls",
      {
        name: "IronWill AI Calls",
        importance: Notifications.AndroidImportance.MAX,
        sound: "default",
        vibrationPattern: [0, 500, 300, 500, 300, 800],
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      }
    );
  }
}

// Создать AI Call
export async function createAICall({
  taskId,
  title,
  message,
  scheduledAt,
}: {
  taskId: string;
  title: string;
  message: string;
  scheduledAt: Date;
}) {
  if (scheduledAt.getTime() <= Date.now()) {
    throw new Error("AI Call time must be in the future");
  }

  const notificationId =
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🦁 IronWill — ${title}`,
        body: message,
        sound: "default",
        priority: Notifications.AndroidNotificationPriority.MAX,
        categoryIdentifier: "AI_CALL",
        data: {
          type: "TASK_CALL",
          taskId,
        },
      },

      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: scheduledAt,
        channelId: "ai-calls",
      },
    });

  return notificationId;
}

// Отменить вызов, если задача выполнена
export async function cancelAICall(
  notificationId: string
) {
  await Notifications.cancelScheduledNotificationAsync(
    notificationId
  );
}

// Отложить вызов
export async function snoozeAICall(
  taskId: string,
  title: string,
  message: string,
  minutes = 10
) {
  return createAICall({
    taskId,
    title,
    message,
    scheduledAt: new Date(
      Date.now() + minutes * 60 * 1000
    ),
  });
}
