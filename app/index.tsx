import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, useEffect, useMemo } from "react";
import { Alert, Pressable, SafeAreaView, ScrollView, Text, useColorScheme, View } from "react-native";
import { tr } from "../lib/i18n";
import { AppColors, hslToHex, getPalette, makeStyles } from "../lib/theme";
import { ai } from "../lib/ai";
import { State, Task, Settings, today, addDays, UI_COPY, CHALLENGE_DAYS, initial, defaultSettings, calcLevel, loadState, saveState, loadSettings, saveSettings } from "../lib/home";
import { Nav } from "../components/home/Shared";
import { SettingsModal, LanguageGate } from "../components/home/SettingsModal";
import { StudyTab } from "../components/home/StudyTab";
import { StatsTab } from "../components/home/StatsTab";
import { TodayTab } from "../components/home/TodayTab";
import { CoachTab } from "../components/home/CoachTab";
import * as Notifications from "expo-notifications";

export default function Home() {
  const systemScheme = useColorScheme();

  const [s, setS] = useState<State>(initial);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);

  const [goal, setGoal] = useState("");
  const [due, setDue] = useState("");
  const [energy, setEnergy] = useState(3);
  const [loading, setLoading] = useState(false);

  const [coach, setCoach] = useState("");
  const [coachInput, setCoachInput] = useState("");

  const [focusDur, setFocusDur] = useState<25 | 50>(25);
  const [focusLeft, setFocusLeft] = useState<number | null>(null);

  const [tab, setTab] = useState<"today" | "coach" | "study" | "stats">("today");
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [st, se] = await Promise.all([loadState(), loadSettings()]);

        setS(st);
        setGoal(st.goal);
        setDue(st.due);
        setEnergy(st.energy ?? 3);
        setSettings(se);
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
      update({ ...s, xp: nextXp, focusMinutes: nextFocus });
      Alert.alert("IronWill", copy.focusComplete);
      return;
    }
    const id = setTimeout(() => setFocusLeft((v) => (v !== null ? v - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [focusLeft]);

  const dark =
    settings.themeMode === "dark" ||
    (settings.themeMode === "system" && systemScheme === "dark");

  const accent = hslToHex(settings.accentHue, 82, 50);

  const colors: AppColors = {
    ...getPalette(dark, accent),
    hero: dark ? "#141110" : "#1c1917",
    track: dark ? "#292524" : "#44403c",
    glassBorder: dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)",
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

  async function runRecovery(reason: string) {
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

  async function createPlan() {
    if (!goal.trim() || !due) {
      return Alert.alert("IronWill", tr(lang, "goalDeadline"));
    }
    setLoading(true);
    try {
      const result = await ai("plan", {
        goal,
        due,
        level: s.level ?? 1,
        difficulty: s.difficulty,
        energy,
        language: lang,
        schedule: settings.schedule,
        history: s.tasks.slice(-10).map((t) => ({ title: t.title, done: t.done })),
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
        goal,
        due,
        energy,
        tasks: [...s.tasks.filter((t) => t.date !== today()), ...tasks],
      });
    } catch (e: any) {
      Alert.alert("AI", e?.message || tr(lang, "planError"));
    } finally {
      setLoading(false);
    }
  }

  async function coachAsk() {
    if (!coachInput.trim()) return;
    setLoading(true);
    try {
      const answer = await ai("coach", {
        goal: s.goal,
        energy,
        progress: pct,
        question: coachInput,
        language: lang,
      });
      setCoach(answer.text);
      setCoachInput("");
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
        <View>
          <Text style={styles.brand}>
            Iron<Text style={{ color: accent }}>Will</Text>
          </Text>
          <Text style={styles.muted}>
            Lvl {s.level ?? 1} {"\u00b7"} {tr(lang, "todayShort")}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.badge, { backgroundColor: colors.soft }]}>
            <Text style={[styles.badgeText, { color: accent }]}>{s.xp} XP</Text>
          </View>
          <Pressable
            accessibilityLabel={tr(lang, "settingsTitle")}
            onPress={() => setSettingsOpen(true)}
            style={[
              styles.gear,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Ionicons name="settings-outline" size={19} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {tab === "today" && (
          <TodayTab
            styles={styles}
            colors={colors}
            accent={accent}
            lang={lang}
            copy={copy}
            schedule={settings.schedule}
            pct={pct}
            s={s}
            energy={energy}
            completed={completed}
            todays={todays}
            hasUnfinished={hasUnfinished}
            loading={loading}
            runRecovery={runRecovery}
            update={update}
            challengeList={challengeList}
            challengeIndex={challengeIndex}
            challengeDoneToday={challengeDoneToday}
            completeChallengeDay={completeChallengeDay}
            focusDur={focusDur}
            focusLeft={focusLeft}
            setFocusDur={setFocusDur}
            setFocusLeft={setFocusLeft}
            setEnergy={setEnergy}
            goal={goal}
            setGoal={setGoal}
            due={due}
            setDue={setDue}
            createPlan={createPlan}
            toggleTask={toggleTask}
          />
        )}

        {tab === "coach" && (
          <CoachTab
            styles={styles}
            colors={colors}
            accent={accent}
            lang={lang}
            coach={coach}
            coachInput={coachInput}
            setCoachInput={setCoachInput}
            loading={loading}
            coachAsk={coachAsk}
          />
        )}

        {tab === "study" && (
          <StudyTab lang={lang} styles={styles} colors={colors} accent={accent} />
        )}

        {tab === "stats" && (
          <StatsTab
            s={s}
            pct={pct}
            lang={lang}
            styles={styles}
            colors={colors}
            accent={accent}
          />
        )}
      </ScrollView>

      <View
        style={[
          styles.nav,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Nav
          icon="calendar-outline"
          label={tr(lang, "today")}
          active={tab === "today"}
          onPress={() => setTab("today")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="chatbubble-outline"
          label={tr(lang, "coach")}
          active={tab === "coach"}
          onPress={() => setTab("coach")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="book-outline"
          label={tr(lang, "study")}
          active={tab === "study"}
          onPress={() => setTab("study")}
          styles={styles}
          accent={accent}
        />
        <Nav
          icon="bar-chart-outline"
          label={tr(lang, "stats")}
          active={tab === "stats"}
          onPress={() => setTab("stats")}
          styles={styles}
          accent={accent}
        />
      </View>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        update={updateSettings}
        lang={lang}
        colors={colors}
        accent={accent}
      />

      <LanguageGate
        settings={settings}
        update={updateSettings}
        lang={lang}
        colors={colors}
        accent={accent}
      />
    </SafeAreaView>
  );
}
