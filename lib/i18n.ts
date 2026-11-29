import { getLocales } from "expo-localization";

export type Lang = "ru" | "en" | "hy";

export const LANGS: { code: Lang; label: string; native: string }[] = [
  { code: "ru", label: "Русский", native: "Русский" },
  { code: "en", label: "English", native: "English" },
  { code: "hy", label: "Հայերեն", native: "Հայերեն" },
];

const dict = {
  ru: {
    today: "Сегодня", coach: "Coach", study: "Учёба", stats: "Статистика", settings: "Настройки",
    discipline: "Дисциплина", progress: "Прогресс", streak: "Серия", difficulty: "Сложность AI", todayShort: "сегодня",
    energy: "Энергия сегодня", energyHint: "AI адаптирует нагрузку под твоё состояние.", goalDeadline: "Цель и дедлайн",
    goalPlaceholder: "Например: выучить английский", duePlaceholder: "2026-12-20", createPlan: "Создать план на сегодня",
    aiThinking: "AI думает…", tasks: "Задачи", noTasks: "Пока нет задач. Создай план выше.", minutes: "мин",
    recoveryTitle: "AI Recovery", recoveryText: "Если день сорван, IronWill уменьшит шаг и поможет вернуться в ритм без чувства вины.", recover: "Восстановить день",
    allDone: "Сегодня всё уже выполнено.", coachIntro: "Я — твой AI-ассистент. Помогаю не только планировать, но и доводить дела до результата.",
    coachPlaceholder: "Например: я устал и не хочу начинать…", ask: "Спросить", studyTitle: "Учёба с AI",
    studyPlaceholder: "Вставь конспект, лекцию или тему…", flashcards: "Создать flashcards + mini quiz", aiCards: "AI готовит карточки…",
    settingsTitle: "Настройки IronWill", language: "Язык", theme: "Тема", appearance: "Оформление", light: "Светлая", dark: "Тёмная", system: "Система",
    accent: "Цвет акцента", accentHint: "Проведи ползунок и выбери свой цвет.", notifications: "Уведомления", reminders: "Напоминания", smartReminders: "Умные напоминания",
    dailyGoalReminder: "AI-напоминание о цели каждый день", dailyGoalReminderHint: "AI составит короткое напоминание по твоей цели и плану дня. Оно будет приходить ежедневно в выбранное время.",
    gpsTitle: "GPS-ассистент", gpsText: "IronWill может понимать, когда ты уходишь из дома, и напоминать о цели в заданное время.", gpsEnable: "Включить GPS-ассистента",
    homeLocation: "Дом", setHome: "Установить текущую точку как дом", homeSet: "Дом сохранён", radius: "Радиус дома", returnTime: "Вернуться домой до", reminder: "Текст напоминания",
    reminderPlaceholder: "Пора домой. Твоя цель ждёт тебя.", save: "Сохранить", close: "Закрыть", permissionNeeded: "Нужен доступ к геолокации.",
    gpsEnabled: "GPS-ассистент включён", gpsDisabled: "GPS-ассистент выключен", notificationsOn: "Уведомления включены", notificationsOff: "Уведомления выключены",
    goalAssistant: "AI-ассистент цели", goalAssistantText: "Любая цель: спорт, учёба, работа, деньги, проект или привычка. IronWill превращает её в ежедневные действия.",
    mainDifference: "Главное отличие", mainDifferenceText: "IronWill измеряет не только «галочку», а выполнение через фокус-сессии, адаптивную сложность, учебные карточки, GPS-контекст и восстановление после срыва.",
    level: "Уровень", xp: "XP", languageFirst: "Выбери язык", languageFirstText: "Ты сможешь изменить его позже в настройках.", continue: "Продолжить", choose: "Выбрать",
    planError: "Не удалось создать план.", aiError: "Ошибка AI.", callMode: "Способ напоминания", notificationMode: "Уведомление", voiceMode: "AI-звонок (скоро)",
    voiceModeHint: "Автоматические телефонные звонки потребуют отдельного голосового сервиса и согласия пользователя. Сейчас используем уведомления.",
    useLocation: "Использовать мою геолокацию", locationSaved: "Точка дома сохранена.", gpsRequiresBuild: "Фоновый GPS работает в development build, не в Expo Go.",
  },
  en: {
    today: "Today", coach: "Coach", study: "Study", stats: "Stats", settings: "Settings",
    discipline: "Discipline", progress: "Progress", streak: "Streak", difficulty: "AI difficulty", todayShort: "today",
    energy: "Energy today", energyHint: "AI adapts the workload to your current state.", goalDeadline: "Goal & deadline",
    goalPlaceholder: "For example: learn English", duePlaceholder: "2026-12-20", createPlan: "Create today's plan",
    aiThinking: "AI is thinking…", tasks: "Tasks", noTasks: "No tasks yet. Create a plan above.", minutes: "min",
    recoveryTitle: "AI Recovery", recoveryText: "If the day goes off track, IronWill shrinks the next step and helps you restart without guilt.", recover: "Recover the day",
    allDone: "Everything is already completed today.", coachIntro: "I’m your AI assistant. I help you plan, adapt and actually finish the work.",
    coachPlaceholder: "For example: I’m tired and don’t want to start…", ask: "Ask", studyTitle: "AI Study",
    studyPlaceholder: "Paste notes, a lecture or a topic…", flashcards: "Create flashcards + mini quiz", aiCards: "AI is preparing cards…",
    settingsTitle: "IronWill Settings", language: "Language", theme: "Theme", appearance: "Appearance", light: "Light", dark: "Dark", system: "System",
    accent: "Accent color", accentHint: "Drag the slider and choose your color.", notifications: "Notifications", reminders: "Reminders", smartReminders: "Smart reminders",
    dailyGoalReminder: "Daily AI goal reminder", dailyGoalReminderHint: "AI writes a short nudge based on your goal and plan. It repeats every day at the selected time.",
    gpsTitle: "GPS assistant", gpsText: "IronWill can detect when you leave home and remind you about your goal at a chosen time.", gpsEnable: "Enable GPS assistant",
    homeLocation: "Home", setHome: "Set current location as home", homeSet: "Home saved", radius: "Home radius", returnTime: "Be home by", reminder: "Reminder message",
    reminderPlaceholder: "It’s time to head home. Your goal is waiting.", save: "Save", close: "Close", permissionNeeded: "Location permission is required.",
    gpsEnabled: "GPS assistant enabled", gpsDisabled: "GPS assistant disabled", notificationsOn: "Notifications enabled", notificationsOff: "Notifications disabled",
    goalAssistant: "AI goal assistant", goalAssistantText: "Any goal: fitness, study, work, money, a project or a habit. IronWill turns it into daily actions.",
    mainDifference: "The difference", mainDifferenceText: "IronWill measures more than a checkbox: focus sessions, adaptive difficulty, study cards, GPS context and recovery after setbacks.",
    level: "Level", xp: "XP", languageFirst: "Choose your language", languageFirstText: "You can change it later in Settings.", continue: "Continue", choose: "Choose",
    planError: "Could not create a plan.", aiError: "AI error.", callMode: "Reminder mode", notificationMode: "Notification", voiceMode: "AI call (soon)",
    voiceModeHint: "Automatic phone calls require a separate voice service and user consent. For now, IronWill uses notifications.",
    useLocation: "Use my current location", locationSaved: "Home location saved.", gpsRequiresBuild: "Background GPS works in a development build, not Expo Go.",
  },
  hy: {
    today: "Այսօր", coach: "Coach", study: "Ուսուցում", stats: "Վիճակագրություն", settings: "Կարգավորումներ",
    discipline: "Կարգապահություն", progress: "Առաջընթաց", streak: "Շարք", difficulty: "AI բարդություն", todayShort: "այսօր",
    energy: "Էներգիա այսօր", energyHint: "AI-ն հարմարեցնում է ծանրաբեռնվածությունը քո վիճակին։", goalDeadline: "Նպատակ և վերջնաժամկետ",
    goalPlaceholder: "Օրինակ՝ սովորել անգլերեն", duePlaceholder: "2026-12-20", createPlan: "Ստեղծել այսօրվա պլանը",
    aiThinking: "AI-ն մտածում է…", tasks: "Առաջադրանքներ", noTasks: "Դեռ առաջադրանքներ չկան։ Ստեղծիր պլան։", minutes: "ր",
    recoveryTitle: "AI Recovery", recoveryText: "Եթե օրը ձախողվեց, IronWill-ը փոքրացնում է հաջորդ քայլը և օգնում վերադառնալ ռիթմին՝ առանց մեղավորության։", recover: "Վերականգնել օրը",
    allDone: "Այսօրվա ամեն ինչ արդեն կատարված է։", coachIntro: "Ես քո AI օգնականն եմ։ Օգնում եմ պլանավորել, հարմարվել և իրականում ավարտել գործը։",
    coachPlaceholder: "Օրինակ՝ հոգնել եմ և չեմ ուզում սկսել…", ask: "Հարցնել", studyTitle: "Ուսուցում AI-ի հետ",
    studyPlaceholder: "Տեղադրիր կոնսպեկտ, դասախոսություն կամ թեմա…", flashcards: "Ստեղծել flashcards + mini quiz", aiCards: "AI-ն պատրաստում է քարտերը…",
    settingsTitle: "IronWill-ի կարգավորումներ", language: "Լեզու", theme: "Թեմա", appearance: "Տեսք", light: "Բաց", dark: "Մուգ", system: "Համակարգ",
    accent: "Շեշտադրման գույն", accentHint: "Տեղափոխիր սլայդերը և ընտրիր գույնը։", notifications: "Ծանուցումներ", reminders: "Հիշեցումներ", smartReminders: "Խելացի հիշեցումներ",
    dailyGoalReminder: "Ամենօրյա AI հիշեցում նպատակի մասին", dailyGoalReminderHint: "AI-ն կստեղծի կարճ հիշեցում՝ քո նպատակի և օրվա պլանի հիման վրա։ Այն կկրկնվի ամեն օր ընտրված ժամին։",
    gpsTitle: "GPS օգնական", gpsText: "IronWill-ը կարող է հասկանալ, երբ հեռանում ես տնից և ընտրված ժամին հիշեցնել քո նպատակների մասին։", gpsEnable: "Միացնել GPS օգնականը",
    homeLocation: "Տուն", setHome: "Պահպանել ընթացիկ վայրը որպես տուն", homeSet: "Տունը պահպանված է", radius: "Տան շառավիղ", returnTime: "Տուն վերադառնալ մինչև", reminder: "Հիշեցման տեքստ",
    reminderPlaceholder: "Ժամանակն է տուն գնալու։ Քո նպատակը սպասում է։", save: "Պահպանել", close: "Փակել", permissionNeeded: "Պահանջվում է տեղադրության հասանելիություն։",
    gpsEnabled: "GPS օգնականը միացված է", gpsDisabled: "GPS օգնականը անջատված է", notificationsOn: "Ծանուցումները միացված են", notificationsOff: "Ծանուցումները անջատված են",
    goalAssistant: "AI նպատակների օգնական", goalAssistantText: "Ցանկացած նպատակ՝ սպորտ, ուսում, աշխատանք, գումար, նախագիծ կամ սովորություն։ IronWill-ը այն դարձնում է ամենօրյա քայլերի շարք։",
    mainDifference: "Հիմնական տարբերությունը", mainDifferenceText: "IronWill-ը չափում է ոչ միայն «կատարվածը», այլ նաև ֆոկուս-սեսիաները, հարմարվող բարդությունը, ուսումնական քարտերը, GPS կոնտեքստը և վերականգնումը ձախողումից հետո։",
    level: "Մակարդակ", xp: "XP", languageFirst: "Ընտրիր լեզուն", languageFirstText: "Հետագայում կարող ես փոխել այն կարգավորումներում։", continue: "Շարունակել", choose: "Ընտրել",
    planError: "Չհաջողվեց ստեղծել պլանը։", aiError: "AI սխալ։", callMode: "Հիշեցման եղանակ", notificationMode: "Ծանուցում", voiceMode: "AI զանգ (շուտով)",
    voiceModeHint: "Ավտոմատ զանգերի համար պետք է առանձին ձայնային ծառայություն և օգտատիրոջ համաձայնություն։ Առայժմ IronWill-ը օգտագործում է ծանուցումներ։",
    useLocation: "Օգտագործել իմ ընթացիկ տեղադրությունը", locationSaved: "Տան վայրը պահպանվեց։", gpsRequiresBuild: "Ֆոնային GPS-ը աշխատում է development build-ում, ոչ թե Expo Go-ում։",
  },
} as const;

export type T = keyof typeof dict.ru;
export const detectLanguage = (): Lang => {
  const code = getLocales()[0]?.languageCode?.toLowerCase();
  return code === "hy" ? "hy" : code === "en" ? "en" : "ru";
};
export const tr = (lang: Lang, key: T): string => dict[lang][key] || dict.ru[key];
