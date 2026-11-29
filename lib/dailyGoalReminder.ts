import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { initializeNotifications } from "../modules/ai-calls";
import { generateGoalReminder } from "./ai";
import { parseDailyReminderTime } from "./reminderTime";

const REMINDER_ID_KEY = "ironwill_daily_goal_reminder_id";

type Settings = {
  notifications: boolean;
  dailyGoalReminder: boolean;
  returnTime: string;
  language: string;
};

export async function scheduleDailyGoalReminder({
  settings,
  goal,
  tasks,
}: {
  settings: Settings;
  goal: string;
  tasks: { title: string; done: boolean; time: string }[];
}) {
  const oldNotificationId = await AsyncStorage.getItem(REMINDER_ID_KEY);
  if (!settings.dailyGoalReminder) {
    if (oldNotificationId) {
      await Notifications.cancelScheduledNotificationAsync(oldNotificationId);
      await AsyncStorage.removeItem(REMINDER_ID_KEY);
    }
    return;
  }

  if (!settings.notifications) {
    throw new Error("Enable notifications before scheduling the daily reminder.");
  }
  if (!goal.trim()) {
    throw new Error("Set a goal before scheduling its daily reminder.");
  }
  const time = parseDailyReminderTime(settings.returnTime);

  await initializeNotifications();
  const message = await generateGoalReminder({
    goal,
    tasks,
    language: settings.language,
    returnTime: settings.returnTime,
  });

  if (oldNotificationId) {
    await Notifications.cancelScheduledNotificationAsync(oldNotificationId);
    await AsyncStorage.removeItem(REMINDER_ID_KEY);
  }
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "IronWill — Daily goal reminder",
      body: message,
      sound: "default",
      data: { type: "daily-goal-reminder" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
      channelId: "ai-calls",
    },
  });

  try {
    await AsyncStorage.setItem(REMINDER_ID_KEY, notificationId);
  } catch (error) {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    throw error;
  }
}
