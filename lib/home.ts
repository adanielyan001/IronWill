import type { FocusSession } from "./focus";
import type { QuickSession } from "./quickSession";
import { restoreState } from "./history";
import { localDay } from "./planner";
import { detectLanguage, Lang } from "./i18n";
import { ThemeMode } from "./theme";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Task = {
  id: string;
  title: string;
  time: string;
  min: number;
  done: boolean;
  date: string;
  quiz?: { q: string; a: string }[];
  archived?: boolean;
  quizIndex?: number;
  quickSteps?: number;
};

export type ChallengeState = {
  joined: boolean;
  day: number;
  lastCompletedDate?: string;
};

export type State = {
  storageRevision?: number;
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
  focusSession?: FocusSession;
  lastPlanDay?: string;
  savedExchanges?: Exchange[];
  quickSession?: QuickSession;
  challenge: ChallengeState;
};

export type Exchange = { id: string; question: string; answer: string };

export type Settings = {
  coachStyle?: "direct" | "supportive";
  schedule: Partial<Record<typeof scheduleKeys[number], string>>;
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

const KEY = "ironwill_state_v2";
const SETTINGS_KEY = "ironwill_settings_v2";
export const today = localDay;

export const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localDay(d);
};

export const CHALLENGE_DAYS: Record<Lang, string[]> = {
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

export const UI_COPY: Record<Lang, Record<string, string>> = {
  hy: {
    challengeTitle: "30-օրյա IronWill մարտահրավեր",
    challengeJoin: "Միանալ 30-օրյա մարտահրավերին",
    challengeDesc: "Ամեն օր 1 հստակ քայլ՝ երկաթյա կարգապահություն կառուցելու համար։",
    dayLabel: "Օր",
    completeChallenge: "Կատարել օրվա մարտահրավերը (+25 XP)",
    challengeDoneToday: "Այսօրվա մարտահրավերը կատարված է ✓",
    mirrorTitle: "AI Behavioral Mirror • Վարքագծի հայելի",
    mirrorNoData: "Կատարիր մի քանի առաջադրանք, որպեսզի AI-ն վերլուծի քո վարքագիծը։",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Ընտրիր 25 կամ 50 րոպե և աշխատիր առանց շեղումների։",
    focusStart: "Սկսել",
    focusStop: "Դադարեցնել",
    focusComplete: "Ֆոկուս սեսիան ավարտվեց (+20 XP)",
    achievements: "Ձեռքբերումներ",
    focusedMin: "Ֆոկուս րոպե",
  },
  ru: {
    challengeTitle: "30-дневный IronWill челлендж",
    challengeJoin: "Присоединиться к 30-дневному челленджу",
    challengeDesc: "Каждый день 1 главное действие для железной дисциплины.",
    dayLabel: "День",
    completeChallenge: "Выполнить челлендж дня (+25 XP)",
    challengeDoneToday: "Челлендж на сегодня выполнен ✓",
    mirrorTitle: "AI Behavioral Mirror • Зеркало поведения",
    mirrorNoData: "Выполните несколько задач, чтобы AI проанализировал ваш ритм.",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Выберите 25 или 50 минут и работайте без отвлечений.",
    focusStart: "Старт",
    focusStop: "Стоп",
    focusComplete: "Фокус-сессия завершена (+20 XP)",
    achievements: "Достижения",
    focusedMin: "Минут фокуса",
  },
  en: {
    challengeTitle: "30-Day IronWill Challenge",
    challengeJoin: "Join 30-Day Challenge",
    challengeDesc: "One core daily mission to build unbreakable discipline.",
    dayLabel: "Day",
    completeChallenge: "Complete Today's Challenge (+25 XP)",
    challengeDoneToday: "Today's Challenge Completed ✓",
    mirrorTitle: "AI Behavioral Mirror",
    mirrorNoData: "Complete a few tasks so AI can analyze your behavior patterns.",
    focusTitle: "Dopamine-Free Focus Mode",
    focusDesc: "Set 25 or 50 minutes and work distraction-free.",
    focusStart: "Start",
    focusStop: "Stop",
    focusComplete: "Focus session completed (+20 XP)",
    achievements: "Achievements",
    focusedMin: "Focus min",
  },
};

export const initial: State = {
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

export const defaultSettings: Settings = {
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

export function calcLevel(xp: number) {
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

export function buildBehaviorInsights(tasks: Task[], lang: Lang): string[] {
  if (tasks.length < 2) return [];

  const doneTasks = tasks.filter((t) => t.done);
  const eveningDone = doneTasks.filter((t) => Number(t.time.split(":")[0]) >= 17).length;
  const morningDone = doneTasks.filter((t) => Number(t.time.split(":")[0]) < 17).length;

  const longTasks = tasks.filter((t) => t.min >= 45);
  const longSkipped = longTasks.filter((t) => !t.done).length;

  const last7 = tasks.filter((t) => t.date >= addDays(-7));
  const prev7 = tasks.filter((t) => t.date >= addDays(-14) && t.date < addDays(-7));
  const lastRate = last7.length ? last7.filter((t) => t.done).length / last7.length : 0;
  const prevRate = prev7.length ? prev7.filter((t) => t.done).length / prev7.length : 0;
  const delta = Math.round((lastRate - prevRate) * 100);

  const insights: string[] = [];

  if (lang === "hy") {
    if (eveningDone > morningDone) {
      insights.push("Դու ավելի արդյունավետ ես երեկոյան ժամերին, քան առավոտյան։");
    } else if (morningDone > eveningDone) {
      insights.push("Քո ամենաբարձր արդյունավետությունը ցերեկային/առավոտյան ժամերին է։");
    }
    if (longTasks.length > 0 && longSkipped / longTasks.length >= 0.4) {
      insights.push("Դու ավելի հաճախ բաց ես թողնում 45+ րոպեանոց առաջադրանքները․ բաժանիր դրանք 25 րոպեանոց մասերի։");
    }
    if (prev7.length > 0 && delta !== 0) {
      insights.push(
        delta > 0
          ? `Այս շաբաթ քո կատարողականը բարելավվել է ${delta}%-ով։`
          : `Այս շաբաթ կատարողականը նվազել է ${Math.abs(delta)}%-ով․ փորձիր փոքր քայլերով սկսել։`
      );
    } else {
      const overall = Math.round((doneTasks.length / tasks.length) * 100);
      insights.push(`Ընդհանուր առաջադրանքների կատարման ցուցանիշը կազմում է ${overall}%։`);
    }
  } else if (lang === "ru") {
    if (eveningDone > morningDone) {
      insights.push("Вы эффективнее вечером, чем в утренние часы.");
    } else if (morningDone > eveningDone) {
      insights.push("Пик вашей продуктивности приходится на первую половину дня.");
    }
    if (longTasks.length > 0 && longSkipped / longTasks.length >= 0.4) {
      insights.push("Задачи длиннее 45 минут чаще остаются невыполненными — дробите их по 25 минут.");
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
      insights.push("Tasks over 45 min are skipped more often — split them into 25-min blocks.");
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

export async function loadState(): Promise<State> {
  const state = await restoreState(async () => {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? { ...initial, ...JSON.parse(raw) } : initial;
    return { ...parsed, challenge: { ...initial.challenge, ...parsed.challenge } };
  });
  return normalizeStreak(state);
}

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
}

export async function saveSettings(s: Settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}


export const scheduleKeys = ["school", "work", "training", "sleep"] as const;
export const screenCopy = {
  "en": {
    "schedule": "My conditions and schedule",
    "school": "School",
    "work": "Work",
    "training": "Training",
    "sleep": "Sleep",
    "reason": "What got in the way?",
    "tired": "Low energy",
    "time": "Too little time",
    "difficulty": "Too difficult",
    "cancel": "Cancel",
    "reveal": "Show answer",
    "next": "Next",
    "finish": "Finish",
    "answer": "Your answer",
    "complete": "Quiz complete",
    "retry": "Try again"
  },
  "ru": {
    "schedule": "Мои условия и расписание",
    "school": "Учёба",
    "work": "Работа",
    "training": "Тренировки",
    "sleep": "Сон",
    "reason": "Что помешало?",
    "tired": "Мало сил",
    "time": "Не хватило времени",
    "difficulty": "Слишком сложно",
    "cancel": "Отмена",
    "reveal": "Показать ответ",
    "next": "Далее",
    "finish": "Завершить",
    "answer": "Ваш ответ",
    "complete": "Квиз пройден",
    "retry": "Пройти снова"
  },
  "hy": {
    "schedule": "Իմ պայմաններն ու գրաֆիկը",
    "school": "Ուսում",
    "work": "Աշխատանք",
    "training": "Մարզումներ",
    "sleep": "Քուն",
    "reason": "Ի՞նչը խանգարեց",
    "tired": "Քիչ էներգիա",
    "time": "Ժամանակի պակաս",
    "difficulty": "Չափազանց դժվար էր",
    "cancel": "Չեղարկել",
    "reveal": "Ցույց տալ պատասխանը",
    "next": "Հաջորդը",
    "finish": "Ավարտել",
    "answer": "Ձեր պատասխանը",
    "complete": "Թեստն ավարտված է",
    "retry": "Նորից փորձել"
  }
} as const;
