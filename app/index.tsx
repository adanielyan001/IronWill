import React, { useEffect, useMemo, useRef, useState } from "react";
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
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ai } from "../lib/ai";
import { detectLanguage, LANGS, Lang, tr } from "../lib/i18n";
import { hslToHex, mix, Palette, ThemeMode } from "../lib/theme";
import { disableHomeAssistant, enableHomeAssistant } from "../lib/location";

export type Task = {
  id: string;
  title: string;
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
};

type AppColors = Palette & {
  onAccent: string;
  track: string;
  glassBorder: string;
  softText: string;
};

type TabKey = "today" | "coach" | "study" | "profile";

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
  return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
}

async function saveSettings(s: Settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function FadeSlideIn({
  delay = 0,
  children,
}: {
  delay?: number;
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
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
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
  const [loading, setLoading] = useState(false);

  const [coach, setCoach] = useState("");
  const [coachInput, setCoachInput] = useState("");

  const [focusDur, setFocusDur] = useState<25 | 50>(25);
  const [focusLeft, setFocusLeft] = useState<number | null>(null);

  const [tab, setTab] = useState<TabKey>("today");
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const accent = hslToHex(settings.accentHue, 82, 50);

  const colors: AppColors = {
    bg: dark ? "#08090b" : "#f4f6f8",
    card: dark ? "#111318" : "#ffffff",
    text: dark ? "#f8fafc" : "#111827",
    muted: dark ? "#98a2b3" : "#667085",
    border: dark ? "#232832" : "#e4e7ec",
    input: dark ? "#0d1015" : "#f8fafc",
    hero: dark ? "#0d1016" : "#111827",
    soft: dark ? mix(accent, 0.84, "#0b0d12") : mix(accent, 0.90, "#ffffff"),
    softText: dark ? "#f8fafc" : "#172033",
    onAccent: "#ffffff",
    track: dark ? "#2b313c" : "#d0d5dd",
    glassBorder: dark ? "rgba(255,255,255,0.10)" : "rgba(16,24,40,0.07)",
  };

  const styles = makeStyles(colors, accent);

  const todays = useMemo(
    () => s.tasks.filter((t) => t.date === today()),
    [s.tasks]
  );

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
    targetLang: Lang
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

  async function runRecovery() {
    const unfinished = todays.filter((t) => !t.done);
    if (unfinished.length === 0) {
      return Alert.alert("IronWill", tr(lang, "allDone"));
    }
    setLoading(true);
    try {
      const r = await ai("recovery", {
        goal: s.goal,
        tasks: unfinished,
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
            style={[styles.xpBadge, { borderColor: colors.border, backgroundColor: colors.card }]}
          >
            <Text style={[styles.xpBadgeValue, { color: accent }]}>{s.xp}</Text>
            <Text style={styles.xpBadgeLabel}>XP</Text>
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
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

                {hasUnfinished && (
                  <Pressable
                    onPress={runRecovery}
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
                <View style={[styles.commandMetric, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.commandIcon, { backgroundColor: colors.soft }]}>
                    <Text style={{ fontSize: 16 }}>↗</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.commandLabel}>{copy.momentum}</Text>
                    <Text style={[styles.commandValue, { color: accent }]}>{s.streak}d</Text>
                  </View>
                </View>
                <View style={[styles.commandMetric, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.commandIcon, { backgroundColor: colors.soft }]}>
                    <Text style={{ fontSize: 16 }}>✓</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.commandLabel}>{copy.completion}</Text>
                    <Text style={[styles.commandValue, { color: accent }]}>{pct}%</Text>
                  </View>
                </View>
              </View>

              <View style={styles.quickActions}>
                <Pressable
                  onPress={() => setFocusLeft(focusLeft !== null ? null : 25 * 60)}
                  disabled={loading}
                  style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={styles.quickActionIcon}>◉</Text>
                  <Text style={styles.quickActionText}>{copy.quickFocus}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTab("coach")}
                  style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={styles.quickActionIcon}>✦</Text>
                  <Text style={styles.quickActionText}>{copy.quickCoach}</Text>
                </Pressable>
                <Pressable
                  onPress={runRecovery}
                  disabled={loading || !hasUnfinished}
                  style={[
                    styles.quickAction,
                    { backgroundColor: colors.card, borderColor: colors.border, opacity: hasUnfinished ? 1 : 0.45 },
                  ]}
                >
                  <Text style={styles.quickActionIcon}>↺</Text>
                  <Text style={styles.quickActionText}>{copy.quickRecovery}</Text>
                </Pressable>
              </View>

              <Card
                  title={`${copy.todayPlanTitle} • ${completed}/${todays.length}`}
                  styles={styles}
                >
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
                <Text style={[styles.microLabel, { marginTop: 10 }]}>
                  {copy.changeGoalInSettings}
                </Text>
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

            <FadeSlideIn delay={260}>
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
                <Text style={styles.text}>{tr(lang, "recoveryText")}</Text>
                <Button
                  title={tr(lang, "recover")}
                  styles={styles}
                  accent={accent}
                  disabled={loading}
                  onPress={runRecovery}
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
                          backgroundColor: colors.soft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: colors.softText },
                        ]}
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
                      backgroundColor: colors.soft,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.text, { color: colors.softText }]}>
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
                onPress={() => coachAsk()}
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
              lang={lang}
              styles={styles}
              colors={colors}
              accent={accent}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </FadeSlideIn>
        )}
      </ScrollView>

      <View
        style={[
          styles.nav,
          { backgroundColor: colors.card, borderColor: colors.border },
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

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        update={updateSettings}
        currentGoal={s.goal}
        currentDue={s.due}
        onUpdateGoal={(newGoal, newDue) =>
          generatePlanForGoal(newGoal, newDue, settings.language)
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
        onFinish={async (chosenGoal, chosenDue, chosenLang) => {
          const ok = await generatePlanForGoal(
            chosenGoal,
            chosenDue,
            chosenLang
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
  lang,
  styles,
  colors,
  accent,
  onOpenSettings,
}: {
  s: State;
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

      <Stats
        s={s}
        pct={s.tasks.filter((t) => t.date === today()).length
          ? Math.round(
              (s.tasks.filter((t) => t.date === today() && t.done).length /
                s.tasks.filter((t) => t.date === today()).length) *
                100
            )
          : 0}
        lang={lang}
        styles={styles}
        colors={colors}
        accent={accent}
      />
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
      <Pressable
        onPress={handlePress}
        style={[styles.task, task.done && { opacity: 0.65 }]}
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
            <View style={styles.metaPill}>
              <Text style={styles.metaPillText}>🕒 {task.time}</Text>
            </View>
            <View style={styles.metaPill}>
              <Text style={styles.metaPillText}>
                {task.min} {tr(lang, "minutes")}
              </Text>
            </View>
            {task.quiz && task.quiz.length > 0 && (
              <View
                style={[styles.metaPill, { backgroundColor: colors.soft }]}
              >
                <Text style={[styles.metaPillText, { color: accent }]}>
                  Quiz ({task.quiz.length})
                </Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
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
  onFinish: (goal: string, due: string, lang: Lang) => Promise<void>;
  colors: AppColors;
  accent: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [goalText, setGoalText] = useState(initialGoal);
  const [dueText, setDueText] = useState(initialDue || addDays(7));

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.92)).current;
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setGoalText(initialGoal);
    setDueText(initialDue || addDays(7));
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
  }, [visible, initialGoal, initialDue, cardOpacity, cardScale]);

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
                    onPress={() => onFinish(goalText, dueText, lang)}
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
    </Modal>
  );
}

function SettingsModal({
  open,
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
  onClose: () => void;
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  currentGoal: string;
  currentDue: string;
  onUpdateGoal: (goal: string, due: string) => Promise<boolean>;
  generatingPlan: boolean;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [local, setLocal] = useState(settings);
  const [goalDraft, setGoalDraft] = useState(currentGoal);
  const [dueDraft, setDueDraft] = useState(currentDue);

  useEffect(() => {
    setLocal(settings);
    setGoalDraft(currentGoal);
    setDueDraft(currentDue);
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
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }]}>
        <View style={modalStyles.head}>
          <Text style={[modalStyles.title, { color: colors.text }]}>
            {tr(lang, "settingsTitle")}
          </Text>
          <Pressable onPress={onClose}>
            <Text style={{ fontSize: 28, color: colors.muted }}>×</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={modalStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={[modalStyles.settingsHero, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[modalStyles.settingsHeroIcon, { backgroundColor: colors.soft }]}>
              <Text style={{ fontSize: 22 }}>⚙️</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[modalStyles.settingsHeroTitle, { color: colors.text }]}>IronWill Control Center</Text>
              <Text style={[modalStyles.settingsHeroText, { color: colors.muted }]}>
                {tr(lang, "appearance")} • {tr(lang, "language")} • {tr(lang, "reminders")}
              </Text>
            </View>
          </View>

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
                marginBottom: 8,
              },
            ]}
          />
          <View style={[modalStyles.wrap, { marginBottom: 8 }]}>
            {[
              { label: "+3d", date: addDays(3) },
              { label: "+7d", date: addDays(7) },
              { label: "+14d", date: addDays(14) },
              { label: "+30d", date: addDays(30) },
            ].map((p) => (
              <Pressable
                key={p.label}
                onPress={() => setDueDraft(p.date)}
                style={[
                  modalStyles.choice,
                  {
                    borderColor:
                      dueDraft === p.date ? accent : colors.border,
                    backgroundColor:
                      dueDraft === p.date ? colors.soft : colors.card,
                  },
                ]}
              >
                <Text
                  style={{
                    color: dueDraft === p.date ? colors.softText : colors.text,
                  }}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={dueDraft}
            onChangeText={setDueDraft}
            placeholder={tr(lang, "duePlaceholder")}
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
          <Pressable
            disabled={generatingPlan}
            onPress={async () => {
              await update(local);
              const ok = await onUpdateGoal(goalDraft, dueDraft);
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
              📍 {local.homeLat ? tr(lang, "homeSet") : tr(lang, "setHome")}
            </Text>
          </Pressable>
          {local.homeLat && (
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

          <Pressable
            onPress={save}
            style={[modalStyles.save, { backgroundColor: accent }]}
          >
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>
              {tr(lang, "save")}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, colors }: { title: string; colors: AppColors }) {
  return (
    <View style={modalStyles.sectionRow}>
      <View style={[modalStyles.sectionDot, { backgroundColor: colors.text }]} />
      <Text style={[modalStyles.section, { color: colors.text }]}>{title}</Text>
    </View>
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
  const startValue = useRef(value);

  useEffect(() => {
    startValue.current = value;
  }, [value]);

  const setFromX = (x: number) => {
    const next = Math.max(0, Math.min(360, (x / Math.max(1, width.current)) * 360));
    onChange(Math.round(next));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > Math.abs(gesture.dy) + 2,
      onPanResponderGrant: (e) => {
        startValue.current = value;
        setFromX(e.nativeEvent.locationX);
      },
      onPanResponderMove: (_, gesture) => {
        const startPx = (startValue.current / 360) * width.current;
        setFromX(startPx + gesture.dx);
      },
    })
  ).current;

  return (
    <View style={modalStyles.hueWrap}>
      <View
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={modalStyles.hueTrack}
      >
        {Array.from({ length: 24 }).map((_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: `${(i / 24) * 100}%`,
              width: `${100 / 24 + 0.5}%`,
              top: 0,
              bottom: 0,
              backgroundColor: hslToHex(i * 15, 82, 50),
            }}
          />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          modalStyles.hueThumb,
          {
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

export function makeStyles(c: AppColors, accent: string) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
    },
    content: {
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 126,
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
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    brandMark: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    brandMarkText: {
      color: "#ffffff",
      fontWeight: "900",
      fontSize: 15,
    },
    headerSubtitle: {
      color: c.muted,
      fontSize: 12,
      marginTop: 4,
      fontWeight: "600",
    },
    xpBadge: {
      minWidth: 54,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    xpBadgeValue: {
      fontSize: 14,
      fontWeight: "900",
      lineHeight: 16,
      fontVariant: ["tabular-nums"],
    },
    xpBadgeLabel: {
      color: c.muted,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 0.8,
    },
    commandGrid: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
    },
    commandMetric: {
      flex: 1,
      minHeight: 72,
      borderRadius: 18,
      borderWidth: 1,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    commandIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    commandLabel: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    commandValue: {
      fontSize: 20,
      fontWeight: "900",
      marginTop: 2,
      fontVariant: ["tabular-nums"],
    },
    quickActions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
      marginBottom: 4,
    },
    quickAction: {
      flex: 1,
      minHeight: 62,
      borderRadius: 17,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
      paddingVertical: 8,
    },
    quickActionIcon: {
      color: accent,
      fontSize: 17,
      fontWeight: "900",
      marginBottom: 3,
    },
    quickActionText: {
      color: c.text,
      fontSize: 10,
      fontWeight: "800",
      textAlign: "center",
    },
    brand: {
      fontSize: 27,
      fontWeight: "900",
      color: c.text,
      letterSpacing: -0.9,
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
    heroTitle: {
      color: c.onAccent,
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.4,
      marginTop: 10,
      marginBottom: 6,
    },
    heroDueText: {
      color: "#a8a29e",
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 54,
  },
  settingsHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  settingsHeroIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsHeroTitle: {
    fontSize: 16,
    fontWeight: "900",
  },
  settingsHeroText: {
    fontSize: 12,
    marginTop: 3,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  section: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.2,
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
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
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
  hueWrap: {
    height: 42,
    justifyContent: "center",
    marginVertical: 6,
    paddingHorizontal: 4,
  },
  hueTrack: {
    height: 24,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "red",
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
  },
  hueThumb: {
    position: "absolute",
    top: 7,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: "#fff",
    marginLeft: -15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 4,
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
