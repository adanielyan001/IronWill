import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AI_CALL_CHANNELS,
  initializeNotifications,
  notifee,
  type AICallSoundTemplate,
} from "../modules/ai-calls";
import {
  AndroidCategory,
  AndroidImportance,
  RepeatFrequency,
  TriggerType,
} from "@notifee/react-native";
import { generateGoalReminder } from "./ai";
import { parseDailyReminderTime } from "./reminderTime";

const REMINDER_ID_KEY = "ironwill_daily_goal_reminder_id";

type Settings = {
  notifications: boolean;
  dailyGoalReminder: boolean;
  returnTime: string;
  language: string;
};

function getFallbackReminderText(
  lang: string,
  hasPendingTasks: boolean,
  pendingCount: number
): string {
  if (hasPendingTasks) {
    if (lang === "ru") {
      return `Ты ещё не выполнил свои задачи на сегодня (осталось: ${pendingCount}). Пора вернуться к цели!`;
    }
    if (lang === "hy") {
      return `Դու դեռ չես ավարտել այսօրվա առաջադրանքները (մնացել է՝ ${pendingCount})։ Ժամանակն է գործելու։`;
    }
    return `You still have ${pendingCount} unfinished task(s) for today. Time to lock in!`;
  }
  if (lang === "ru") return "Тебе пора домой. Проверь свой план на завтра.";
  if (lang === "hy") return "Ժամանակն է տուն գնալ և ստուգել վաղվա պլանը։";
  return "Time to head home and review your plan.";
}

function nextTriggerTimestamp(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date();
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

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
      await notifee.cancelNotification(oldNotificationId);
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

  const pendingCount = tasks.filter((t) => !t.done).length;
  const hasPendingTasks = pendingCount > 0;
  const soundTemplate: AICallSoundTemplate = hasPendingTasks
    ? "tasks_pending"
    : "go_home";
  const channel = AI_CALL_CHANNELS[soundTemplate];

  let message: string;
  try {
    message = await generateGoalReminder({
      goal,
      tasks,
      language: settings.language,
      returnTime: settings.returnTime,
    });
  } catch {
    message = getFallbackReminderText(settings.language, hasPendingTasks, pendingCount);
  }

  if (oldNotificationId) {
    await notifee.cancelNotification(oldNotificationId);
    await AsyncStorage.removeItem(REMINDER_ID_KEY);
  }

  const title =
    settings.language === "ru"
      ? hasPendingTasks
        ? "Невыполненные задачи"
        : "Пора домой"
      : "Daily AI Call";

  const notificationId = "ironwill_daily_goal_call";

  await notifee.createTriggerNotification(
    {
      id: notificationId,
      title: `📞 IronWill — ${title}`,
      body: message,
      data: {
        type: "daily-goal-reminder",
        callId: notificationId,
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
          { title: "✓ Открыть задачи", pressAction: { id: "DONE" } },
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
      timestamp: nextTriggerTimestamp(time.hour, time.minute),
      repeatFrequency: RepeatFrequency.DAILY,
      alarmManager: {
        allowWhileIdle: true,
      },
    }
  );

  await AsyncStorage.setItem(REMINDER_ID_KEY, notificationId);
}
