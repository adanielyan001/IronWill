import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Keyboard,
  Modal,
  PanResponder,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StudyTab as Study } from "../components/home/StudyTab";
import { ai } from "../lib/ai";
import { detectLanguage, LANGS, Lang, tr } from "../lib/i18n";
import {
  AppColors,
  contrastText,
  createThemeTokens,
  hslToHex,
  makeStyles,
} from "../lib/theme";
import { Settings, scheduleKeys, screenCopy } from "../lib/home";
import {
  ScheduleField,
  ScheduleKey,
  SchedulePicker,
} from "../components/home/SchedulePicker";
import { TaskQuiz } from "../components/home/TaskQuiz";
import {
  QuickSessionCard,
  quickProgress,
} from "../components/home/QuickSessionCard";
import { DailyEnergyPrompt } from "../components/home/DailyEnergyPrompt";
import { finishQuickStep, type QuickSession } from "../lib/quickSession";
import { disableHomeAssistant, enableHomeAssistant } from "../lib/location";
import { RouteMapScreen } from "../modules/route/mobile";

export type Task = {
  id: string;
  title: string;
  time: string;
  min: number;
  done: boolean;
  date: string;
  quiz?: { q: string; a: string }[];
  quickSteps?: number;
};

export type ChallengeState = {
  joined: boolean;
  day: number;
  lastCompletedDate?: string;
};

export type State = {
  goal: string;
  due: string;
  level?: number;
  levelSummary?: string;
  difficulty: number;
  tasks: Task[];
  xp: number;
  streak: number;
  lastStreakDate?: string;
  energy?: number;
  focusMinutes?: number;
  focusSessions?: number;
  quickSession?: QuickSession;
  challenge: ChallengeState;
};

type TabKey = "today" | "coach" | "study" | "profile";

const KEY = "ironwill_state_v2";
const SETTINGS_KEY = "ironwill_settings_v2";
const ONBOARDING_KEY = "ironwill_onboarding_done_v1";
const today = () => new Date().toISOString().slice(0, 10);

const localDateKey = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const shiftDate = (isoDate: string, deltaDays: number) => {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T00:00:00`)
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  return localDateKey(base);
};

const deadlineInDays = (days: number) => shiftDate(localDateKey(new Date()), days);

const formatDeadlineMeta = (isoDate: string, lang: Lang) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { readable: isoDate || "—", badge: "" };
  }
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date(`${localDateKey(new Date())}T00:00:00`);
  const diffDays = Math.round((target.getTime() - now.getTime()) / 86400000);
  const locale = lang === "ru" ? "ru-RU" : lang === "hy" ? "hy-AM" : "en-US";
  const readable = target.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const badge =
    diffDays === 0
      ? lang === "ru"
        ? "Сегодня"
        : lang === "hy"
        ? "Այսօր"
        : "Today"
      : diffDays > 0
      ? lang === "ru"
        ? `через ${diffDays} дн.`
        : lang === "hy"
        ? `${diffDays} օրից`
        : `in ${diffDays}d`
      : lang === "ru"
      ? `просрочено ${Math.abs(diffDays)} дн.`
      : lang === "hy"
      ? `ուշացած ${Math.abs(diffDays)} օր`
      : `${Math.abs(diffDays)}d overdue`;
  return { readable, badge };
};

function cleanMarkdown(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^#+\s*/gm, "")
    .trim();
}

const CHALLENGE_DAYS: Record<Lang, string[]> = {
  hy: [
    "20 րոպե կենտրոնացված սովորել առանց հեռախոսի",
    "30 րոպե ակտիվ մարզվել կամ քայլել",
    "1 ժամ առանց սոցիալական ցանցերի",
    "Ավարտել մեկ կիսատ թողած առաջադրանք",
    "25 րոպե կարդալ մասնագիտական գիրք",
    "Պլանավորել հաջորդ շաբաթվա 3 գլխավոր նպատակները",
    "45 րոպե խորը աշխատանք (Deep Work)",
    "Առանց շաքարի և արագ սննդի օր",
    "30 րոպե նոր հմտության պրակտիկա",
    "Մաքրել աշխատասեղանը և թվային ֆայլերը",
    "25 րոպե Dopamine-Free Focus սեսիա",
    "Կատարել օրվա ամենաբարդ գործը առաջինը",
    "40 րոպե մարզում + ձգումներ",
    "2 ժամ երեկոյան առանց էկրանների քնելուց առաջ",
    "Վերլուծել անցած 2 շաբաթվա առաջընթացը",
    "50 րոպե անընդմեջ աշխատանք մեկ նպատակի վրա",
    "Սովորել և կիրառել 1 նոր գաղափար",
    "Առավոտյան 30 րոպե առանց հեռախոսի արթնանալուց հետո",
    "Ավարտել բոլոր պլանավորված առաջադրանքները 100%",
    "35 րոպե ինտենսիվ ուսուցում",
    "Կարգավորել քնի ռեժիմը (8 ժամ)",
    "1 ժամ ստեղծագործական կամ նախագծային աշխատանք",
    "Առանց բողոքելու և հետաձգելու օր",
    "45 րոպե ֆիզիկական ակտիվություն",
    "Կրկնել և ամրապնդել սովորած նյութը",
    "2×25 րոպե Focus Mode սեսիա",
    "Օգնել կամ կիսվել օգտակար գիտելիքով",
    "Ամփոփել ամսվա հիմնական ձեռքբերումները",
    "60 րոպե առավելագույն կենտրոնացում գլխավոր նպատակին",
    "Եզրափակիչ թեստ․ կատարել օրվա ամբողջ պլանը առանց շեղումների",
  ],
  ru: [
    "20 минут учёбы без телефона",
    "30 минут тренировки или активной ходьбы",
    "1 час без социальных сетей",
    "Завершить одно отложенное дело",
    "25 минут чтения профильной книги",
    "Спланировать 3 главные цели недели",
    "45 минут глубокой работы (Deep Work)",
    "День без фастфуда и лишнего сахара",
    "30 минут практики нового навыка",
    "Навести порядок на рабочем месте",
    "25 минут в режиме Dopamine-Free Focus",
    "Сделать самую сложную задачу первой",
    "40 минут тренировки и растяжки",
    "2 часа без экранов перед сном",
    "Проанализировать прогресс за 2 недели",
    "50 минут непрерывной работы над целью",
    "Изучить и применить 1 новую идею",
    "30 минут утром без смартфона",
    "Выполнить 100% задач на день",
    "35 минут интенсивного обучения",
    "Соблюсти режим сна (8 часов)",
    "1 час работы над личным проектом",
    "День без прокрастинации",
    "45 минут физической активности",
    "Повторить и закрепить изученное",
    "2×25 минут в Focus Mode",
    "Поделиться полезным опытом или помочь",
    "Подвести промежуточные итоги месяца",
    "60 минут максимального фокуса на главной цели",
    "Финальный день: выполнить план дня без отвлечений",
  ],
  en: [
    "20 minutes of focused study without phone",
    "30 minutes of workout or brisk walk",
    "1 hour without social media",
    "Finish one unfinished task",
    "25 minutes of reading",
    "Plan 3 main goals for the week",
    "45 minutes of Deep Work",
    "Zero junk food day",
    "30 minutes practicing a core skill",
    "Declutter workspace and digital files",
    "25-minute Dopamine-Free Focus session",
    "Complete the hardest task first",
    "40 minutes of training + mobility",
    "2 hours screen-free before sleep",
    "Review your 2-week progress",
    "50 minutes uninterrupted goal work",
    "Learn and apply 1 new concept",
    "First 30 minutes of morning phone-free",
    "Complete 100% of daily tasks",
    "35 minutes of intense study",
    "Maintain 8 hours of sleep",
    "1 hour building your main project",
    "Zero procrastination day",
    "45 minutes of physical activity",
    "Review and reinforce key notes",
    "2×25 min Focus Mode sessions",
    "Share knowledge or help a peer",
    "Summarize your monthly milestones",
    "60 minutes peak focus on main goal",
    "Final Boss Day: finish full plan distraction-free",
  ],
};

const QUICK_PROMPTS: Record<Lang, string[]> = {
  hy: [
    "Բաժանիր բարդ գործս 20 րոպեանոց քայլերի",
    "Ինչպե՞ս չշեղվել այսօր երեկոյան",
    "Տուր 1 արագ խորհուրդ կենտրոնանալու համար",
  ],
  ru: [
    "Разбей сложную задачу на шаги по 20 минут",
    "Как не сорваться и не уйти в прокрастинацию сегодня",
    "Дай 1 короткий совет для максимального фокуса",
  ],
  en: [
    "Break my hard task into 20-minute steps",
    "How do I stay locked in without burning out today",
    "Give me 1 sharp tip for deep focus right now",
  ],
};

const RECOVERY_REASONS: Record<Lang, { key: string; label: string }[]> = {
  hy: [
    { key: "tired", label: "Հոգնած եմ / ցածր էներգիա" },
    { key: "time", label: "Ժամանակը չհերիքեց" },
    { key: "hard", label: "Առաջադրանքը շատ բարդ է" },
  ],
  ru: [
    { key: "tired", label: "Устал / мало энергии" },
    { key: "time", label: "Не хватило времени" },
    { key: "hard", label: "Задача слишком сложная" },
  ],
  en: [
    { key: "tired", label: "Low energy / tired" },
    { key: "time", label: "Ran out of time" },
    { key: "hard", label: "Task feels too heavy" },
  ],
};

const UI_COPY: Record<Lang, Record<string, string>> = {
  hy: {
    todayPlanTitle: "Այսօրվա պլան և առաջադրանքներ",
    stepBadge: "Քայլ",
    nextStep: "Շարունակել",
    backStep: "Հետ",
    startJourney: "Ստեղծել AI պլանը և սկսել",
    onboardingGoalTitle: "Քո գլխավոր նպատակը և ժամկետը",
    onboardingGoalSub:
      "Գրիր ինչի ես ուզում հասնել, և AI-ն կկազմի այսօրվա քայլերի պլանը։",
    changeGoalInSettings:
      "Նպատակը և ժամկետը կարող ես փոխել Կարգավորումներում (⚙️)։",
    updateGoalBtn: "Պահպանել նպատակը և թարմացնել AI պլանը",
    challengeTitle: "30-օրյա IronWill մարտահրավեր",
    challengeJoin: "Միանալ 30-օրյա մարտահրավերին",
    challengeDesc:
      "Ամեն օր 1 հստակ քայլ՝ երկաթյա կարգապահություն կառուցելու համար։",
    dayLabel: "Օր",
    completeChallenge: "Կատարել օրվա մարտահրավերը (+25 XP)",
    challengeDoneToday: "Այսօրվա մարտահրավերը կատարված է ✓",
    mirrorTitle: "AI Behavioral Mirror • Վարքագծի հայելի",
    mirrorNoData:
      "Կատարիր մի քանի առաջադրանք, որպեսզի AI-ն վերլուծի քո վարքագիծը։",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Ընտրիր 25 կամ 50 րոպե և աշխատիր առանց շեղումների։",
    focusStart: "Սկսել",
    focusStop: "Դադարեցնել",
    focusComplete: "Ֆոկուս սեսիան ավարտվեց (+20 XP)",
    achievements: "Ձեռքբերումներ",
    focusedMin: "Ֆոկուս րոպե",
    sessionsLabel: "Սեսիաներ",
    profileTab: "Պրոֆիլ",
    profileTitle: "Քո IronWill պրոֆիլը",
    nextLevelXp: "Մինչև հաջորդ մակարդակ",
    concentrationStats: "Կենտրոնացման վիճակագրություն",
    momentum: "Թափը",
    completion: "Կատարում",
    quickFocus: "Ֆոկուս",
    quickCoach: "AI Coach",
    quickRecovery: "Վերականգնում",
    nextAction: "Հաջորդ գործողությունը",
    recoveryReasonTitle: "Ինչո՞ւ է պետք վերականգնել պլանը",
    cancel: "Փակել",
    targetDateLabel: "Վերջնաժամկետ",
    openLiveMap: "Քարտեզ (GPS)",
  },
  ru: {
    todayPlanTitle: "План и задачи на сегодня",
    stepBadge: "Шаг",
    nextStep: "Далее",
    backStep: "Назад",
    startJourney: "Создать AI-план и начать",
    onboardingGoalTitle: "Твоя главная цель и дедлайн",
    onboardingGoalSub:
      "Укажи цель и срок — AI сразу составит пошаговый план на сегодня.",
    changeGoalInSettings:
      "Сменить цель и дедлайн можно в Настройках (⚙️).",
    updateGoalBtn: "Обновить цель и пересоздать AI-план",
    challengeTitle: "30-дневный IronWill челлендж",
    challengeJoin: "Присоединиться к 30-дневному челленджу",
    challengeDesc: "Каждый день 1 главное действие для железной дисциплины.",
    dayLabel: "День",
    completeChallenge: "Выполнить челлендж дня (+25 XP)",
    challengeDoneToday: "Челлендж на сегодня выполнен ✓",
    mirrorTitle: "AI Behavioral Mirror • Зеркало поведения",
    mirrorNoData:
      "Выполните несколько задач, чтобы AI проанализировал ваш ритм.",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Выберите 25 или 50 минут и работайте без отвлечений.",
    focusStart: "Старт",
    focusStop: "Стоп",
    focusComplete: "Фокус-сессия завершена (+20 XP)",
    achievements: "Достижения",
    focusedMin: "Минут фокуса",
    sessionsLabel: "Сессии",
    profileTab: "Профиль",
    profileTitle: "Твой профиль IronWill",
    nextLevelXp: "До следующего уровня",
    concentrationStats: "Статистика концентрации",
    momentum: "Темп",
    completion: "Выполнение",
    quickFocus: "Фокус",
    quickCoach: "AI Coach",
    quickRecovery: "Восстановление",
    nextAction: "Следующее действие",
    recoveryReasonTitle: "Почему нужно скорректировать план",
    cancel: "Закрыть",
    targetDateLabel: "Дедлайн",
    openLiveMap: "Карта (GPS)",
  },
  en: {
    todayPlanTitle: "Today's AI Plan & Tasks",
    stepBadge: "Step",
    nextStep: "Continue",
    backStep: "Back",
    startJourney: "Generate AI Plan & Start",
    onboardingGoalTitle: "Your Main Goal & Deadline",
    onboardingGoalSub:
      "Set your goal and deadline — AI will build your action plan for today.",
    changeGoalInSettings:
      "You can change your goal and deadline anytime in Settings (⚙️).",
    updateGoalBtn: "Save Goal & Regenerate AI Plan",
    challengeTitle: "30-Day IronWill Challenge",
    challengeJoin: "Join 30-Day Challenge",
    challengeDesc: "One core daily mission to build unbreakable discipline.",
    dayLabel: "Day",
    completeChallenge: "Complete Today's Challenge (+25 XP)",
    challengeDoneToday: "Today's Challenge Completed ✓",
    mirrorTitle: "AI Behavioral Mirror",
    mirrorNoData:
      "Complete a few tasks so AI can analyze your behavior patterns.",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Set 25 or 50 minutes and work distraction-free.",
    focusStart: "Start",
    focusStop: "Stop",
    focusComplete: "Focus session completed (+20 XP)",
    achievements: "Achievements",
    focusedMin: "Focus min",
    sessionsLabel: "Sessions",
    profileTab: "Profile",
    profileTitle: "Your IronWill Profile",
    nextLevelXp: "To next level",
    concentrationStats: "Concentration Statistics",
    momentum: "Momentum",
    completion: "Completion",
    quickFocus: "Focus",
    quickCoach: "AI Coach",
    quickRecovery: "Recovery",
    nextAction: "Next action",
    recoveryReasonTitle: "Why adjust today's plan",
    cancel: "Close",
    targetDateLabel: "Target Date",
    openLiveMap: "Live Map",
  },
};

const initial: State = {
  goal: "",
  due: "",
  level: 1,
  difficulty: 3,
  tasks: [],
  xp: 0,
  streak: 0,
  energy: 3,
  focusMinutes: 0,
  focusSessions: 0,
  challenge: { joined: false, day: 1 },
};

const defaultSettings: Settings = {
  schedule: {},
  language: detectLanguage(),
  themeMode: "system",
  accentHue: 22,
  notifications: true,
  gpsEnabled: false,
  homeRadius: 150,
  returnTime: "20:00",
  reminderText: "Пора домой. Твоя цель ждёт тебя.",
  reminderMode: "notification",
};

function calcLevel(xp: number) {
  return Math.min(10, Math.floor(xp / 100) + 1);
}

function normalizeStreak(st: State): State {
  if (!st.lastStreakDate) return st;
  const yesterday = addDays(-1);
  if (st.lastStreakDate !== today() && st.lastStreakDate !== yesterday) {
    return { ...st, streak: 0 };
  }
  return st;
}

function buildBehaviorInsights(tasks: Task[], lang: Lang): string[] {
  if (tasks.length < 2) return [];

  const doneTasks = tasks.filter((t) => t.done);
  const eveningDone = doneTasks.filter(
    (t) => Number(t.time.split(":")[0]) >= 17
  ).length;
  const morningDone = doneTasks.filter(
    (t) => Number(t.time.split(":")[0]) < 17
  ).length;

  const longTasks = tasks.filter((t) => t.min >= 45);
  const longSkipped = longTasks.filter((t) => !t.done).length;

  const last7 = tasks.filter((t) => t.date >= addDays(-7));
  const prev7 = tasks.filter(
    (t) => t.date >= addDays(-14) && t.date < addDays(-7)
  );
  const lastRate = last7.length
    ? last7.filter((t) => t.done).length / last7.length
    : 0;
  const prevRate = prev7.length
    ? prev7.filter((t) => t.done).length / prev7.length
    : 0;
  const delta = Math.round((lastRate - prevRate) * 100);

  const insights: string[] = [];

  if (lang === "hy") {
    if (eveningDone > morningDone) {
      insights.push(
        "Դու ավելի արդյունավետ ես երեկոյան ժամերին, քան առավոտյան։"
      );
    } else if (morningDone > eveningDone) {
      insights.push(
        "Քո ամենաբարձր արդյունավետությունը ցերեկային/առավոտյան ժամերին է։"
      );
    }
    if (longTasks.length > 0 && longSkipped / longTasks.length >= 0.4) {
      insights.push(
        "Դու ավելի հաճախ բաց ես թողնում 45+ րոպեանոց առաջադրանքները․ բաժանիր դրանք 25 րոպեանոց մասերի։"
      );
    }
    if (prev7.length > 0 && delta !== 0) {
      insights.push(
        delta > 0
          ? `Այս շաբաթ քո կատարողականը բարելավվել է ${delta}%-ով։`
          : `Այս շաբաթ կատարողականը նվազել է ${Math.abs(delta)}%-ով․ փորձիր փոքր քայլերով սկսել։`
      );
    } else {
      const overall = Math.round((doneTasks.length / tasks.length) * 100);
      insights.push(
        `Ընդհանուր առաջադրանքների կատարման ցուցանիշը կազմում է ${overall}%։`
      );
    }
  } else if (lang === "ru") {
    if (eveningDone > morningDone) {
      insights.push("Вы эффективнее вечером, чем в утренние часы.");
    } else if (morningDone > eveningDone) {
      insights.push("Пик вашей продуктивности приходится на первую половину дня.");
    }
    if (longTasks.length > 0 && longSkipped / longTasks.length >= 0.4) {
      insights.push(
        "Задачи длиннее 45 минут чаще остаются невыполненными — дробите их по 25 минут."
      );
    }
    if (prev7.length > 0 && delta !== 0) {
      insights.push(
        delta > 0
          ? `На этой неделе ваша продуктивность выросла на ${delta}%.`
          : `На этой неделе выполнение снизилось на ${Math.abs(delta)}%.`
      );
    } else {
      const overall = Math.round((doneTasks.length / tasks.length) * 100);
      insights.push(`Общий процент выполнения задач: ${overall}%.`);
    }
  } else {
    if (eveningDone > morningDone) {
      insights.push("You complete more tasks in the evening than in the morning.");
    } else if (morningDone > eveningDone) {
      insights.push("Your peak execution window is earlier in the day.");
    }
    if (longTasks.length > 0 && longSkipped / longTasks.length >= 0.4) {
      insights.push(
        "Tasks over 45 min are skipped more often — split them into 25-min blocks."
      );
    }
    if (prev7.length > 0 && delta !== 0) {
      insights.push(
        delta > 0
          ? `Your completion rate improved by ${delta}% this week.`
          : `Your completion rate dropped by ${Math.abs(delta)}% this week.`
      );
    } else {
      const overall = Math.round((doneTasks.length / tasks.length) * 100);
      insights.push(`Overall task completion rate is ${overall}%.`);
    }
  }

  return insights;
}

async function loadState(): Promise<State> {
  const raw = await AsyncStorage.getItem(KEY);
  const parsed = raw ? { ...initial, ...JSON.parse(raw) } : initial;
  return normalizeStreak({
    ...parsed,
    challenge: { ...initial.challenge, ...(parsed.challenge || {}) },
  });
}

async function saveState(s: State) {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  return raw
    ? {
        ...defaultSettings,
        ...JSON.parse(raw),
        schedule: {
          ...defaultSettings.schedule,
          ...(JSON.parse(raw).schedule || {}),
        },
      }
    : defaultSettings;
}

async function saveSettings(s: Settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function FadeSlideIn({
  delay = 0,
  children,
  onLayout,
}: {
  delay?: number;
  onLayout?: React.ComponentProps<typeof View>["onLayout"];
  children: React.ReactNode;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 380,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        damping: 18,
        stiffness: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View onLayout={onLayout} style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

function DeadlineSelector({
  value,
  onChange,
  lang,
  colors,
  accent,
}: {
  value: string;
  onChange: (next: string) => void;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const meta = formatDeadlineMeta(value, lang);

  return (
    <View
      style={[
        deadlineStyles.box,
        {
          borderColor: colors.border,
          backgroundColor: colors.input || colors.card,
        },
      ]}
    >
      <View style={deadlineStyles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[deadlineStyles.caption, { color: colors.muted }]}>
            {copy.targetDateLabel}
          </Text>
          <Text style={[deadlineStyles.dateValue, { color: colors.text }]}>
            🗓 {meta.readable}
          </Text>
        </View>

        <View style={deadlineStyles.controlsRow}>
          {!!meta.badge && (
            <View
              style={[deadlineStyles.badge, { backgroundColor: colors.soft }]}
            >
              <Text
                style={[deadlineStyles.badgeText, { color: colors.softText }]}
              >
                {meta.badge}
              </Text>
            </View>
          )}
          <Pressable
            onPress={() => onChange(shiftDate(value, -1))}
            style={[
              deadlineStyles.stepBtn,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ color: colors.text, fontWeight: "800" }}>−1</Text>
          </Pressable>
          <Pressable
            onPress={() => onChange(shiftDate(value, 1))}
            style={[
              deadlineStyles.stepBtn,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ color: colors.text, fontWeight: "800" }}>+1</Text>
          </Pressable>
        </View>
      </View>

      <View style={deadlineStyles.presetsRow}>
        {[
          { label: "+3d", days: 3 },
          { label: "+7d", days: 7 },
          { label: "+14d", days: 14 },
          { label: "+30d", days: 30 },
        ].map((p) => {
          const target = deadlineInDays(p.days);
          const active = value === target;
          return (
            <Pressable
              key={p.label}
              onPress={() => onChange(target)}
              style={[
                deadlineStyles.presetBtn,
                {
                  borderColor: active ? accent : colors.border,
                  backgroundColor: active ? colors.soft : "transparent",
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "800",
                  color: active ? colors.softText : colors.muted,
                }}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function Home() {
  const systemScheme = useColorScheme();
  const insets = useSafeAreaInsets();

  const [s, setS] = useState<State>(initial);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const [energy, setEnergy] = useState(3);
  const [loading, setLoading] = useState(false);

  const [coach, setCoach] = useState("");
  const [coachInput, setCoachInput] = useState("");

  const [focusDur, setFocusDur] = useState<25 | 50>(25);
  const [focusLeft, setFocusLeft] = useState<number | null>(null);

  const [tab, setTab] = useState<TabKey>("today");
  const [settingsPage, setSettingsPage] = useState<"general" | "gps" | null>(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const pageScroll = useRef<ScrollView>(null);
  const focusSectionY = useRef(0);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      try {
        const [st, se, onboardFlag] = await Promise.all([
          loadState(),
          loadSettings(),
          AsyncStorage.getItem(ONBOARDING_KEY),
        ]);

        setS(st);
        setEnergy(st.energy ?? 3);
        setSettings(se);

        const needsOnboarding = !st.goal.trim() || !st.due.trim();
        if (!needsOnboarding && onboardFlag !== "1") {
          await AsyncStorage.setItem(ONBOARDING_KEY, "1");
        }
        setOnboardingOpen(needsOnboarding);
        setLoaded(true);

        if (se.notifications) {
          await Notifications.requestPermissionsAsync();
        }
      } catch (error) {
        console.error("Failed to load app data:", error);
        setLoaded(true);
      }
    })();
  }, []);

  const lang = settings.language;
  const copy = UI_COPY[lang] || UI_COPY.en;
  const labels = screenCopy[lang];

  const update = async (next: State) => {
    const withLevel = { ...next, level: calcLevel(next.xp) };
    if (
      withLevel.quickSession &&
      !withLevel.tasks.some(
        (t) => t.id === withLevel.quickSession?.taskId && !t.done
      )
    ) {
      delete withLevel.quickSession;
    }
    setS(withLevel);
    await saveState(withLevel);
  };

  function selectEnergy(level: number) {
    setEnergy(level);
    void update({ ...s, energy: level });
  }

  useEffect(() => {
    if (focusLeft === null) return;
    if (focusLeft <= 0) {
      setFocusLeft(null);
      const nextXp = s.xp + 20;
      const nextFocus = (s.focusMinutes ?? 0) + focusDur;
      const nextSessions = (s.focusSessions ?? 0) + 1;
      update({
        ...s,
        xp: nextXp,
        focusMinutes: nextFocus,
        focusSessions: nextSessions,
      });
      Alert.alert("IronWill", copy.focusComplete);
      return;
    }
    const id = setTimeout(
      () => setFocusLeft((v) => (v !== null ? v - 1 : null)),
      1000
    );
    return () => clearTimeout(id);
  }, [focusLeft]);

  const dark =
    settings.themeMode === "dark" ||
    (settings.themeMode === "system" && systemScheme === "dark");

  const tokens = createThemeTokens(settings.accentHue, dark);
  const { accent } = tokens;
  const colors: AppColors = {
    ...tokens,
    heroSub: "#d6d3d1",
    softText: dark ? "#f8fafc" : "#172033",
    onAccent: contrastText(accent),
    track: dark ? "#2b313c" : "#d0d5dd",
    glassBorder: dark ? "rgba(255,255,255,0.10)" : "rgba(16,24,40,0.07)",
  };

  const styles = makeStyles(colors, accent);

  const todays = useMemo(
    () => s.tasks.filter((t) => t.date === today()),
    [s.tasks]
  );

  const nextTask = useMemo(() => todays.find((t) => !t.done), [todays]);
  const completed = todays.filter((t) => t.done).length;
  const hasUnfinished = todays.some((t) => !t.done);

  const pct = todays.length
    ? Math.round((completed / todays.length) * 100)
    : 0;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: pct,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [pct, progressAnim]);

  const animatedProgressWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  const updateSettings = async (next: Settings) => {
    setSettings(next);
    await saveSettings(next);
  };

  function applyDailyActivity(base: State, xpDelta: number): State {
    const t = today();
    const y = addDays(-1);
    let nextStreak = base.streak;
    let nextLastDate = base.lastStreakDate;

    if (xpDelta > 0 && base.lastStreakDate !== t) {
      nextStreak = base.lastStreakDate === y ? base.streak + 1 : 1;
      nextLastDate = t;
    }

    return {
      ...base,
      xp: Math.max(0, base.xp + xpDelta),
      streak: nextStreak,
      lastStreakDate: nextLastDate,
    };
  }

  async function generatePlanForGoal(
    targetGoal: string,
    targetDue: string,
    targetLang: Lang,
    schedule: Settings["schedule"] = settings.schedule
  ): Promise<boolean> {
    if (!targetGoal.trim() || !targetDue.trim()) {
      Alert.alert("IronWill", tr(targetLang, "goalDeadline"));
      return false;
    }
    setLoading(true);
    try {
      const result = await ai("plan", {
        goal: targetGoal.trim(),
        due: targetDue.trim(),
        level: s.level ?? 1,
        difficulty: s.difficulty,
        energy,
        language: targetLang,
        schedule,
        history: s.tasks
          .slice(-10)
          .map((t) => ({ title: t.title, done: t.done })),
      });
      const tasks: Task[] = (result.tasks || []).map((x: any, i: number) => ({
        id: `${Date.now()}-${i}`,
        title: x.title,
        time: x.time || "18:00",
        min: Math.max(5, Math.min(60, Number(x.min) || 25)),
        done: false,
        date: today(),
        quiz: x.quiz,
        quickSteps: typeof x.quickSteps === "number" ? x.quickSteps : 3,
      }));
      await update({
        ...s,
        goal: targetGoal.trim(),
        due: targetDue.trim(),
        energy,
        tasks: [...s.tasks.filter((t) => t.date !== today()), ...tasks],
      });
      return true;
    } catch (e: any) {
      Alert.alert("AI", e?.message || tr(targetLang, "planError"));
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function runRecovery(reason = "low_energy") {
    const unfinished = todays.filter((t) => !t.done);
    if (unfinished.length === 0) {
      return Alert.alert("IronWill", tr(lang, "allDone"));
    }
    setLoading(true);
    try {
      const r = await ai("recovery", {
        goal: s.goal,
        tasks: unfinished,
        reason,
        energy,
        language: lang,
      });
      const ids = new Set(unfinished.map((t) => t.id));
      const recoveredList = Array.isArray(r?.tasks) ? r.tasks : [];
      const newTasks = s.tasks.map((t) =>
        ids.has(t.id)
          ? {
              ...t,
              title:
                recoveredList.find((x: any) => x.id === t.id)?.title || "5 min",
              min: 5,
            }
          : t
      );
      await update({
        ...s,
        tasks: newTasks,
        difficulty: Math.max(1, s.difficulty - 1),
      });
    } catch (e: any) {
      Alert.alert("AI", e?.message || tr(lang, "aiError"));
    } finally {
      setLoading(false);
    }
  }

  async function coachAsk(customQuestion?: string) {
    const q = (customQuestion ?? coachInput).trim();
    if (!q) return;
    setLoading(true);
    try {
      const answer = await ai("coach", {
        goal: s.goal,
        energy,
        progress: pct,
        question: q,
        language: lang,
      });
      setCoach(cleanMarkdown(answer.text || ""));
      if (!customQuestion) setCoachInput("");
    } catch (e: any) {
      Alert.alert("AI Coach", e?.message || tr(lang, "aiError"));
    } finally {
      setLoading(false);
    }
  }

  async function toggleTask(task: Task) {
    const next = { ...task, done: !task.done };
    const tasks = s.tasks.map((t) => (t.id === task.id ? next : t));
    const updated = applyDailyActivity({ ...s, tasks }, next.done ? 10 : -10);
    await update(updated);
  }

  async function handleAdvanceQuickStep() {
    if (!s.quickSession) return;
    const result = finishQuickStep(s.quickSession, s.tasks);
    const nextTasks = result.tasks;
    const completedNow = !!result.completedTaskId;
    const baseState: State = {
      ...s,
      tasks: nextTasks,
      quickSession: result.nextSession,
    };
    const nextState = completedNow
      ? applyDailyActivity(baseState, 15)
      : baseState;
    await update(nextState);
  }

  async function completeChallengeDay() {
    if (s.challenge.lastCompletedDate === today()) return;
    const nextDay = s.challenge.day >= 30 ? 1 : s.challenge.day + 1;
    const updated = applyDailyActivity(
      {
        ...s,
        challenge: {
          joined: true,
          day: nextDay,
          lastCompletedDate: today(),
        },
      },
      25
    );
    await update(updated);
  }

  const challengeList = CHALLENGE_DAYS[lang] || CHALLENGE_DAYS.en;
  const challengeIndex = Math.max(0, Math.min(29, (s.challenge.day || 1) - 1));
  const challengeDoneToday = s.challenge.lastCompletedDate === today();
  const dueMeta = formatDeadlineMeta(s.due, lang);

  if (!loaded) {
    return (
      <SafeAreaView
        style={[styles.safe, { justifyContent: "center", alignItems: "center" }]}
      >
        <Text style={{ color: colors.text, fontWeight: "800" }}>IronWill</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.brandRow}>
            <View style={[styles.brandMark, { backgroundColor: accent }]}>
              <Text style={styles.brandMarkText}>I</Text>
            </View>
            <Text style={styles.brand}>
              Iron<Text style={{ color: accent }}>Will</Text>
            </Text>
          </View>
          <Text style={styles.headerSubtitle}>
            {tr(lang, "todayShort")} • Lvl {s.level ?? 1} • {s.streak} day streak
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setTab("profile")}
            style={[
              styles.xpBadge,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={[styles.xpBadgeValue, { color: accent }]}>{s.xp}</Text>
            <Text style={styles.xpBadgeLabel}>XP</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "gpsTitle")}
            onPress={() => setSettingsPage("gps")}
            style={[styles.gear, { borderColor: colors.border, backgroundColor: colors.card }]}
          >
            <Text style={{ fontSize: 18 }}>📍</Text>
          </Pressable>
          <Pressable
            onPress={() => setSettingsPage("general")}
            style={[
              styles.gear,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ fontSize: 18 }}>⚙️</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={pageScroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 112 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {tab === "today" && (
          <>
            <FadeSlideIn delay={0}>
              <View
                style={[
                  styles.hero,
                  {
                    backgroundColor: colors.hero,
                    borderColor: colors.glassBorder,
                  },
                ]}
              >
                <View style={styles.heroTopRow}>
                  <Text style={[styles.kicker, { color: accent }]}>
                    {tr(lang, "goalAssistant").toUpperCase()}
                  </Text>
                  <View style={styles.heroPctPill}>
                    <Text style={styles.heroPctText}>{pct}%</Text>
                  </View>
                </View>

                <Text style={styles.heroTitle} numberOfLines={2}>
                  {s.goal || tr(lang, "goalAssistant")}
                </Text>

                {!!s.due && (
                  <Text style={styles.heroDueText}>
                    🗓 {dueMeta.readable}
                    {dueMeta.badge ? ` • ${dueMeta.badge}` : ""}
                  </Text>
                )}

                <View style={styles.heroChips}>
                  <View style={styles.heroChip}>
                    <Text style={styles.heroChipText}>⚡ {energy}/5</Text>
                  </View>
                  <View style={styles.heroChip}>
                    <Text style={styles.heroChipText}>
                      🔥 {tr(lang, "streak")}: {s.streak}
                    </Text>
                  </View>
                  <View style={styles.heroChip}>
                    <Text style={styles.heroChipText}>
                      🏆 Lvl {s.level ?? 1}/10
                    </Text>
                  </View>
                  {scheduleKeys
                    .filter((key) => settings.schedule[key]?.trim())
                    .map((key) => (
                      <View key={key} style={styles.heroChip}>
                        <Text style={styles.heroChipText}>
                          {labels[key]} · {settings.schedule[key]}
                        </Text>
                      </View>
                    ))}
                </View>

                <View style={styles.progress}>
                  <Animated.View
                    style={[
                      styles.progressFill,
                      {
                        width: animatedProgressWidth,
                        backgroundColor: accent,
                      },
                    ]}
                  />
                </View>

                {hasUnfinished && (
                  <Pressable
                    onPress={() => setRecoveryOpen(true)}
                    disabled={loading}
                    style={styles.heroActionPill}
                  >
                    <Text style={styles.heroActionText}>
                      🛟 {tr(lang, "recover")}
                    </Text>
                  </Pressable>
                )}
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={45}>
              <View style={styles.commandGrid}>
                <View
                  style={[
                    styles.commandMetric,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[styles.commandIcon, { backgroundColor: colors.soft }]}
                  >
                    <Text style={{ fontSize: 16 }}>↗</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.commandLabel}>{copy.momentum}</Text>
                    <Text style={[styles.commandValue, { color: accent }]}>
                      {s.streak}d
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.commandMetric,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[styles.commandIcon, { backgroundColor: colors.soft }]}
                  >
                    <Text style={{ fontSize: 16 }}>✓</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.commandLabel}>{copy.completion}</Text>
                    <Text style={[styles.commandValue, { color: accent }]}>
                      {pct}%
                    </Text>
                  </View>
                </View>
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={70}>
              <Card
                title={`${copy.todayPlanTitle} • ${completed}/${todays.length}`}
                styles={styles}
              >
                {nextTask && (
                  <View
                    style={[
                      styles.nextActionBox,
                      {
                        backgroundColor: colors.soft,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.microLabel, { color: colors.softText }]}>
                      {copy.nextAction.toUpperCase()} • {nextTask.time} (
                      {nextTask.min} {tr(lang, "minutes")})
                    </Text>
                    <Text
                      style={[
                        styles.taskTitle,
                        { color: colors.softText, marginTop: 4 },
                      ]}
                    >
                      {nextTask.title}
                    </Text>
                  </View>
                )}

                {todays.length === 0 ? (
                  <Text style={styles.muted}>{tr(lang, "noTasks")}</Text>
                ) : (
                  todays.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      accent={accent}
                      colors={colors}
                      styles={styles}
                      lang={lang}
                      onToggle={() => toggleTask(t)}
                    />
                  ))
                )}

                {s.quickSession && (
                  <QuickSessionCard
                    session={s.quickSession}
                    progress={quickProgress(s.quickSession)}
                    onAdvance={handleAdvanceQuickStep}
                    colors={colors}
                    accent={accent}
                  />
                )}

                <Text style={[styles.microLabel, { marginTop: 10 }]}>
                  {copy.changeGoalInSettings}
                </Text>
              </Card>
            </FadeSlideIn>

            <FadeSlideIn delay={110}>
              <View style={styles.quickActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => pageScroll.current?.scrollTo({ y: focusSectionY.current, animated: true })}
                  style={[
                    styles.quickAction,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={styles.quickActionIcon}>🎯</Text>
                  <Text style={styles.quickActionText}>{copy.quickFocus}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTab("coach")}
                  style={[
                    styles.quickAction,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={styles.quickActionIcon}>💬</Text>
                  <Text style={styles.quickActionText}>{copy.quickCoach}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setRecoveryOpen(true)}
                  style={[
                    styles.quickAction,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={styles.quickActionIcon}>🛟</Text>
                  <Text style={styles.quickActionText}>
                    {copy.quickRecovery}
                  </Text>
                </Pressable>
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={150}>
              <Card title={tr(lang, "energy")} styles={styles}>
                <DailyEnergyPrompt
                  energy={energy}
                  onSelect={selectEnergy}
                  lang={lang}
                  colors={colors}
                  accent={accent}
                />
                <View style={[styles.row, { marginTop: 10 }]}>
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = n === energy;
                    return (
                      <Pressable
                        key={n}
                        onPress={() => selectEnergy(n)}
                        style={[
                          styles.energy,
                          active && {
                            backgroundColor: accent,
                            borderColor: accent,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? "#ffffff" : colors.text,
                            fontWeight: active ? "800" : "600",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.energyScaleLabels}>
                  <Text style={styles.microLabel}>1 • Low</Text>
                  <Text style={styles.microLabel}>5 • Peak</Text>
                </View>
                <Text style={styles.small}>{tr(lang, "energyHint")}</Text>
              </Card>
            </FadeSlideIn>

            <FadeSlideIn delay={200}>
              <Card title={copy.challengeTitle} styles={styles}>
                {!s.challenge.joined ? (
                  <>
                    <Text style={styles.text}>{copy.challengeDesc}</Text>
                    <View style={{ height: 10 }} />
                    <Button
                      title={copy.challengeJoin}
                      onPress={() =>
                        update({
                          ...s,
                          challenge: { joined: true, day: 1 },
                        })
                      }
                      styles={styles}
                      accent={accent}
                    />
                  </>
                ) : (
                  <>
                    <View style={styles.challengeHeadRow}>
                      <View
                        style={[
                          styles.metaPill,
                          { backgroundColor: colors.soft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.metaPillText,
                            { color: colors.softText, fontWeight: "800" },
                          ]}
                        >
                          {copy.dayLabel} {s.challenge.day}/30
                        </Text>
                      </View>
                      <Text style={styles.microLabel}>
                        {Math.round(((s.challenge.day - 1) / 30) * 100)}%
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.taskTitle,
                        { marginTop: 8, marginBottom: 10 },
                      ]}
                    >
                      {challengeList[challengeIndex]}
                    </Text>
                    <Button
                      title={
                        challengeDoneToday
                          ? copy.challengeDoneToday
                          : copy.completeChallenge
                      }
                      disabled={challengeDoneToday}
                      onPress={completeChallengeDay}
                      styles={styles}
                      accent={accent}
                    />
                  </>
                )}
              </Card>
            </FadeSlideIn>

            <FadeSlideIn
              delay={260}
              onLayout={(event) => { focusSectionY.current = event.nativeEvent.layout.y; }}
            >
              <Card title={copy.focusTitle} styles={styles}>
                <Text style={styles.text}>{copy.focusDesc}</Text>
                <View style={[styles.presetRow, { marginTop: 10 }]}>
                  {([25, 50] as const).map((m) => {
                    const selected = focusDur === m;
                    return (
                      <Pressable
                        key={m}
                        disabled={focusLeft !== null}
                        onPress={() => setFocusDur(m)}
                        style={[
                          styles.presetChip,
                          {
                            borderColor: selected ? accent : colors.border,
                            backgroundColor: selected
                              ? colors.soft
                              : colors.input,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            {
                              color: selected ? colors.softText : colors.muted,
                            },
                          ]}
                        >
                          {m} {tr(lang, "minutes")}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {focusLeft !== null && (
                  <Text
                    style={[
                      styles.big,
                      { fontSize: 40, textAlign: "center", marginVertical: 8 },
                    ]}
                  >
                    {String(Math.floor(focusLeft / 60)).padStart(2, "0")}:
                    {String(focusLeft % 60).padStart(2, "0")}
                  </Text>
                )}

                <Button
                  title={
                    focusLeft !== null
                      ? copy.focusStop
                      : `${copy.focusStart} (${focusDur}m)`
                  }
                  onPress={() =>
                    setFocusLeft(focusLeft !== null ? null : focusDur * 60)
                  }
                  styles={styles}
                  accent={accent}
                />
              </Card>
            </FadeSlideIn>
          </>
        )}

        {tab === "coach" && (
          <FadeSlideIn>
            <Card title="AI Coach" styles={styles}>
              <Text style={styles.text}>{tr(lang, "coachIntro")}</Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 12, marginBottom: 4 }}
              >
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {(QUICK_PROMPTS[lang] || QUICK_PROMPTS.en).map((qp) => (
                    <Pressable
                      key={qp}
                      disabled={loading}
                      onPress={() => coachAsk(qp)}
                      style={[
                        styles.presetChip,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.card,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.presetChipText, { color: colors.text }]}
                      >
                        ✨ {qp}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              {coach ? (
                <View
                  style={[
                    styles.answer,
                    {
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderLeftWidth: 3,
                      borderLeftColor: accent,
                    },
                  ]}
                >
                  <Text style={[styles.text, { color: colors.text }]}>
                    {coach}
                  </Text>
                </View>
              ) : null}

              <TextInput
                value={coachInput}
                onChangeText={setCoachInput}
                multiline
                placeholder={tr(lang, "coachPlaceholder")}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    height: 110,
                    marginTop: 10,
                    textAlignVertical: "top",
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input,
                  },
                ]}
              />
              <Button
                title={loading ? "…" : tr(lang, "ask")}
                onPress={() => {
                  Keyboard.dismiss();
                  void coachAsk();
                }}
                disabled={loading}
                styles={styles}
                accent={accent}
              />
            </Card>
          </FadeSlideIn>
        )}

        {tab === "study" && (
          <FadeSlideIn>
            <Study
              lang={lang}
              styles={styles}
              colors={colors}
              accent={accent}
            />
          </FadeSlideIn>
        )}

        {tab === "profile" && (
          <FadeSlideIn>
            <ProfileScreen
              s={s}
              pct={pct}
              lang={lang}
              styles={styles}
              colors={colors}
              accent={accent}
              onOpenSettings={() => setSettingsPage("general")}
            />
          </FadeSlideIn>
        )}
      </ScrollView>

      <View
        style={[
          styles.nav,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            bottom: Math.max(12, insets.bottom + 6),
          },
        ]}
      >
        <Nav
          icon="📅"
          label={tr(lang, "today")}
          active={tab === "today"}
          onPress={() => setTab("today")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="💬"
          label={tr(lang, "coach")}
          active={tab === "coach"}
          onPress={() => setTab("coach")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="🧠"
          label={tr(lang, "study")}
          active={tab === "study"}
          onPress={() => setTab("study")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="🛡️"
          label={copy.profileTab}
          active={tab === "profile"}
          onPress={() => setTab("profile")}
          styles={styles}
          accent={accent}
        />
      </View>

      <Modal visible={recoveryOpen} transparent animationType="fade">
        <View style={gateStyles.overlay}>
          <View
            style={[
              gateStyles.box,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text style={[gateStyles.title, { color: colors.text }]}>
              {copy.recoveryReasonTitle}
            </Text>
            <Text style={[gateStyles.text, { color: colors.muted }]}>
              {tr(lang, "recoveryText")}
            </Text>
            {(RECOVERY_REASONS[lang] || RECOVERY_REASONS.en).map((item) => (
              <Pressable
                key={item.key}
                disabled={loading}
                onPress={async () => {
                  setRecoveryOpen(false);
                  await runRecovery(item.key);
                }}
                style={[
                  gateStyles.lang,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.input,
                  },
                ]}
              >
                <Text style={[gateStyles.langText, { color: colors.text }]}>
                  {item.label}
                </Text>
                <Text style={{ color: accent, fontWeight: "800" }}>→</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setRecoveryOpen(false)}
              style={[
                gateStyles.secondaryBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.input,
                  marginTop: 4,
                },
              ]}
            >
              <Text style={{ color: colors.muted, fontWeight: "700" }}>
                {copy.cancel}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <SettingsModal
        open={settingsPage !== null}
        gpsOnly={settingsPage === "gps"}
        onClose={() => setSettingsPage(null)}
        settings={settings}
        update={updateSettings}
        currentGoal={s.goal}
        currentDue={s.due}
        onUpdateGoal={(newGoal, newDue, nextSchedule) =>
          generatePlanForGoal(
            newGoal,
            newDue,
            settings.language,
            nextSchedule ?? settings.schedule
          )
        }
        generatingPlan={loading}
        lang={lang}
        colors={colors}
        accent={accent}
      />

      <OnboardingGate
        visible={onboardingOpen}
        settings={settings}
        updateSettings={updateSettings}
        initialGoal={s.goal}
        initialDue={s.due}
        loading={loading}
        onFinish={async (chosenGoal, chosenDue, chosenLang, chosenSchedule) => {
          const ok = await generatePlanForGoal(
            chosenGoal,
            chosenDue,
            chosenLang,
            chosenSchedule
          );
          if (ok) {
            await AsyncStorage.setItem(ONBOARDING_KEY, "1");
            await AsyncStorage.setItem("ironwill_language_selected", "1");
            setOnboardingOpen(false);
          }
        }}
        colors={colors}
        accent={accent}
      />
    </SafeAreaView>
  );
}

function ProfileScreen({
  s,
  pct,
  lang,
  styles,
  colors,
  accent,
  onOpenSettings,
}: {
  s: State;
  pct: number;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
  onOpenSettings: () => void;
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const level = s.level ?? calcLevel(s.xp);
  const xpInLevel = s.xp % 100;
  const xpLeft = level >= 10 ? 0 : 100 - xpInLevel;
  const totalDone = s.tasks.filter((t) => t.done).length;
  const focusMin = s.focusMinutes ?? 0;
  const focusSessions = s.focusSessions ?? Math.floor(focusMin / 25);
  const insights = buildBehaviorInsights(s.tasks, lang);

  const achievements = [
    {
      icon: "⚡",
      title: "First Step",
      desc: "1+ task completed",
      unlocked: totalDone >= 1,
    },
    {
      icon: "🔥",
      title: "3-Day Streak",
      desc: "3 days in a row",
      unlocked: s.streak >= 3,
    },
    {
      icon: "🎯",
      title: "Focus Master",
      desc: "50+ focus minutes",
      unlocked: focusMin >= 50,
    },
    {
      icon: "🏆",
      title: "Iron Will 100 XP",
      desc: "Reached 100 XP",
      unlocked: s.xp >= 100,
    },
    {
      icon: "🗓️",
      title: "Challenger",
      desc: "Joined 30-day run",
      unlocked: s.challenge.joined,
    },
    {
      icon: "💎",
      title: "Deep Grinder",
      desc: "3+ focus sessions",
      unlocked: focusSessions >= 3,
    },
  ];

  return (
    <>
      <Card title={copy.profileTitle} styles={styles}>
        <View style={styles.profileTop}>
          <View style={[styles.avatarBox, { backgroundColor: colors.soft }]}>
            <Text style={{ fontSize: 28 }}>🛡️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.taskTitle, { fontSize: 18 }]}>
              {s.goal || "IronWill"}
            </Text>
            <Text style={styles.small}>
              Level {level} / 10 • {s.xp} XP • {pct}% {tr(lang, "todayShort")}
            </Text>
          </View>
          <Pressable
            onPress={onOpenSettings}
            style={[
              styles.presetChip,
              { borderColor: colors.border, backgroundColor: colors.input },
            ]}
          >
            <Text style={[styles.presetChipText, { color: colors.text }]}>
              ⚙️
            </Text>
          </Pressable>
        </View>

        <View style={styles.progress}>
          <View
            style={[
              styles.progressFill,
              { width: `${xpInLevel}%`, backgroundColor: accent },
            ]}
          />
        </View>
        <Text style={styles.small}>
          {copy.nextLevelXp}: {xpLeft} XP
        </Text>
      </Card>

      <View style={styles.statGrid}>
        <View
          style={[
            styles.statTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.statValue, { color: accent }]}>{s.xp}</Text>
          <Text style={styles.small}>{tr(lang, "xp")}</Text>
        </View>
        <View
          style={[
            styles.statTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.statValue, { color: accent }]}>{level}/10</Text>
          <Text style={styles.small}>{tr(lang, "level")}</Text>
        </View>
        <View
          style={[
            styles.statTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.statValue, { color: accent }]}>
            🔥 {s.streak}
          </Text>
          <Text style={styles.small}>{tr(lang, "streak")}</Text>
        </View>
        <View
          style={[
            styles.statTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.statValue, { color: accent }]}>{focusMin}m</Text>
          <Text style={styles.small}>{copy.focusedMin}</Text>
        </View>
      </View>

      <Card title={copy.concentrationStats} styles={styles}>
        <View style={styles.statHeroRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.taskTitle}>{copy.focusedMin}</Text>
            <Text style={[styles.statValue, { color: accent }]}>
              {focusMin} {tr(lang, "minutes")}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.taskTitle}>{copy.sessionsLabel}</Text>
            <Text style={[styles.statValue, { color: accent }]}>
              {focusSessions}
            </Text>
          </View>
        </View>
      </Card>

      <Card title={copy.achievements} styles={styles}>
        <View style={styles.badgeGrid}>
          {achievements.map((a) => (
            <View
              key={a.title}
              style={[
                styles.achievementCard,
                {
                  borderColor: a.unlocked ? accent : colors.border,
                  backgroundColor: a.unlocked ? colors.card : colors.input,
                  opacity: a.unlocked ? 1 : 0.55,
                },
              ]}
            >
              <Text style={{ fontSize: 20 }}>{a.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.taskTitle}>{a.title}</Text>
                <Text style={styles.microLabel}>{a.desc}</Text>
              </View>
              {a.unlocked && (
                <Text style={{ color: accent, fontWeight: "900" }}>✓</Text>
              )}
            </View>
          ))}
        </View>
      </Card>

      <Card title={copy.mirrorTitle} styles={styles}>
        {insights.length === 0 ? (
          <Text style={styles.muted}>{copy.mirrorNoData}</Text>
        ) : (
          insights.map((line, i) => (
            <View
              key={i}
              style={[
                styles.answer,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderLeftWidth: 3,
                  borderLeftColor: accent,
                  marginTop: i === 0 ? 0 : 8,
                },
              ]}
            >
              <Text style={styles.text}>🪞 {line}</Text>
            </View>
          ))
        )}
      </Card>
    </>
  );
}

function TaskRow({
  task,
  accent,
  colors,
  styles,
  lang,
  onToggle,
}: {
  task: Task;
  accent: string;
  colors: AppColors;
  styles: ReturnType<typeof makeStyles>;
  lang: Lang;
  onToggle: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [quizOpen, setQuizOpen] = useState(false);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.96,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 12,
        stiffness: 200,
        useNativeDriver: true,
      }),
    ]).start();
    onToggle();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <View style={[styles.task, task.done && { opacity: 0.65 }]}>
        <Pressable
          onPress={handlePress}
          style={[
            styles.checkbox,
            task.done && {
              backgroundColor: accent,
              borderColor: accent,
            },
          ]}
        >
          <Text style={{ color: "#fff", fontWeight: "800" }}>
            {task.done ? "✓" : ""}
          </Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Pressable onPress={handlePress}>
            <Text style={[styles.taskTitle, task.done && styles.done]}>
              {task.title}
            </Text>
          </Pressable>
          <View style={styles.taskMetaRow}>
            <View style={styles.metaPill}>
              <Text style={styles.metaPillText}>🕒 {task.time}</Text>
            </View>
            <View style={styles.metaPill}>
              <Text style={styles.metaPillText}>
                {task.min} {tr(lang, "minutes")}
              </Text>
            </View>
            {task.quiz && task.quiz.length > 0 && (
              <Pressable
                onPress={() => setQuizOpen((v) => !v)}
                style={[styles.metaPill, { backgroundColor: colors.soft }]}
              >
                <Text style={[styles.metaPillText, { color: colors.softText }]}>
                  Quiz ({task.quiz.length})
                </Text>
              </Pressable>
            )}
          </View>
          {quizOpen && task.quiz && task.quiz.length > 0 && (
            <TaskQuiz
              quiz={task.quiz}
              colors={colors}
              accent={accent}
              onClose={() => setQuizOpen(false)}
            />
          )}
        </View>
      </View>
    </Animated.View>
  );
}

function OnboardingGate({
  visible,
  settings,
  updateSettings,
  initialGoal,
  initialDue,
  loading,
  onFinish,
  colors,
  accent,
}: {
  visible: boolean;
  settings: Settings;
  updateSettings: (s: Settings) => Promise<void>;
  initialGoal: string;
  initialDue: string;
  loading: boolean;
  onFinish: (
    goal: string,
    due: string,
    lang: Lang,
    schedule: Settings["schedule"]
  ) => Promise<void>;
  colors: AppColors;
  accent: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [goalText, setGoalText] = useState(initialGoal);
  const [dueText, setDueText] = useState(initialDue || deadlineInDays(7));
  const [draftSchedule, setDraftSchedule] = useState<Settings["schedule"]>(
    settings.schedule || {}
  );
  const [pickerKey, setPickerKey] = useState<ScheduleKey | null>(null);

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.92)).current;
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setGoalText(initialGoal);
    setDueText(initialDue || deadlineInDays(7));
    setDraftSchedule(settings.schedule || {});
    cardOpacity.setValue(0);
    cardScale.setValue(0.92);
    Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 340,
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        damping: 16,
        stiffness: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    visible,
    initialGoal,
    initialDue,
    settings.schedule,
    cardOpacity,
    cardScale,
  ]);

  const animateStepChange = (nextStep: 1 | 2) => {
    const dir = nextStep === 2 ? -24 : 24;
    Animated.timing(slideX, {
      toValue: dir,
      duration: 140,
      useNativeDriver: true,
    }).start(() => {
      setStep(nextStep);
      slideX.setValue(-dir);
      Animated.spring(slideX, {
        toValue: 0,
        damping: 18,
        stiffness: 170,
        useNativeDriver: true,
      }).start();
    });
  };

  if (!visible) return null;

  const lang = settings.language;
  const copy = UI_COPY[lang] || UI_COPY.en;

  return (
    <Modal visible transparent animationType="fade">
      <View style={gateStyles.overlay}>
        <Animated.View
          style={[
            gateStyles.box,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1,
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={gateStyles.stepHeader}>
            <View
              style={[gateStyles.stepPill, { backgroundColor: colors.soft }]}
            >
              <Text
                style={[gateStyles.stepPillText, { color: colors.softText }]}
              >
                {copy.stepBadge} {step}/2
              </Text>
            </View>
            <View style={gateStyles.dotsRow}>
              <View
                style={[
                  gateStyles.dot,
                  { backgroundColor: accent, width: step === 1 ? 18 : 8 },
                ]}
              />
              <View
                style={[
                  gateStyles.dot,
                  {
                    backgroundColor: step === 2 ? accent : colors.border,
                    width: step === 2 ? 18 : 8,
                  },
                ]}
              />
            </View>
          </View>

          <Animated.View style={{ transform: [{ translateX: slideX }] }}>
            {step === 1 ? (
              <>
                <Text style={[gateStyles.title, { color: colors.text }]}>
                  {tr(lang, "languageFirst")}
                </Text>
                <Text style={[gateStyles.text, { color: colors.muted }]}>
                  {tr(lang, "languageFirstText")}
                </Text>

                {LANGS.map((x) => {
                  const selected = x.code === lang;
                  return (
                    <Pressable
                      key={x.code}
                      onPress={async () => {
                        await updateSettings({ ...settings, language: x.code });
                      }}
                      style={[
                        gateStyles.lang,
                        {
                          borderColor: selected ? accent : colors.border,
                          backgroundColor: selected
                            ? colors.soft
                            : colors.input,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 20 }}>
                        {x.code === "ru"
                          ? "🇷🇺"
                          : x.code === "en"
                          ? "🇬🇧"
                          : "🇦🇲"}
                      </Text>
                      <Text
                        style={[
                          gateStyles.langText,
                          { color: selected ? colors.softText : colors.text },
                        ]}
                      >
                        {x.native}
                      </Text>
                      {selected && (
                        <Text style={{ color: accent, fontWeight: "900" }}>
                          ✓
                        </Text>
                      )}
                    </Pressable>
                  );
                })}

                <Pressable
                  onPress={() => animateStepChange(2)}
                  style={[gateStyles.primaryBtn, { backgroundColor: accent }]}
                >
                  <Text style={gateStyles.primaryBtnText}>
                    {copy.nextStep} →
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={[gateStyles.title, { color: colors.text }]}>
                  {copy.onboardingGoalTitle}
                </Text>
                <Text style={[gateStyles.text, { color: colors.muted }]}>
                  {copy.onboardingGoalSub}
                </Text>

                <TextInput
                  value={goalText}
                  onChangeText={setGoalText}
                  placeholder={tr(lang, "goalPlaceholder")}
                  placeholderTextColor={colors.muted}
                  style={[
                    gateStyles.input,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.input,
                    },
                  ]}
                />

                <DeadlineSelector
                  value={dueText}
                  onChange={setDueText}
                  lang={lang}
                  colors={colors}
                  accent={accent}
                />

                <Section title={screenCopy[lang].schedule} colors={colors} />
                {scheduleKeys.map((key) => (
                  <ScheduleField
                    key={key}
                    label={screenCopy[lang][key]}
                    value={draftSchedule?.[key] || ""}
                    lang={lang}
                    colors={colors}
                    onPress={() => {
                      Keyboard.dismiss();
                      setPickerKey(key);
                    }}
                  />
                ))}

                <View style={gateStyles.actionsRow}>
                  <Pressable
                    disabled={loading}
                    onPress={() => animateStepChange(1)}
                    style={[
                      gateStyles.secondaryBtn,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.input,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontWeight: "700" }}>
                      ← {copy.backStep}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={loading || !goalText.trim() || !dueText.trim()}
                    onPress={async () => {
                      await updateSettings({
                        ...settings,
                        schedule: draftSchedule,
                      });
                      await onFinish(goalText, dueText, lang, draftSchedule);
                    }}
                    style={[
                      gateStyles.primaryBtn,
                      {
                        flex: 1,
                        marginTop: 0,
                        backgroundColor: accent,
                        opacity:
                          loading || !goalText.trim() || !dueText.trim()
                            ? 0.5
                            : 1,
                      },
                    ]}
                  >
                    <Text style={gateStyles.primaryBtnText}>
                      {loading ? tr(lang, "aiThinking") : copy.startJourney}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </Animated.View>
        </Animated.View>
      </View>

      {pickerKey && (
        <SchedulePicker
          key={pickerKey}
          name={pickerKey}
          value={draftSchedule?.[pickerKey] || ""}
          onApply={(value) => {
            setDraftSchedule((prev) => ({ ...prev, [pickerKey]: value }));
            setPickerKey(null);
          }}
          onClose={() => setPickerKey(null)}
          lang={lang}
          colors={colors}
          accent={accent}
        />
      )}
    </Modal>
  );
}

function SettingsModal({
  open,
  gpsOnly,
  onClose,
  settings,
  update,
  currentGoal,
  currentDue,
  onUpdateGoal,
  generatingPlan,
  lang,
  colors,
  accent,
}: {
  open: boolean;
  gpsOnly: boolean;
  onClose: () => void;
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  currentGoal: string;
  currentDue: string;
  onUpdateGoal: (
    goal: string,
    due: string,
    nextSchedule?: Settings["schedule"]
  ) => Promise<boolean>;
  generatingPlan: boolean;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [local, setLocal] = useState(settings);
  const [goalDraft, setGoalDraft] = useState(currentGoal);
  const [dueDraft, setDueDraft] = useState(currentDue || deadlineInDays(7));
  const [pickerKey, setPickerKey] = useState<ScheduleKey | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    setLocal(settings);
    setGoalDraft(currentGoal);
    setDueDraft(currentDue || deadlineInDays(7));
  }, [settings, currentGoal, currentDue, open]);

  const copy = UI_COPY[lang] || UI_COPY.en;

  const save = async () => {
    await update(local);
    if (local.gpsEnabled) {
      try {
        await enableHomeAssistant(local);
      } catch (e: any) {
        await update({ ...local, gpsEnabled: false });
        Alert.alert(
          "IronWill",
          e?.message === "home-not-set"
            ? tr(lang, "setHome")
            : tr(lang, "permissionNeeded")
        );
        return;
      }
    } else {
      await disableHomeAssistant().catch(() => {});
    }
    onClose();
  };

  const setHome = async () => {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== "granted") throw new Error();
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        ...local,
        homeLat: loc.coords.latitude,
        homeLng: loc.coords.longitude,
      };
      setLocal(next);
      await update(next);
      Alert.alert("IronWill", tr(lang, "locationSaved"));
    } catch {
      Alert.alert("IronWill", tr(lang, "permissionNeeded"));
    }
  };

  return (
    <Modal visible={open} onRequestClose={onClose} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }]}>
        <View style={modalStyles.head}>
          <Text style={[modalStyles.title, { color: colors.text }]}>
            {tr(lang, gpsOnly ? "gpsTitle" : "settingsTitle")}
          </Text>
          <Pressable onPress={onClose}>
            <Text style={{ fontSize: 28, color: colors.muted }}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {gpsOnly ? (
            <>
              <Text style={[modalStyles.hint, { color: colors.muted }]}>
                {tr(lang, "gpsText")}
              </Text>
              <Toggle
                label={tr(lang, "gpsEnable")}
                value={local.gpsEnabled}
                onChange={(v) => setLocal({ ...local, gpsEnabled: v })}
                colors={colors}
                accent={accent}
              />
              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                <Pressable
                  onPress={setHome}
                  style={[
                    modalStyles.action,
                    {
                      flex: 1,
                      marginTop: 0,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: "700" }}>
                    📍 {local.homeLat != null ? tr(lang, "homeSet") : tr(lang, "setHome")}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setMapOpen(true)}
                  style={[
                    modalStyles.action,
                    {
                      flex: 1,
                      marginTop: 0,
                      borderColor: accent,
                      backgroundColor: colors.soft,
                    },
                  ]}
                >
                  <Text style={{ color: colors.softText, fontWeight: "800" }}>
                    🗺️ {copy.openLiveMap}
                  </Text>
                </Pressable>
              </View>

              {local.homeLat != null && (
                <>
                  <Text style={[modalStyles.label, { color: colors.text }]}>
                    {tr(lang, "radius")}: {local.homeRadius} m
                  </Text>
                  <MiniSlider
                    min={50}
                    max={500}
                    value={local.homeRadius}
                    onChange={(v) => setLocal({ ...local, homeRadius: v })}
                    accent={accent}
                  />
                  <Text style={[modalStyles.label, { color: colors.text }]}>
                    {tr(lang, "returnTime")}: {local.returnTime}
                  </Text>
                  <View style={modalStyles.wrap}>
                    {["19:00", "20:00", "21:00", "22:00"].map((tm) => (
                      <Pressable
                        key={tm}
                        onPress={() => setLocal({ ...local, returnTime: tm })}
                        style={[
                          modalStyles.choice,
                          {
                            borderColor:
                              local.returnTime === tm ? accent : colors.border,
                            backgroundColor:
                              local.returnTime === tm ? colors.soft : colors.card,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color:
                              local.returnTime === tm
                                ? colors.softText
                                : colors.text,
                          }}
                        >
                          {tm}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={{ height: 8 }} />
                  <TextInput
                    value={local.returnTime}
                    onChangeText={(v) => setLocal({ ...local, returnTime: v })}
                    placeholder="20:00"
                    placeholderTextColor={colors.muted}
                    style={[
                      modalStyles.input,
                      {
                        color: colors.text,
                        borderColor: colors.border,
                        backgroundColor: colors.input || colors.card,
                      },
                    ]}
                  />
                  <Text style={[modalStyles.label, { color: colors.text }]}>
                    {tr(lang, "reminder")}
                  </Text>
                  <TextInput
                    value={local.reminderText}
                    onChangeText={(v) => setLocal({ ...local, reminderText: v })}
                    placeholder={tr(lang, "reminderPlaceholder")}
                    placeholderTextColor={colors.muted}
                    multiline
                    style={[
                      modalStyles.input,
                      {
                        height: 80,
                        color: colors.text,
                        borderColor: colors.border,
                        backgroundColor: colors.input || colors.card,
                      },
                    ]}
                  />
                  <Text style={[modalStyles.hint, { color: colors.muted }]}>
                    {tr(lang, "gpsRequiresBuild")}
                  </Text>
                </>
              )}
            </>
          ) : (
            <>
              <Section title={tr(lang, "goalDeadline")} colors={colors} />
              <TextInput
                value={goalDraft}
                onChangeText={setGoalDraft}
                placeholder={tr(lang, "goalPlaceholder")}
                placeholderTextColor={colors.muted}
                style={[
                  modalStyles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input || colors.card,
                    marginBottom: 10,
                  },
                ]}
              />

              <DeadlineSelector
                value={dueDraft}
                onChange={setDueDraft}
                lang={lang}
                colors={colors}
                accent={accent}
              />

              <Section title={screenCopy[lang].schedule} colors={colors} />
              {scheduleKeys.map((key) => (
                <ScheduleField
                  key={key}
                  label={screenCopy[lang][key]}
                  value={local.schedule?.[key] || ""}
                  lang={lang}
                  colors={colors}
                  onPress={() => {
                    Keyboard.dismiss();
                    setPickerKey(key);
                  }}
                />
              ))}

              <Pressable
                disabled={generatingPlan}
                onPress={async () => {
                  await update(local);
                  const ok = await onUpdateGoal(
                    goalDraft,
                    dueDraft,
                    local.schedule
                  );
                  if (ok) onClose();
                }}
                style={[
                  modalStyles.action,
                  {
                    borderColor: accent,
                    backgroundColor: colors.soft,
                    alignItems: "center",
                    opacity: generatingPlan ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={{ color: colors.softText, fontWeight: "800" }}>
                  {generatingPlan
                    ? tr(lang, "aiThinking")
                    : `✨ ${copy.updateGoalBtn}`}
                </Text>
              </Pressable>

              <Section title={tr(lang, "language")} colors={colors} />
              <View style={modalStyles.wrap}>
                {LANGS.map((x) => {
                  const active = x.code === local.language;
                  return (
                    <Pressable
                      key={x.code}
                      onPress={() => setLocal({ ...local, language: x.code })}
                      style={[
                        modalStyles.choice,
                        {
                          borderColor: active ? accent : colors.border,
                          backgroundColor: active ? colors.soft : colors.card,
                        },
                      ]}
                    >
                      <Text
                        style={{ color: active ? colors.softText : colors.text }}
                      >
                        {x.native}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Section title={tr(lang, "appearance")} colors={colors} />
              <View style={modalStyles.wrap}>
                {(
                  [
                    ["system", tr(lang, "system")],
                    ["light", tr(lang, "light")],
                    ["dark", tr(lang, "dark")],
                  ] as const
                ).map(([k, label]) => {
                  const active = local.themeMode === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => setLocal({ ...local, themeMode: k })}
                      style={[
                        modalStyles.choice,
                        {
                          borderColor: active ? accent : colors.border,
                          backgroundColor: active ? colors.soft : colors.card,
                        },
                      ]}
                    >
                      <Text
                        style={{ color: active ? colors.softText : colors.text }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Section title={tr(lang, "accent")} colors={colors} />
              <Text style={[modalStyles.hint, { color: colors.muted }]}>
                {tr(lang, "accentHint")}
              </Text>
              <HueSlider
                value={local.accentHue}
                onChange={(v) => setLocal({ ...local, accentHue: v })}
              />
              <View
                style={[
                  modalStyles.preview,
                  { backgroundColor: hslToHex(local.accentHue, 82, 50) },
                ]}
              >
                <Text style={{ color: "#fff", fontWeight: "800" }}>IronWill</Text>
              </View>

              <Section title={tr(lang, "reminders")} colors={colors} />
              <Toggle
                label={tr(lang, "notifications")}
                value={local.notifications}
                onChange={async (v) => {
                  setLocal({ ...local, notifications: v });
                  if (v) await Notifications.requestPermissionsAsync();
                }}
                colors={colors}
                accent={accent}
              />
              <View style={{ height: 10 }} />
              <Text style={[modalStyles.label, { color: colors.text }]}>
                {tr(lang, "callMode")}
              </Text>
              <View style={modalStyles.wrap}>
                <Pressable
                  onPress={() =>
                    setLocal({ ...local, reminderMode: "notification" })
                  }
                  style={[
                    modalStyles.choice,
                    {
                      borderColor:
                        local.reminderMode === "notification"
                          ? accent
                          : colors.border,
                      backgroundColor:
                        local.reminderMode === "notification"
                          ? colors.soft
                          : colors.card,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        local.reminderMode === "notification"
                          ? colors.softText
                          : colors.text,
                    }}
                  >
                    {tr(lang, "notificationMode")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setLocal({ ...local, reminderMode: "voice" })}
                  style={[
                    modalStyles.choice,
                    {
                      borderColor:
                        local.reminderMode === "voice" ? accent : colors.border,
                      backgroundColor:
                        local.reminderMode === "voice" ? colors.soft : colors.card,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        local.reminderMode === "voice"
                          ? colors.softText
                          : colors.text,
                    }}
                  >
                    {tr(lang, "voiceMode")}
                  </Text>
                </Pressable>
              </View>
              {local.reminderMode === "voice" && (
                <Text style={[modalStyles.hint, { color: colors.muted }]}>
                  {tr(lang, "voiceModeHint")}
                </Text>
              )}
            </>
          )}

          <Pressable
            onPress={save}
            style={[modalStyles.save, { backgroundColor: accent }]}
          >
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>
              {tr(lang, "save")}
            </Text>
          </Pressable>
        </ScrollView>

        {pickerKey && (
          <SchedulePicker
            key={pickerKey}
            name={pickerKey}
            value={local.schedule?.[pickerKey] || ""}
            onApply={(value) => {
              setLocal((prev) => ({ ...prev, schedule: { ...prev.schedule, [pickerKey]: value } }));
              setPickerKey(null);
            }}
            onClose={() => setPickerKey(null)}
            lang={lang}
            colors={colors}
            accent={accent}
          />
        )}

        <Modal
          visible={mapOpen}
          onRequestClose={() => setMapOpen(false)}
          animationType="slide"
          presentationStyle="fullScreen"
        >
          <RouteMapScreen
            homeLat={local.homeLat}
            homeLng={local.homeLng}
            homeRadius={local.homeRadius}
            accent={accent}
            onSelectHome={async (lat, lng) => {
              const next = { ...local, homeLat: lat, homeLng: lng };
              setLocal(next);
              await update(next);
              setMapOpen(false);
              Alert.alert("IronWill", tr(lang, "locationSaved"));
            }}
            onClose={() => setMapOpen(false)}
          />
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, colors }: { title: string; colors: AppColors }) {
  return (
    <Text style={[modalStyles.section, { color: colors.text }]}>{title}</Text>
  );
}

function Toggle({
  label,
  value,
  onChange,
  colors,
  accent,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  colors: AppColors;
  accent: string;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[
        modalStyles.toggle,
        { borderColor: colors.border, backgroundColor: colors.card },
      ]}
    >
      <Text style={{ color: colors.text, fontWeight: "700", flex: 1 }}>
        {label}
      </Text>
      <View
        style={[
          modalStyles.switch,
          { backgroundColor: value ? accent : colors.border },
        ]}
      >
        <View
          style={[
            modalStyles.knob,
            { transform: [{ translateX: value ? 20 : 2 }] },
          ]}
        />
      </View>
    </Pressable>
  );
}

function HueSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const width = useRef(1);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) =>
        onChange(
          Math.max(
            0,
            Math.min(360, (e.nativeEvent.locationX / width.current) * 360)
          )
        ),
      onPanResponderMove: (e) =>
        onChange(
          Math.max(
            0,
            Math.min(360, (e.nativeEvent.locationX / width.current) * 360)
          )
        ),
    })
  ).current;

  return (
    <View style={{ justifyContent: "center", marginVertical: 12 }}>
      <View
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={[modalStyles.hueTrack, { marginVertical: 0 }]}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: `${(i / 12) * 100}%`,
              width: `${100 / 12 + 0.5}%`,
              top: 0,
              bottom: 0,
              backgroundColor: hslToHex(i * 30, 82, 50),
            }}
          />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          modalStyles.hueThumb,
          {
            top: -2,
            left: `${(value / 360) * 100}%`,
            backgroundColor: hslToHex(value, 82, 50),
          },
        ]}
      />
    </View>
  );
}

function MiniSlider({
  min,
  max,
  value,
  onChange,
  accent,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  accent: string;
}) {
  const width = useRef(1);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) =>
        onChange(
          Math.round(
            min +
              Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current)) *
                (max - min)
          )
        ),
      onPanResponderMove: (e) =>
        onChange(
          Math.round(
            min +
              Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current)) *
                (max - min)
          )
        ),
    })
  ).current;

  return (
    <View
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      {...pan.panHandlers}
      style={modalStyles.miniTrack}
    >
      <View
        style={{
          height: "100%",
          width: `${((value - min) / (max - min)) * 100}%`,
          backgroundColor: accent,
          borderRadius: 8,
        }}
      />
      <View
        style={[
          modalStyles.miniThumb,
          {
            left: `${((value - min) / (max - min)) * 100}%`,
            backgroundColor: accent,
          },
        ]}
      />
    </View>
  );
}

function Card({
  title,
  children,
  styles,
}: {
  title: string;
  children: React.ReactNode;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Button({
  title,
  onPress,
  disabled,
  styles,
  accent,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  styles: ReturnType<typeof makeStyles>;
  accent: string;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: accent },
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

function Nav({
  icon,
  label,
  active,
  onPress,
  styles,
  accent,
}: {
  icon: string;
  label: string;
  active: boolean;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
  accent: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.navItem, active && { backgroundColor: accent }]}
    >
      <Text style={{ fontSize: 13, marginBottom: 2 }}>{icon}</Text>
      <Text
        numberOfLines={1}
        style={[styles.navText, active && styles.navTextOn]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const deadlineStyles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  caption: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  dateValue: {
    fontSize: 17,
    fontWeight: "900",
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  presetsRow: {
    flexDirection: "row",
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
});

const gateStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,.65)",
    justifyContent: "center",
    padding: 20,
  },
  box: {
    borderRadius: 28,
    padding: 22,
    overflow: "hidden",
  },
  stepHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: "800",
  },
  dotsRow: {
    flexDirection: "row",
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    marginBottom: 6,
    letterSpacing: -0.4,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  lang: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1.5,
    borderRadius: 16,
    marginBottom: 10,
  },
  langText: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 10,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  primaryBtn: {
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 15,
  },
  secondaryBtn: {
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

const modalStyles = StyleSheet.create({
  head: {
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
  },
  section: {
    fontSize: 17,
    fontWeight: "900",
    marginTop: 18,
    marginBottom: 10,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choice: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 7,
  },
  toggle: {
    minHeight: 52,
    padding: 12,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  switch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
  action: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  save: {
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 24,
  },
  preview: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  hueTrack: {
    height: 22,
    borderRadius: 11,
    marginVertical: 12,
    overflow: "hidden",
    backgroundColor: "red",
    position: "relative",
  },
  hueThumb: {
    position: "absolute",
    top: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: "#fff",
    marginLeft: -13,
  },
  miniTrack: {
    height: 8,
    borderRadius: 8,
    backgroundColor: "#e7e5e4",
    marginVertical: 10,
    position: "relative",
  },
  miniThumb: {
    position: "absolute",
    top: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
  },
});
