import { CoachConversation } from "../components/home/CoachConversation";
import { planLength, readPlan, recoverySteps } from "../lib/planResult";
import { GoalPanel } from "../components/home/GoalPanel";
import { HueSlider } from "../components/home/HueSlider";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Alert,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  Vibration,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import * as Speech from "expo-speech";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ai } from "../lib/ai";
import { scheduleDailyGoalReminder } from "../lib/dailyGoalReminder";
import { detectLanguage, LANGS, Lang, tr } from "../lib/i18n";
import {
  contrastText,
  createThemeTokens,
  hslToHex,
  type ThemeMode,
  type AppColors,
} from "../lib/theme";
import {
  ScheduleField,
  ScheduleKey,
  SchedulePicker,
} from "../components/home/SchedulePicker";
import { RouteMapScreen } from "../modules/route/mobile";
import { MovementArchive } from "../components/home/MovementArchive";
import { scheduleKeys, screenCopy } from "../lib/home";
import { TaskQuiz } from "../components/home/TaskQuiz";
import {
  QuickSessionCard,
  quickProgress,
} from "../components/home/QuickSessionCard";
import { DailyEnergyPrompt } from "../components/home/DailyEnergyPrompt";
import { finishQuickStep, type QuickSession } from "../lib/quickSession";
import { disableHomeAssistant, enableHomeAssistant } from "../lib/location";
import {
  configureNotifications,
  initializeNotifications,
  createAICall,
  getAICall,
  completeAICall,
  snoozeAICall,
  cancelTaskCalls,
  type AICallSoundTemplate,
} from "../modules/ai-calls";

export type Task = {
  id: string;
  title: string;
  details?: string;
  resources?: string[];
  dayNumber?: number;
  time: string;
  min: number;
  done: boolean;
  date: string;
  quiz?: { q: string; a: string }[];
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
  challenge: ChallengeState;
};

type Settings = {
  schedule: Partial<Record<ScheduleKey, string>>;
  language: Lang;
  themeMode: ThemeMode;
  accentHue: number;
  notifications: boolean;
  gpsEnabled: boolean;
  homeLat?: number;
  homeLng?: number;
  homeRadius: number;
  returnTime: string;
  reminderText: string;
  reminderMode: "notification" | "voice";
  dailyGoalReminder: boolean;
};

type TabKey = "today" | "coach" | "study" | "stats" | "profile";

const KEY = "ironwill_state_v2";
const SETTINGS_KEY = "ironwill_settings_v2";
const ONBOARDING_KEY = "ironwill_onboarding_done_v1";
const today = () => new Date().toISOString().slice(0, 10);

const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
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
    aiCallTest: "Փորձարկել AI Call-ը",
    aiCallTestHint: "IronWill-ը կուղարկի փորձնական ծանուցում մոտ 10 վայրկյանում։",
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
    aiCallTest: "Проверить AI Call",
    aiCallTestHint: "IronWill отправит тестовое уведомление примерно через 10 секунд.",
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
    aiCallTest: "Test AI Call",
    aiCallTestHint: "IronWill will send a test notification in about 10 seconds.",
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
  dailyGoalReminder: false,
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
  return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
}

async function saveSettings(s: Settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function FadeSlideIn({
  delay = 0,
  onLayout,
  children,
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

export default function Home() {
  const systemScheme = useColorScheme();

  const [s, setS] = useState<State>(initial);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const [energy, setEnergy] = useState(3);
  const request = useRef<"plan" | "recovery" | null>(null);
  const [pending, setPending] = useState<"plan" | "recovery" | null>(null);
  const [recoveryFailed, setRecoveryFailed] = useState(false);
  const loading = pending !== null;
  const [activeCall, setActiveCall] = useState<{
    callId: string;
    taskId?: string;
    title: string;
    message: string;
    soundTemplate: AICallSoundTemplate;
  } | null>(null);
  const [focusDur, setFocusDur] = useState<25 | 50>(25);
  const [focusLeft, setFocusLeft] = useState<number | null>(null);

  const [tab, setTab] = useState<TabKey>("today");
  const [panel, setPanel] = useState<"goal" | null>(null);
  const [userSettingsOpen, setUserSettingsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapArchiveOpen, setMapArchiveOpen] = useState(false);
  const pageScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const focusOffset = useRef(0);

  useEffect(() => {
    pageScroll.current?.scrollTo({ y: 0, animated: false });
    if (tab !== "profile") setUserSettingsOpen(false);
  }, [tab]);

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

        const needsOnboarding = onboardFlag !== "1" || !st.goal.trim();
        setOnboardingOpen(needsOnboarding);
        setLoaded(true);

        if (se.notifications) {
          try {
            await initializeNotifications();
          } catch (error) {
            console.warn("Notifications are unavailable during startup:", error);
          }
        }
      } catch (error) {
        console.error("Failed to load app data:", error);
        setLoaded(true);
      }
    })();
  }, []);

  const lang = settings.language;
  const copy = UI_COPY[lang] || UI_COPY.en;

  const update = async (next: State) => {
    const withLevel = { ...next, level: calcLevel(next.xp) };
    setS(withLevel);
    await saveState(withLevel);
  };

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
    onAccent: contrastText(accent),
    heroSub: "#d6d3d1",
    track: dark ? "#343840" : "#51545a",
    glassBorder: tokens.border,
    softText: tokens.text,
  };

  const styles = makeStyles(colors, accent);

  const todays = useMemo(
    () => s.tasks.filter((t) => t.date === today()),
    [s.tasks]
  );

  const completed = todays.filter((t) => t.done).length;
  const nextTask = todays.find(task => !task.done);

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
    await saveSettings(next);
    setSettings(next);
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

  // Schedule a Task Call at the task's own date/time.
  async function scheduleTaskReminder(task: Task) {
    if (!settings.notifications || task.done) return null;

    const match = /^(\d{1,2}):(\d{2})$/.exec(task.time);
    if (!match) return null;

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;

    // Date is interpreted in the device's local timezone.
    const scheduledAt = new Date(
      `${task.date}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`
    );

    // Do not schedule reminders for tasks whose start time has passed.
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      return null;
    }

    const message =
      lang === "ru"
        ? `Ты планировал: ${task.title}. Время приступить к выполнению!`
        : lang === "hy"
        ? `Դու պլանավորել էիր՝ ${task.title}։ Ժամանակն է սկսել։`
        : `You planned: ${task.title}. It's time to get started!`;

    return createAICall({
      taskId: task.id,
      type: "TASK_CALL",
      title: task.title,
      message,
      scheduledAt,
    });
  }

  async function stopCallAudio() {
    Vibration.cancel();
    Speech.stop();
  }

  async function startIncomingCall(payload: {
    callId: string;
    taskId?: string;
    title: string;
    message: string;
    soundTemplate?: AICallSoundTemplate;
  }) {
    await stopCallAudio();
    const soundTemplate = payload.soundTemplate ?? "task_start";
    setActiveCall({
      callId: payload.callId,
      taskId: payload.taskId,
      title: payload.title,
      message: payload.message,
      soundTemplate,
    });

    Vibration.vibrate([0, 600, 400, 600], true);

    if (settings.reminderMode === "voice") {
      Speech.speak(payload.message, {
        language: lang === "ru" ? "ru-RU" : lang === "hy" ? "hy-AM" : "en-US",
        rate: 0.95,
      });
    }
  }

  async function markCallTaskDone(callId: string, taskId?: string) {
    let resolvedTaskId = taskId;
    if (!resolvedTaskId) {
      const call = await getAICall(callId);
      resolvedTaskId = call?.taskId;
    }
    if (resolvedTaskId) {
      const current = await loadState();
      const task = current.tasks.find((item) => item.id === resolvedTaskId);
      if (task && !task.done) {
        const tasks = current.tasks.map((item) =>
          item.id === resolvedTaskId ? { ...item, done: true } : item
        );
        const next = applyDailyActivity({ ...current, tasks }, 10);
        await saveState(next);
        setS(next);
        setEnergy(next.energy ?? 3);
      }
      await cancelTaskCalls(resolvedTaskId);
    }
    await completeAICall(callId);
  }

  // Handle incoming notifications in foreground, background tap, and action buttons.
  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      const data = notification.request.content.data as {
        callId?: string;
        taskId?: string;
        soundTemplate?: AICallSoundTemplate;
        title?: string;
        message?: string;
      };
      if (!data?.callId) return;
      startIncomingCall({
        callId: data.callId,
        taskId: data.taskId,
        title: data.title || notification.request.content.title || "IronWill",
        message: data.message || notification.request.content.body || "",
        soundTemplate: data.soundTemplate,
      });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(
      async (response) => {
        try {
          const data = response.notification.request.content.data as {
            callId?: string;
            taskId?: string;
            soundTemplate?: AICallSoundTemplate;
            title?: string;
            message?: string;
          };
          const callId = data?.callId;
          if (!callId) return;

          if (response.actionIdentifier === "DONE") {
            await stopCallAudio();
            setActiveCall(null);
            await markCallTaskDone(callId, data.taskId);
          } else if (response.actionIdentifier === "SNOOZE") {
            await stopCallAudio();
            setActiveCall(null);
            await snoozeAICall(callId, 10);
          } else {
            await startIncomingCall({
              callId,
              taskId: data.taskId,
              title: data.title || response.notification.request.content.title || "IronWill",
              message: data.message || response.notification.request.content.body || "",
              soundTemplate: data.soundTemplate,
            });
          }
        } catch (error) {
          console.error("AI Call response error:", error);
        }
      }
    );

    Notifications.getLastNotificationResponseAsync().then((initialResponse) => {
      const data = initialResponse?.notification.request.content.data as
        | {
            callId?: string;
            taskId?: string;
            soundTemplate?: AICallSoundTemplate;
            title?: string;
            message?: string;
          }
        | undefined;
      if (
        data?.callId &&
        initialResponse?.actionIdentifier ===
          Notifications.DEFAULT_ACTION_IDENTIFIER
      ) {
        startIncomingCall({
          callId: data.callId,
          taskId: data.taskId || undefined,
          title:
            data.title ||
            initialResponse.notification.request.content.title ||
            "IronWill",
          message:
            data.message ||
            initialResponse.notification.request.content.body ||
            "",
          soundTemplate: data.soundTemplate,
        });
      }
      if (initialResponse) {
        Notifications.clearLastNotificationResponseAsync();
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
      stopCallAudio();
    };
  }, [settings.reminderMode, lang]);

  async function generatePlanForGoal(
    targetGoal: string,
    targetDue: string,
    targetLang: Lang,
    finishOnboarding = false
  ): Promise<string | null> {
    if (request.current) return tr(targetLang, "aiThinking");
    const startDate = today();
    const totalDays = planLength(startDate, targetDue.trim());
    if (!totalDays) return tr(targetLang, "validDeadline");
    if (!targetGoal.trim()) return tr(targetLang, "yourGoal");
    request.current = "plan";
    setPending("plan");
    try {
      const result = await ai("plan", {
        goal: targetGoal.trim(),
        startDate,
        schedule: settings.schedule,
        due: targetDue.trim(),
        totalDays,
        level: s.level ?? 1,
        difficulty: s.difficulty,
        energy,
        language: targetLang,
        history: s.tasks
          .slice(-10)
          .map((t) => ({ title: t.title, done: t.done })),
      });

      const tasks = readPlan(result, startDate, totalDays, String(Date.now()));
      if (!tasks.some(task => task.date === startDate)) return tr(targetLang, "emptyPlan");

      const current = await loadState();
      const replaceableTasks = current.tasks.filter(task => task.date >= startDate);
      const nextState = {
        ...current,
        goal: targetGoal.trim(),
        due: targetDue.trim(),
        tasks: [...current.tasks.filter(task => task.date < startDate), ...tasks],
      };
      if (finishOnboarding) {
        await AsyncStorage.multiSet([
          [KEY, JSON.stringify(nextState)],
          [ONBOARDING_KEY, "1"],
          ["ironwill_language_selected", "1"],
        ]);
      } else {
        await saveState(nextState);
      }
      setS(nextState);
      setRecoveryFailed(false);
      for (const previousTask of replaceableTasks) {
        await cancelTaskCalls(previousTask.id).catch((error) =>
          console.warn("Could not cancel previous Task Call:", error)
        );
      }

      const upcomingLimit = addDays(7);
      for (const task of tasks) {
        if (task.date <= upcomingLimit) {
          await scheduleTaskReminder(task).catch((error) =>
            console.warn("Could not schedule Task Call:", task.id, error)
          );
        }
      }
      if (settings.dailyGoalReminder) {
        const todayOnly = tasks.filter((t) => t.date === today());
        try {
          await scheduleDailyGoalReminder({
            settings,
            goal: targetGoal,
            tasks: todayOnly.map(({ title, done, time }) => ({ title, done, time })),
          });
        } catch (error: any) {
          console.warn("Could not refresh the daily goal reminder:", error);
          Alert.alert("AI Reminder", error?.message || tr(targetLang, "aiError"));
        }
      }
      return null;
    } catch {
      return tr(targetLang, "planError");
    } finally {
      request.current = null;
      setPending(null);
    }
  }

  async function runRecovery() {
    if (request.current) return;
    const unfinished = todays.filter(task => !task.done);
    if (!unfinished.length) return Alert.alert("IronWill", tr(lang, "allDone"));
    request.current = "recovery";
    setPending("recovery");
    setRecoveryFailed(false);
    try {
      const result = await ai("recovery", {
        goal: s.goal, tasks: unfinished, energy, language: lang,
      });
      const requested = new Set(unfinished.map(task => task.id));
      const steps = recoverySteps(result, requested);
      if (!steps.size) {
        setRecoveryFailed(true);
        return;
      }
      const current = await loadState();
      const tasks = current.tasks.map(task => {
        const title = steps.get(task.id);
        if (!title || task.done) return task;
        // The original instructions and quiz describe the longer task.
        return { ...task, title, min: 5, details: undefined, resources: undefined, quiz: undefined };
      });
      if (!tasks.some((task, i) => task !== current.tasks[i])) return;
      const next = { ...current, tasks, difficulty: Math.max(1, current.difficulty - 1) };
      await saveState(next);
      setS(next);
    } catch {
      setRecoveryFailed(true);
    } finally {
      request.current = null;
      setPending(null);
    }
  }

  async function askCoach(
    question: string,
    history: { role: "user" | "assistant"; content: string }[]
  ): Promise<string> {
    const answer = await ai("coach", {
      question,
      history,
      language: lang,
      context: {
        goal: s.goal,
        deadline: s.due,
        energy,
        progress: pct,
        today: {
          completed,
          total: todays.length,
          nextTask: nextTask?.title ?? null,
        },
        streak: s.streak,
      },
    });
    return cleanMarkdown(answer?.text || "");
  }

  async function toggleTask(task: Task) {
    const next = { ...task, done: !task.done };
    const tasks = s.tasks.map((t) => (t.id === task.id ? next : t));
    const updated = applyDailyActivity({ ...s, tasks }, next.done ? 10 : -10);
    await update(updated);
    if (next.done) {
      await cancelTaskCalls(task.id).catch((error) =>
        console.warn("Could not cancel completed Task Call:", error)
      );
    }
  }

  async function testAICall() {
    try {
      await initializeNotifications();
      const call = await createAICall({
        type: "TASK_CALL",
        soundTemplate: "tasks_pending",
        title: lang === "ru" ? "Тестовый звонок IronWill" : lang === "hy" ? "IronWill փորձնական զանգ" : "IronWill test call",
        message:
          lang === "ru"
            ? "Если ты видишь это уведомление, система AI Calls работает."
            : lang === "hy"
            ? "Եթե տեսնում ես այս ծանուցումը, AI Calls համակարգն աշխատում է։"
            : "If you can see this notification, AI Calls is working.",
        scheduledAt: new Date(Date.now() + 10_000),
      });
      Alert.alert(
        "IronWill",
        lang === "ru"
          ? "Тестовый AI Call запланирован. Проверь уведомления через 10 секунд."
          : lang === "hy"
          ? "Փորձնական AI Call-ը պլանավորվեց։ Ստուգիր ծանուցումները 10 վայրկյանից։"
          : "Test AI Call scheduled. Check your notifications in 10 seconds."
      );
      return call;
    } catch (error: any) {
      Alert.alert(
        "IronWill",
        error?.message ||
          (lang === "ru"
            ? "Не удалось запланировать тестовое уведомление. Проверь разрешения."
            : "Could not schedule the test notification. Check permissions.")
      );
    }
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
  const settingsProps = {
    tasks: s.tasks.filter(task => task.date >= today()),
    onOpenToday: () => {
      setPanel(null);
      setUserSettingsOpen(false);
      setTab("today");
      pageScroll.current?.scrollTo({ y: 0, animated: true });
    },
    requestBusy: loading,
    settings,
    update: updateSettings,
    currentGoal: s.goal,
    currentDue: s.due,
    onScheduleGoalReminder: async (nextSettings: Settings) => {
      await scheduleDailyGoalReminder({
        settings: nextSettings,
        goal: s.goal,
        tasks: todays.map(({ title, done, time }) => ({ title, done, time })),
      });
    },
    onUpdateGoal: (newGoal: string, newDue: string) =>
      generatePlanForGoal(newGoal, newDue, settings.language),
    generatingPlan: pending === "plan",
    onTestAICall: testAICall,
    lang,
    colors,
    accent,
  };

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
    <SafeAreaView style={styles.safe}>
      {!(tab === "profile" && userSettingsOpen) && (
        <View style={styles.header}>
        <View>
          <Text style={styles.brand}>
            Iron<Text style={{ color: accent }}>Will</Text>
          </Text>
          <Text style={styles.muted}>
            Lvl {s.level ?? 1} • {tr(lang, "todayShort")}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setTab("profile")}
            style={[styles.badge, { backgroundColor: colors.soft }]}
          >
            <Text style={[styles.badgeText, { color: accent }]}>{s.xp} XP</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "mapTitle")}
            onPress={() => setMapOpen(true)}
            style={[
              styles.gear,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ fontSize: 19 }}>📍</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "user")}
            onPress={() => {
              setTab("profile");
              setUserSettingsOpen(true);
              pageScroll.current?.scrollTo({ y: 0, animated: true });
            }}
            style={[
              styles.gear,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ fontSize: 19 }}>👤</Text>
          </Pressable>
        </View>
        </View>
      )}

      {tab === "profile" && userSettingsOpen ? (
        <SettingsModal
          {...settingsProps}
          initialPage="settings"
          onClose={() => {
            setUserSettingsOpen(false);
            setTab("today");
          }}
          embedded
        />
      ) : (
      <ScrollView
        ref={pageScroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
                  <Text style={[styles.kicker, { color: colors.heroSub }]}>
                    {tr(lang, "yourGoal").toUpperCase()}
                  </Text>
                  <View style={styles.heroPctPill}>
                    <Text style={styles.heroPctText}>{pct}%</Text>
                  </View>
                </View>

                <Text style={styles.heroTitle} numberOfLines={2}>
                  {s.goal || tr(lang, "goalAssistant")}
                </Text>

                {!!s.due && <Text style={styles.heroDueText}>🗓 {s.due}</Text>}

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

                <View style={styles.nextAction}>
                  <Text style={styles.heroDueText}>{tr(lang, nextTask ? "upNext" : "todayProgress")}</Text>
                  <Text style={styles.nextTaskTitle}>
                    {nextTask?.title || tr(lang, todays.length ? "allDone" : "noPlanToday")}
                  </Text>
                  {nextTask && <Text style={styles.heroDueText}>{nextTask.time} · {nextTask.min} {tr(lang, "minutes")}</Text>}
                </View>
                <View style={styles.heroActions}>
                  <Pressable accessibilityRole="button" onPress={() => setPanel("goal")}
                    style={[styles.heroActionPill, { backgroundColor: accent }]}>
                    <Text style={[styles.heroActionText, { color: colors.onAccent }]}>
                      {tr(lang, s.goal ? "viewGoal" : "createGoal")}
                    </Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" style={styles.heroActionPill}
                    onPress={() => pageScroll.current?.scrollTo({ y: focusOffset.current, animated: true })}>
                    <Text style={styles.heroActionText}>{tr(lang, "focusShortcut")}</Text>
                  </Pressable>
                  {nextTask && <Pressable accessibilityRole="button" disabled={loading}
                    style={styles.heroActionPill} onPress={runRecovery}>
                    <Text style={styles.heroActionText}>{tr(lang, pending === "recovery" ? "aiThinking" : recoveryFailed ? "retry" : "recover")}</Text>
                  </Pressable>}
                </View>
              </View>
            </FadeSlideIn>

            <FadeSlideIn delay={70}>
              <Card
                title={`${copy.todayPlanTitle} • ${completed}/${todays.length}`}
                styles={styles}
              >
                {todays.length === 0 ? (
                  <Text style={styles.muted}>{tr(lang, "noPlanToday")}</Text>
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
              </Card>
            </FadeSlideIn>

            <FadeSlideIn delay={140}>
              <Card title={tr(lang, "energy")} styles={styles}>
                <View style={styles.row}>
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = n === energy;
                    return (
                      <Pressable
                        key={n}
                        onPress={async () => {
                          setEnergy(n);
                          await update({ ...s, energy: n });
                        }}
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
                            { color: accent, fontWeight: "800" },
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

            <FadeSlideIn delay={260} onLayout={e => { focusOffset.current = e.nativeEvent.layout.y; }}>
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
                            { color: selected ? accent : colors.muted },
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

            <FadeSlideIn delay={320}>
              <Card title={tr(lang, "recoveryTitle")} styles={styles}>
                <Text accessibilityLiveRegion="polite" style={styles.text}>{tr(lang, recoveryFailed ? "recoveryError" : "recoveryText")}</Text>
                <Button
                  title={tr(lang, pending === "recovery" ? "aiThinking" : recoveryFailed ? "retry" : "recover")}
                  styles={styles}
                  accent={accent}
                  disabled={loading}
                  onPress={runRecovery}
                />
              </Card>
            </FadeSlideIn>
          </>
        )}

        <CoachConversation
          visible={tab === "coach"}
          lang={lang}
          colors={colors}
          prompts={QUICK_PROMPTS[lang]}
          goal={s.goal}
          progress={pct}
          energy={energy}
          completedTasks={completed}
          totalTasks={todays.length}
          ask={askCoach}
        />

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

        {tab === "stats" && (
          <FadeSlideIn>
            <Stats
              s={s}
              pct={pct}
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
              lang={lang}
              styles={styles}
              colors={colors}
              accent={accent}
            />
          </FadeSlideIn>
        )}
      </ScrollView>
      )}

      {!(tab === "profile" && userSettingsOpen) && (
        <View
          style={[
            styles.nav,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
        <Nav
          emoji="📅"
          label={tr(lang, "today")}
          active={tab === "today"}
          onPress={() => setTab("today")}
          styles={styles}
          accent={accent}
        />
        <Nav
          emoji="💬"
          label={tr(lang, "coach")}
          active={tab === "coach"}
          onPress={() => setTab("coach")}
          styles={styles}
          accent={accent}
        />
        <Nav
          emoji="🧠"
          label={tr(lang, "study")}
          active={tab === "study"}
          onPress={() => setTab("study")}
          styles={styles}
          accent={accent}
        />
        <Nav
          emoji="🛡️"
          label={tr(lang, "user")}
          active={tab === "profile"}
          onPress={() => {
            setTab("profile");
            setUserSettingsOpen(true);
          }}
          styles={styles}
          accent={accent}
        />
        </View>
      )}

      {panel && <SettingsModal
        {...settingsProps}
        initialPage={panel}
        onClose={() => setPanel(null)}
      />}

      {mapOpen && (
        <Modal visible onRequestClose={() => {
          setMapArchiveOpen(false);
          setMapOpen(false);
        }}
          animationType="slide" presentationStyle="fullScreen">
          {mapArchiveOpen ? (
            <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
              <View style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-end",
                paddingHorizontal: 16,
                paddingVertical: 8,
                gap: 10,
              }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr(lang, "mapBack")}
                  onPress={() => setMapArchiveOpen(false)}
                  style={{
                    width: 42, height: 42, alignItems: "center", justifyContent: "center",
                    borderRadius: 21, backgroundColor: colors.card,
                  }}
                >
                  <Ionicons name="map-outline" size={20} color={colors.text} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr(lang, "mapClose")}
                  onPress={() => {
                    setMapArchiveOpen(false);
                    setMapOpen(false);
                  }}
                  style={{
                    width: 42, height: 42, alignItems: "center", justifyContent: "center",
                    borderRadius: 21, backgroundColor: colors.card,
                  }}
                >
                  <Ionicons name="close" size={23} color={colors.text} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
                <MovementArchive lang={lang} colors={colors} accent={accent} />
              </ScrollView>
            </SafeAreaView>
          ) : (
            <RouteMapScreen
              homeLat={settings.homeLat}
              homeLng={settings.homeLng}
              homeRadius={settings.homeRadius}
              accent={accent}
              lang={lang}
              colors={colors}
              onClose={() => setMapOpen(false)}
              onOpenArchive={() => setMapArchiveOpen(true)}
              onClearHome={async () => {
                const next = {
                  ...settings,
                  homeLat: undefined,
                  homeLng: undefined,
                  gpsEnabled: false,
                };
                try {
                  await updateSettings(next);
                } catch (error) {
                  console.error("Could not remove the saved home location:", error);
                  Alert.alert("IronWill", tr(lang, "settingsSaveError"));
                  return;
                }
                await disableHomeAssistant().catch(error =>
                  console.warn("Could not disable the GPS assistant after removing home:", error)
                );
                Alert.alert("IronWill", tr(lang, "mapHomeRemoved"));
              }}
              onSelectHome={async (homeLat, homeLng) => {
                const next = { ...settings, homeLat, homeLng };
                try {
                  await updateSettings(next);
                } catch (error) {
                  console.error("Could not save the selected home location:", error);
                  Alert.alert("IronWill", tr(lang, "settingsSaveError"));
                  return false;
                }
                if (next.gpsEnabled) {
                  try {
                    await enableHomeAssistant(next);
                  } catch (error: any) {
                    console.error("Could not refresh GPS assistant after changing home:", error);
                    const disabled = { ...next, gpsEnabled: false };
                    try {
                      await updateSettings(disabled);
                    } catch (saveError) {
                      console.error("Could not disable GPS after setup failed:", saveError);
                    }
                    Alert.alert(
                      "IronWill",
                      tr(lang, error?.message === "home-not-set" ? "setHome" : "permissionNeeded")
                    );
                    return false;
                  }
                }
                Alert.alert("IronWill", tr(lang, "locationSaved"));
                return true;
              }}
            />
          )}
        </Modal>
      )}

      {onboardingOpen && <OnboardingGate
        settings={settings}
        updateSettings={updateSettings}
        initialGoal={s.goal}
        initialDue={s.due}
        loading={loading}
        onFinish={async (chosenGoal, chosenDue, chosenLang) => {
          const error = await generatePlanForGoal(
            chosenGoal,
            chosenDue,
            chosenLang,
            true
          );
          if (!error) setOnboardingOpen(false);
          return error;
        }}
        colors={colors}
        accent={accent}
      />}
      <Modal
        visible={!!activeCall}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={async () => {
          await stopCallAudio();
          setActiveCall(null);
        }}
      >
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "#0b0f17",
            justifyContent: "space-between",
            padding: 28,
          }}
        >
          <View style={{ alignItems: "center", marginTop: 48 }}>
            <Text style={{ color: accent, fontSize: 13, fontWeight: "800", letterSpacing: 1.5 }}>
              IRONWILL AI CALL
            </Text>
            <Text style={{ color: "#ffffff", fontSize: 28, fontWeight: "900", marginTop: 18, textAlign: "center" }}>
              {activeCall?.title}
            </Text>
            <Text style={{ color: "#cbd5e1", fontSize: 17, lineHeight: 24, marginTop: 16, textAlign: "center" }}>
              {activeCall?.message}
            </Text>
          </View>

          <View style={{ gap: 12, marginBottom: 24 }}>
            <Pressable
              onPress={async () => {
                if (!activeCall) return;
                const { callId, taskId } = activeCall;
                await stopCallAudio();
                setActiveCall(null);
                await markCallTaskDone(callId, taskId);
              }}
              style={{
                backgroundColor: "#16a34a",
                paddingVertical: 18,
                borderRadius: 18,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>
                ✓ Выполнил / Ответить
              </Text>
            </Pressable>

            <Pressable
              onPress={async () => {
                if (!activeCall) return;
                const { callId } = activeCall;
                await stopCallAudio();
                setActiveCall(null);
                await snoozeAICall(callId, 10).catch(() => {});
              }}
              style={{
                backgroundColor: "#1e293b",
                paddingVertical: 16,
                borderRadius: 18,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#f8fafc", fontSize: 16, fontWeight: "700" }}>
                ⏰ Отложить на 10 мин
              </Text>
            </Pressable>

            <Pressable
              onPress={async () => {
                await stopCallAudio();
                setActiveCall(null);
              }}
              style={{
                backgroundColor: "#dc2626",
                paddingVertical: 16,
                borderRadius: 18,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>
                ✕ Сбросить
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function ProfileScreen({
  s,
  lang,
  styles,
  colors,
  accent,
}: {
  s: State;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const level = s.level ?? calcLevel(s.xp);
  const xpInLevel = s.xp % 100;
  const xpLeft = level >= 10 ? 0 : 100 - xpInLevel;
  const totalDone = s.tasks.filter((t) => t.done).length;
  const focusMin = s.focusMinutes ?? 0;
  const focusSessions = s.focusSessions ?? Math.floor(focusMin / 25);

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
              Level {level} / 10 • {s.xp} XP
            </Text>
          </View>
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
          <Text style={[styles.statValue, { color: accent }]}>🔥 {s.streak}</Text>
          <Text style={styles.small}>{tr(lang, "streak")}</Text>
        </View>
        <View
          style={[
            styles.statTile,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.statValue, { color: accent }]}>
            {focusMin}m
          </Text>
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
                  backgroundColor: a.unlocked ? colors.soft : colors.input,
                  opacity: a.unlocked ? 1 : 0.5,
                },
              ]}
            >
              <Text style={{ fontSize: 20 }}>{a.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: a.unlocked ? colors.softText : colors.muted },
                  ]}
                >
                  {a.title}
                </Text>
                <Text style={styles.microLabel}>{a.desc}</Text>
              </View>
              {a.unlocked && (
                <Text style={{ color: accent, fontWeight: "900" }}>✓</Text>
              )}
            </View>
          ))}
        </View>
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
  const [quizOpen, setQuizOpen] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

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
          style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}
        >
          <View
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
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.taskTitle, task.done && styles.done]}>
              {task.title}
            </Text>
            <View style={styles.taskMetaRow}>
              {task.dayNumber ? (
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>День {task.dayNumber}</Text>
                </View>
              ) : null}
              <View style={styles.metaPill}>
                <Text style={styles.metaPillText}>🕒 {task.time}</Text>
              </View>
              <View style={styles.metaPill}>
                <Text style={styles.metaPillText}>
                  {task.min} {tr(lang, "minutes")}
                </Text>
              </View>
            </View>
            {!!task.details && (
              <Text style={[styles.small, { marginTop: 6 }]}>
                {task.details}
              </Text>
            )}
            {!!task.resources?.length && (
              <Text style={[styles.small, { marginTop: 4, color: accent }]}>
                📚 {task.resources.join(" • ")}
              </Text>
            )}
          </View>
        </Pressable>
        {task.quiz && task.quiz.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open quiz for ${task.title}`}
            onPress={() => setQuizOpen((open) => !open)}
            style={[styles.metaPill, { backgroundColor: colors.soft }]}
          >
            <Text style={[styles.metaPillText, { color: accent }]}>
              Quiz ({task.quiz.length})
            </Text>
          </Pressable>
        )}
      </View>
      {quizOpen && task.quiz && task.quiz.length > 0 && (
        <TaskQuiz
          questions={task.quiz}
          lang={lang}
          styles={styles}
          accent={accent}
          onClose={() => setQuizOpen(false)}
        />
      )}
    </Animated.View>
  );
}

function OnboardingGate({
  settings,
  updateSettings,
  initialGoal,
  initialDue,
  loading,
  onFinish,
  colors,
  accent,
}: {
  settings: Settings;
  updateSettings: (s: Settings) => Promise<void>;
  initialGoal: string;
  initialDue: string;
  loading: boolean;
  onFinish: (goal: string, due: string, lang: Lang) => Promise<string | null>;
  colors: AppColors;
  accent: string;
}) {
  const [planError, setPlanError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [goalText, setGoalText] = useState(initialGoal);
  const [dueText, setDueText] = useState(initialDue || addDays(7));

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.92)).current;
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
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
  }, [cardOpacity, cardScale]);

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
                  editable={!loading}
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

                <View style={gateStyles.presetRow}>
                  {[
                    { label: "+3d", date: addDays(3) },
                    { label: "+7d", date: addDays(7) },
                    { label: "+14d", date: addDays(14) },
                    { label: "+30d", date: addDays(30) },
                  ].map((p) => {
                    const selected = dueText === p.date;
                    return (
                      <Pressable
                        key={p.label}
                        disabled={loading}
                        onPress={() => setDueText(p.date)}
                        style={[
                          gateStyles.presetChip,
                          {
                            borderColor: selected ? accent : colors.border,
                            backgroundColor: selected
                              ? colors.soft
                              : colors.input,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: selected ? colors.softText : colors.muted,
                          }}
                        >
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextInput
                  editable={!loading}
                  value={dueText}
                  onChangeText={setDueText}
                  placeholder={tr(lang, "duePlaceholder")}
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

                {!!planError && <Text accessibilityRole="alert" style={{ color: colors.text }}>{planError}</Text>}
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
                      setPlanError(null);
                      try {
                        setPlanError(await onFinish(goalText, dueText, lang));
                      } catch {
                        setPlanError(tr(lang, "settingsSaveError"));
                      }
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
                      {loading ? tr(lang, "aiThinking") : planError ? tr(lang, "retry") : copy.startJourney}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function SettingsModal({
  initialPage,
  tasks,
  onOpenToday,
  requestBusy,
  onClose,
  settings,
  update,
  currentGoal,
  currentDue,
  onUpdateGoal,
  onScheduleGoalReminder,
  generatingPlan,
  onTestAICall,
  lang,
  colors,
  accent,
  embedded = false,
}: {
  initialPage: "settings" | "goal";
  onOpenToday: () => void;
  requestBusy: boolean;
  tasks: Task[];
  onClose: () => void;
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  currentGoal: string;
  currentDue: string;
  onUpdateGoal: (goal: string, due: string) => Promise<string | null>;
  onScheduleGoalReminder: (settings: Settings) => Promise<void>;
  generatingPlan: boolean;
  onTestAICall: () => Promise<unknown>;
  lang: Lang;
  colors: AppColors;
  accent: string;
  embedded?: boolean;
}) {
  const [local, setLocal] = useState(settings);
  const [choosingHue, setChoosingHue] = useState(false);
  const [showGoal, setShowGoal] = useState(initialPage === "goal");
  const [section, setSection] = useState<"appearance" | "schedule" | "reminders" | "gpsTitle">("appearance");
  const [editingSchedule, setEditingSchedule] = useState<ScheduleKey | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const busy = saving || (showGoal && generatingPlan);

  function dismiss() {
    if (busy) return;
    if (showGoal && initialPage === "settings") setShowGoal(false);
    else onClose();
  }

  const copy = UI_COPY[lang] || UI_COPY.en;

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      let next = local;
      try {
        await onScheduleGoalReminder(next);
      } catch (error: any) {
        next = { ...next, dailyGoalReminder: false };
        setLocal(next);
        await onScheduleGoalReminder(next).catch(error => console.warn("Could not cancel daily reminder:", error));
        Alert.alert("IronWill", error?.message || tr(lang, "aiError"));
      }
      if (next.gpsEnabled) {
        try {
          await enableHomeAssistant(next);
        } catch (error: any) {
          next = { ...next, gpsEnabled: false };
          setLocal(next);
          await update(next);
          Alert.alert("IronWill", tr(lang, error?.message === "home-not-set" ? "setHome" : "permissionNeeded"));
          return;
        }
      } else {
        await disableHomeAssistant().catch(error =>
          console.warn("Could not disable GPS assistant:", error)
        );
      }
      await update(next);
      onClose();
    } catch {
      Alert.alert("IronWill", tr(lang, "settingsSaveError"));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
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
    } catch {
      Alert.alert("IronWill", tr(lang, "permissionNeeded"));
    }
  };

  const screenContent = (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={[modalStyles.head, embedded && { justifyContent: "flex-start", gap: 12 }]}>
          {embedded ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr(lang, "close")}
                disabled={busy}
                onPress={dismiss}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={24} color={colors.text} />
              </Pressable>
              {showGoal && (
                <Text accessibilityRole="header" style={[modalStyles.title, { color: colors.text }]}>
                  {tr(lang, "yourGoal")}
                </Text>
              )}
            </>
          ) : (
            <>
              <Text accessibilityRole="header" style={[modalStyles.title, { color: colors.text }]}>
                {tr(lang, showGoal ? "yourGoal" : "settingsTitle")}
              </Text>
              <Pressable accessibilityRole="button" disabled={busy} onPress={dismiss} hitSlop={8}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  {showGoal && initialPage === "settings" ? copy.backStep : tr(lang, "close")}
                </Text>
              </Pressable>
            </>
          )}
        </View>
        {showGoal ? (
          <ScrollView key="goal" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
            <GoalPanel goal={currentGoal} due={currentDue} tasks={tasks} lang={lang} colors={colors}
              busy={requestBusy} generating={generatingPlan} dateInDays={addDays} generate={onUpdateGoal} onOpenToday={onOpenToday} />
          </ScrollView>
        ) : (
          <>
            <ScrollView key={section} scrollEnabled={!choosingHue} keyboardShouldPersistTaps="handled"
              pointerEvents={saving ? "none" : "auto"} contentContainerStyle={{ padding: 16 }}>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => setShowGoal(true)}
                style={[modalStyles.action, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>{tr(lang, currentGoal ? "viewGoal" : "createGoal")}  ›</Text>
              </Pressable>
              <View style={modalStyles.wrap} accessibilityRole="tablist">
                {(["appearance", "schedule", "reminders", "gpsTitle"] as const).map(key => (
                  <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: section === key }}
                    onPress={() => setSection(key)} style={[modalStyles.choice, {
                      borderColor: section === key ? accent : colors.border,
                      backgroundColor: section === key ? colors.soft : colors.card,
                    }]}>
                    <Text style={{ color: colors.text }}>{key === "schedule" ? screenCopy[lang].schedule : tr(lang, key)}</Text>
                  </Pressable>
                ))}
              </View>
              {section === "schedule" && (
                <>
                  <Section title={screenCopy[lang].schedule} colors={colors} />
                  {scheduleKeys.map(key => (
                    <ScheduleField
                      key={key}
                      label={screenCopy[lang][key]}
                      value={local.schedule[key] || ""}
                      lang={lang}
                      colors={colors}
                      onPress={() => setEditingSchedule(key)}
                    />
                  ))}
                </>
              )}
              {section === "appearance" && (
                <>
                  <Section title={tr(lang, "language")} colors={colors} />
                  <View style={modalStyles.wrap}>
                    {LANGS.map((x) => {
                      const active = x.code === local.language;
                      return (
                        <Pressable
                          key={x.code}
                          accessibilityRole="button" accessibilityState={{ selected: active }}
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
                          accessibilityRole="button" accessibilityState={{ selected: active }}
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
                    label={tr(lang, "accent")}
                    value={local.accentHue}
                    onChange={accentHue => setLocal(previous => ({ ...previous, accentHue }))}
                    onDraggingChange={setChoosingHue}
                  />
                  <View
                    style={[
                      modalStyles.preview,
                      { backgroundColor: hslToHex(local.accentHue, 82, 50) },
                    ]}
                  >
                    <Text style={{ color: contrastText(hslToHex(local.accentHue)), fontWeight: "800" }}>IronWill</Text>
                  </View>
                </>
              )}
              {section === "reminders" && (
                <>
                  <Section title={tr(lang, "reminders")} colors={colors} />
                  <Toggle
                    label={tr(lang, "notifications")}
                    value={local.notifications}
                    onChange={async (v) => {
                      setLocal({
                        ...local,
                        notifications: v,
                        dailyGoalReminder: v ? local.dailyGoalReminder : false,
                      });
                      if (v) await initializeNotifications();
                    }}
                    colors={colors}
                    accent={accent}
                  />
                  <Toggle
                    label={tr(lang, "dailyGoalReminder")}
                    value={local.dailyGoalReminder}
                    onChange={async (v) => {
                      if (v && !local.notifications) {
                        Alert.alert("IronWill", tr(lang, "notifications"));
                        return;
                      }
                      if (v) {
                        try {
                          await initializeNotifications();
                        } catch (error: any) {
                          Alert.alert("IronWill", error?.message || tr(lang, "aiError"));
                          return;
                        }
                      }
                      setLocal({ ...local, dailyGoalReminder: v });
                    }}
                    colors={colors}
                    accent={accent}
                  />
                  {(local.dailyGoalReminder || local.gpsEnabled) && (
                    <>
                      {local.dailyGoalReminder && (
                        <Text style={[modalStyles.hint, { color: colors.muted, marginTop: 8 }]}>
                          {tr(lang, "dailyGoalReminderHint")}
                        </Text>
                      )}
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
                                borderColor: local.returnTime === tm ? accent : colors.border,
                                backgroundColor: local.returnTime === tm ? colors.soft : colors.card,
                              },
                            ]}
                          >
                            <Text style={{ color: local.returnTime === tm ? colors.softText : colors.text }}>
                              {tm}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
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
                    </>
                  )}
                  <Text style={[modalStyles.hint, { color: colors.muted, marginTop: 8 }]}>
                    {copy.aiCallTestHint}
                  </Text>
                  <Pressable
                    onPress={onTestAICall}
                    style={[
                      modalStyles.action,
                      {
                        borderColor: accent,
                        backgroundColor: colors.soft,
                        alignItems: "center",
                        marginTop: 2,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.softText, fontWeight: "800" }}>
                      🔔 {copy.aiCallTest}
                    </Text>
                  </Pressable>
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
              {section === "gpsTitle" && (
                <>
                  <Section title={tr(lang, "gpsTitle")} colors={colors} />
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
                  <Pressable
                    onPress={setHome}
                    style={[
                      modalStyles.action,
                      { borderColor: colors.border, backgroundColor: colors.card },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontWeight: "700" }}>
                      📍 {local.homeLat != null ? tr(lang, "homeSet") : tr(lang, "setHome")}
                    </Text>
                  </Pressable>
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
              )}
            </ScrollView>
            <View style={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 16,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
              backgroundColor: colors.bg,
            }}>
              {embedded ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: saving, busy: saving }}
                  disabled={saving}
                  onPress={save}
                  style={[modalStyles.save, {
                    marginTop: 0,
                    backgroundColor: accent,
                    shadowColor: accent,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.2,
                    shadowRadius: 8,
                    elevation: 3,
                  }]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <Ionicons name="checkmark" size={19} color={colors.onAccent} />
                    <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16 }}>
                      {tr(lang, saving ? "saving" : "save")}
                    </Text>
                  </View>
                </Pressable>
              ) : (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable accessibilityRole="button" disabled={saving} onPress={onClose}
                    style={[modalStyles.action, { flex: 1, justifyContent: "center", alignItems: "center", borderColor: colors.border, backgroundColor: colors.card }]}>
                    <Text style={{ color: colors.text, fontWeight: "700" }}>{tr(lang, "close")}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving, busy: saving }}
                    disabled={saving} onPress={save} style={[modalStyles.save, { flex: 1, marginTop: 0 }]}>
                    <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16 }}>
                      {tr(lang, saving ? "saving" : "save")}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </>
        )}
        {editingSchedule && (
          <SchedulePicker
            name={editingSchedule}
            value={local.schedule[editingSchedule] || ""}
            lang={lang}
            colors={colors}
            accent={accent}
            onClose={() => setEditingSchedule(null)}
            onApply={value => {
              setLocal(previous => ({
                ...previous,
                schedule: { ...previous.schedule, [editingSchedule]: value },
              }));
              setEditingSchedule(null);
            }}
          />
        )}
      </View>
  );

  return embedded ? screenContent : (
    <Modal visible onRequestClose={dismiss} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {screenContent}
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
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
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

function Study({
  lang,
  styles,
  colors,
  accent,
}: {
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
}) {
  const [text, setText] = useState("");
  const [cards, setCards] = useState<{ q: string; a: string }[]>([]);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const toggleCard = (i: number) =>
    setRevealed((prev) => ({ ...prev, [i]: !prev[i] }));

  const revealedCount = Object.values(revealed).filter(Boolean).length;

  return (
    <>
      <Card title={tr(lang, "studyTitle")} styles={styles}>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={tr(lang, "studyPlaceholder")}
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            {
              height: 140,
              textAlignVertical: "top",
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.input,
            },
          ]}
        />
        <Button
          title={busy ? tr(lang, "aiCards") : tr(lang, "flashcards")}
          disabled={busy || !text.trim()}
          onPress={async () => {
            setBusy(true);
            try {
              const r = await ai("study", {
                text: text.slice(0, 12000),
                language: lang,
              });
              setCards(r.cards || []);
              setRevealed({});
            } catch (e: any) {
              Alert.alert("AI", e?.message || tr(lang, "aiError"));
            } finally {
              setBusy(false);
            }
          }}
          styles={styles}
          accent={accent}
        />
      </Card>

      {cards.length > 0 && (
        <Card
          title={`Flashcards • ${revealedCount}/${cards.length}`}
          styles={styles}
        >
          {cards.map((c, i) => {
            const open = !!revealed[i];
            return (
              <Pressable
                key={i}
                onPress={() => toggleCard(i)}
                style={[
                  styles.flashcard,
                  {
                    borderColor: open ? accent : colors.border,
                    backgroundColor: open ? colors.soft : colors.input,
                  },
                ]}
              >
                <View style={styles.flashHead}>
                  <Text style={[styles.flashBadge, { color: accent }]}>
                    #{i + 1}
                  </Text>
                  <Text style={styles.small}>{open ? "▲" : "▼"}</Text>
                </View>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: open ? colors.softText : colors.text },
                  ]}
                >
                  {c.q}
                </Text>
                {open && (
                  <View
                    style={[
                      styles.flashAnswer,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.text, { color: colors.softText }]}>
                      {c.a}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </Card>
      )}
    </>
  );
}

function Stats({
  s,
  pct,
  lang,
  styles,
  colors,
  accent,
}: {
  s: State;
  pct: number;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const totalDone = s.tasks.filter((t) => t.done).length;
  const insights = buildBehaviorInsights(s.tasks, lang);

  const metrics = [
    { label: tr(lang, "xp"), value: `${s.xp}` },
    { label: tr(lang, "level"), value: `${s.level ?? 1}/10` },
    { label: tr(lang, "streak"), value: `${s.streak}` },
    { label: copy.focusedMin, value: `${s.focusMinutes ?? 0}` },
  ];

  return (
    <>
      <Card title={tr(lang, "discipline")} styles={styles}>
        <View style={styles.statHeroRow}>
          <Text style={[styles.big, { color: accent }]}>{pct}%</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.taskTitle}>{tr(lang, "todayShort")}</Text>
            <Text style={styles.small}>
              {tr(lang, "tasks")}: {totalDone}/{s.tasks.length}
            </Text>
          </View>
        </View>
        <View style={[styles.progress, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: accent },
            ]}
          />
        </View>
      </Card>

      <View style={styles.statGrid}>
        {metrics.map((m) => (
          <View
            key={m.label}
            style={[
              styles.statTile,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: accent }]}>{m.value}</Text>
            <Text style={styles.small} numberOfLines={1}>
              {m.label}
            </Text>
          </View>
        ))}
      </View>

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
                  backgroundColor: colors.soft,
                  borderWidth: 1,
                  borderColor: colors.border,
                  marginTop: i === 0 ? 0 : 8,
                },
              ]}
            >
              <Text style={[styles.text, { color: colors.softText }]}>
                🪞 {line}
              </Text>
            </View>
          ))
        )}
      </Card>

      <Card title={tr(lang, "mainDifference")} styles={styles}>
        <Text style={styles.text}>{tr(lang, "mainDifferenceText")}</Text>
      </Card>
    </>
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
  emoji,
  label,
  active,
  onPress,
  styles,
  accent,
}: {
  emoji: string;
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
      <Text style={{ fontSize: 13, marginBottom: 2 }}>{emoji}</Text>
      <Text
        numberOfLines={1}
        style={[styles.navText, active && styles.navTextOn]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function makeStyles(c: AppColors, accent: string) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
    },
    content: {
      padding: 16,
      paddingBottom: 112,
    },
    header: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    headerRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    brand: {
      fontSize: 30,
      fontWeight: "900",
      color: c.text,
      letterSpacing: -0.6,
    },
    muted: {
      color: c.muted,
      fontSize: 13,
    },
    badge: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.soft,
    },
    badgeText: {
      fontWeight: "800",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    gear: {
      width: 42,
      height: 42,
      borderRadius: 21,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      alignItems: "center",
      justifyContent: "center",
    },
    hero: {
      borderRadius: 26,
      padding: 22,
      marginBottom: 14,
      backgroundColor: c.hero,
      borderWidth: 1,
      borderColor: c.glassBorder,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.16,
      shadowRadius: 20,
      elevation: 6,
    },
    heroTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    heroPctPill: {
      backgroundColor: "rgba(255,255,255,0.12)",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroPctText: {
      color: "#ffffff",
      fontWeight: "800",
      fontSize: 13,
      fontVariant: ["tabular-nums"],
    },
    kicker: {
      fontWeight: "800",
      fontSize: 11,
      letterSpacing: 0.9,
      color: accent,
    },
    nextAction: { marginTop: 16, gap: 3 },
    nextTaskTitle: { color: "#ffffff", fontSize: 18, fontWeight: "700" },
    heroActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    heroTitle: {
      color: "#ffffff",
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.4,
      marginTop: 10,
      marginBottom: 6,
    },
    heroDueText: {
      color: c.heroSub,
      fontSize: 12,
      fontWeight: "600",
      marginBottom: 10,
    },
    heroChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    heroChip: {
      backgroundColor: "rgba(255,255,255,0.09)",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    heroChipText: {
      color: "#e7e5e4",
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    heroActionPill: {
      minHeight: 44,
      justifyContent: "center",
      alignSelf: "flex-start",
      marginTop: 14,
      backgroundColor: "rgba(255,255,255,0.14)",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
    },
    heroActionText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
    },
    challengeHeadRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progress: {
      height: 10,
      backgroundColor: c.track,
      borderRadius: 999,
      marginTop: 14,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: accent,
      borderRadius: 999,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: 22,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.04,
      shadowRadius: 12,
      elevation: 2,
    },
    cardTitle: {
      fontWeight: "800",
      fontSize: 15,
      letterSpacing: -0.2,
      marginBottom: 12,
      color: c.text,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.input,
      color: c.text,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 10,
      fontSize: 16,
    },
    presetRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    presetChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1,
    },
    presetChipText: {
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    button: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 14,
      alignItems: "center",
      marginTop: 4,
      backgroundColor: accent,
    },
    secondaryButton: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
    },
    secondaryButtonText: { color: c.text },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.5 },
    buttonText: {
      color: c.onAccent,
      fontWeight: "800",
      fontSize: 15,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    energy: {
      flex: 1,
      height: 44,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    energyScaleLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 6,
    },
    microLabel: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "600",
    },
    small: {
      color: c.muted,
      fontSize: 13,
      marginTop: 6,
    },
    text: {
      fontSize: 15,
      lineHeight: 22,
      color: c.text,
    },
    task: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    checkbox: {
      width: 26,
      height: 26,
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: c.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    taskTitle: {
      fontWeight: "700",
      fontSize: 15,
      color: c.text,
    },
    done: {
      textDecorationLine: "line-through",
      color: c.muted,
    },
    taskMetaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 6,
    },
    metaPill: {
      backgroundColor: c.input,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    metaPillText: {
      color: c.muted,
      fontSize: 12,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
    answer: {
      padding: 14,
      borderRadius: 14,
      marginTop: 10,
      backgroundColor: c.soft,
    },
    big: {
      fontSize: 56,
      fontWeight: "900",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    nav: {
      position: "absolute",
      left: 12,
      right: 12,
      bottom: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      flexDirection: "row",
      padding: 5,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18,
      elevation: 8,
    },
    navItem: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 2,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    navText: {
      fontSize: 10,
      fontWeight: "600",
      color: c.muted,
    },
    navTextOn: {
      fontSize: 10,
      color: c.onAccent,
      fontWeight: "800",
    },
    flashcard: {
      borderWidth: 1,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
    },
    flashHead: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    flashBadge: {
      fontWeight: "900",
      fontSize: 12,
      color: accent,
    },
    flashAnswer: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    statHeroRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    statGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 14,
    },
    statTile: {
      flexGrow: 1,
      flexBasis: "46%",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: 20,
      padding: 16,
    },
    statValue: {
      fontSize: 28,
      fontWeight: "900",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    badgeGrid: {
      gap: 8,
    },
    achievementCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 16,
      borderWidth: 1,
    },
    profileTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    avatarBox: {
      width: 54,
      height: 54,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}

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
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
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
