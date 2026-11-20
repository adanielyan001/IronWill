import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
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

export type State = {
  goal: string;
  due: string;
  level?: number;
  levelSummary?: string;
  difficulty: number;
  tasks: Task[];
  xp: number;
  streak: number;
  energy?: number;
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
};

const KEY = "ironwill_state_v2";
const SETTINGS_KEY = "ironwill_settings_v2";
const today = () => new Date().toISOString().slice(0, 10);

const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const initial: State = {
  goal: "",
  due: "",
  difficulty: 3,
  tasks: [],
  xp: 0,
  streak: 0,
  energy: 3,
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

async function loadState(): Promise<State> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? { ...initial, ...JSON.parse(raw) } : initial;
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

  const dark =
    settings.themeMode === "dark" ||
    (settings.themeMode === "system" && systemScheme === "dark");

  const accent = hslToHex(settings.accentHue, 82, 50);

  const colors: AppColors = {
    bg: dark ? "#0c0a09" : "#f6f3ee",
    card: dark ? "#1c1917" : "#ffffff",
    text: dark ? "#fafaf9" : "#292524",
    muted: dark ? "#a8a29e" : "#78716c",
    border: dark ? "#292524" : "#e7e5e4",
    input: dark ? "#171412" : "#fafaf9",
    hero: dark ? "#141110" : "#1c1917",
    soft: mix(accent, dark ? 0.78 : 0.9),
    onAccent: "#ffffff",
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

  const update = async (next: State) => {
    setS(next);
    await saveState(next);
  };

  const updateSettings = async (next: Settings) => {
    setSettings(next);
    await saveSettings(next);
  };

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

  async function createPlan() {
    if (!goal.trim() || !due) {
      return Alert.alert("IronWill", tr(lang, "goalDeadline"));
    }
    setLoading(true);
    try {
      const result = await ai("plan", {
        goal,
        due,
        level: s.level ?? 3,
        difficulty: s.difficulty,
        energy,
        language: lang,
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
    await update({
      ...s,
      tasks,
      xp: Math.max(0, s.xp + (next.done ? 10 : -10)),
    });
  }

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
            AI goal assistant • {tr(lang, "todayShort")}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.badge, { backgroundColor: colors.soft }]}>
            <Text style={[styles.badgeText, { color: accent }]}>{s.xp} XP</Text>
          </View>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            style={[
              styles.gear,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ fontSize: 19 }}>⚙️</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {tab === "today" && (
          <>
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
                    🎯 {s.difficulty}/5
                  </Text>
                </View>
              </View>

              <View style={styles.progress}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${pct}%`, backgroundColor: accent },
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

            <Card title={tr(lang, "goalAssistant")} styles={styles}>
              <Text style={styles.text}>{tr(lang, "goalAssistantText")}</Text>
            </Card>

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

            <Card title={tr(lang, "goalDeadline")} styles={styles}>
              <TextInput
                value={goal}
                onChangeText={setGoal}
                placeholder={tr(lang, "goalPlaceholder")}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input,
                  },
                ]}
              />

              <View style={styles.presetRow}>
                {[
                  { label: "+0d", date: addDays(0) },
                  { label: "+3d", date: addDays(3) },
                  { label: "+7d", date: addDays(7) },
                  { label: "+30d", date: addDays(30) },
                ].map((p) => {
                  const selected = due === p.date;
                  return (
                    <Pressable
                      key={p.label}
                      onPress={() => setDue(p.date)}
                      style={[
                        styles.presetChip,
                        {
                          borderColor: selected ? accent : colors.border,
                          backgroundColor: selected ? colors.soft : colors.input,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: selected ? accent : colors.muted },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={due}
                onChangeText={setDue}
                placeholder={tr(lang, "duePlaceholder")}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input,
                  },
                ]}
              />

              <Button
                title={loading ? tr(lang, "aiThinking") : tr(lang, "createPlan")}
                onPress={createPlan}
                disabled={loading}
                styles={styles}
                accent={accent}
              />
            </Card>

            <Card
              title={`${tr(lang, "tasks")} • ${completed}/${todays.length}`}
              styles={styles}
            >
              {todays.length === 0 ? (
                <Text style={styles.muted}>{tr(lang, "noTasks")}</Text>
              ) : (
                todays.map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => toggleTask(t)}
                    style={[styles.task, t.done && { opacity: 0.65 }]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        t.done && {
                          backgroundColor: accent,
                          borderColor: accent,
                        },
                      ]}
                    >
                      <Text style={{ color: "#fff", fontWeight: "800" }}>
                        {t.done ? "✓" : ""}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.taskTitle, t.done && styles.done]}>
                        {t.title}
                      </Text>
                      <View style={styles.taskMetaRow}>
                        <View style={styles.metaPill}>
                          <Text style={styles.metaPillText}>🕒 {t.time}</Text>
                        </View>
                        <View style={styles.metaPill}>
                          <Text style={styles.metaPillText}>
                            {t.min} {tr(lang, "minutes")}
                          </Text>
                        </View>
                        {t.quiz && t.quiz.length > 0 && (
                          <View
                            style={[
                              styles.metaPill,
                              { backgroundColor: colors.soft },
                            ]}
                          >
                            <Text
                              style={[styles.metaPillText, { color: accent }]}
                            >
                              Quiz ({t.quiz.length})
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </Pressable>
                ))
              )}
            </Card>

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
          </>
        )}

        {tab === "coach" && (
          <Card title="AI Coach" styles={styles}>
            <Text style={styles.text}>{tr(lang, "coachIntro")}</Text>
            {coach ? (
              <View style={[styles.answer, { backgroundColor: colors.soft }]}>
                <Text style={styles.text}>{coach}</Text>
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
                  textAlignVertical: "top",
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.input,
                },
              ]}
            />
            <Button
              title={loading ? "…" : tr(lang, "ask")}
              onPress={coachAsk}
              disabled={loading}
              styles={styles}
              accent={accent}
            />
          </Card>
        )}

        {tab === "study" && (
          <Study lang={lang} styles={styles} colors={colors} accent={accent} />
        )}

        {tab === "stats" && (
          <Stats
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
          icon="📊"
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

function LanguageGate({
  settings,
  update,
  lang,
  colors,
  accent,
}: {
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("ironwill_language_selected").then((v) =>
      setOpen(v !== "1")
    );
  }, []);

  if (!open) return null;

  return (
    <Modal visible transparent animationType="fade">
      <View style={gateStyles.overlay}>
        <View style={[gateStyles.box, { backgroundColor: colors.card }]}>
          <Text style={[gateStyles.title, { color: colors.text }]}>
            {tr(lang, "languageFirst")}
          </Text>
          <Text style={[gateStyles.text, { color: colors.muted }]}>
            {tr(lang, "languageFirstText")}
          </Text>
          {LANGS.map((x) => (
            <Pressable
              key={x.code}
              onPress={async () => {
                const next = { ...settings, language: x.code };
                await update(next);
                await AsyncStorage.setItem("ironwill_language_selected", "1");
                setOpen(false);
              }}
              style={[
                gateStyles.lang,
                {
                  borderColor: colors.border,
                  backgroundColor: x.code === lang ? colors.soft : "transparent",
                },
              ]}
            >
              <Text style={{ fontSize: 18 }}>
                {x.code === "ru" ? "🇷🇺" : x.code === "en" ? "🇬🇧" : "🇦🇲"}
              </Text>
              <Text style={[gateStyles.langText, { color: colors.text }]}>
                {x.native}
              </Text>
              {x.code === lang && (
                <Text style={{ color: accent, fontWeight: "800" }}>✓</Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

function SettingsModal({
  open,
  onClose,
  settings,
  update,
  lang,
  colors,
  accent,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [local, setLocal] = useState(settings);

  useEffect(() => {
    setLocal(settings);
  }, [settings, open]);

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
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Section title={tr(lang, "language")} colors={colors} />
          <View style={modalStyles.wrap}>
            {LANGS.map((x) => (
              <Pressable
                key={x.code}
                onPress={() => setLocal({ ...local, language: x.code })}
                style={[
                  modalStyles.choice,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      x.code === local.language ? colors.soft : colors.card,
                  },
                ]}
              >
                <Text style={{ color: colors.text }}>{x.native}</Text>
              </Pressable>
            ))}
          </View>

          <Section title={tr(lang, "appearance")} colors={colors} />
          <View style={modalStyles.wrap}>
            {(
              [
                ["system", tr(lang, "system")],
                ["light", tr(lang, "light")],
                ["dark", tr(lang, "dark")],
              ] as const
            ).map(([k, label]) => (
              <Pressable
                key={k}
                onPress={() => setLocal({ ...local, themeMode: k })}
                style={[
                  modalStyles.choice,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      local.themeMode === k ? colors.soft : colors.card,
                  },
                ]}
              >
                <Text style={{ color: colors.text }}>{label}</Text>
              </Pressable>
            ))}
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
                  borderColor: colors.border,
                  backgroundColor:
                    local.reminderMode === "notification"
                      ? colors.soft
                      : colors.card,
                },
              ]}
            >
              <Text style={{ color: colors.text }}>
                {tr(lang, "notificationMode")}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocal({ ...local, reminderMode: "voice" })}
              style={[
                modalStyles.choice,
                {
                  borderColor: colors.border,
                  backgroundColor:
                    local.reminderMode === "voice" ? colors.soft : colors.card,
                },
              ]}
            >
              <Text style={{ color: colors.text }}>{tr(lang, "voiceMode")}</Text>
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
                        borderColor: colors.border,
                        backgroundColor:
                          local.returnTime === tm ? colors.soft : colors.card,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>{tm}</Text>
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
                <Text style={styles.taskTitle}>{c.q}</Text>
                {open && (
                  <View
                    style={[
                      styles.flashAnswer,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text style={styles.text}>{c.a}</Text>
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
  const totalDone = s.tasks.filter((t) => t.done).length;
  const metrics = [
    { label: tr(lang, "xp"), value: `${s.xp}` },
    { label: tr(lang, "level"), value: `${s.level ?? 1}/10` },
    { label: tr(lang, "streak"), value: `${s.streak}` },
    { label: tr(lang, "difficulty"), value: `${s.difficulty}/5` },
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
      <Text style={{ fontSize: 14, marginBottom: 2 }}>{icon}</Text>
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
    heroTitle: {
      color: c.onAccent,
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.4,
      marginTop: 10,
      marginBottom: 12,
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
      paddingVertical: 6,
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
      left: 14,
      right: 14,
      bottom: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      flexDirection: "row",
      padding: 6,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18,
      elevation: 8,
    },
    navItem: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    navText: {
      fontSize: 11,
      fontWeight: "600",
      color: c.muted,
    },
    navTextOn: {
      fontSize: 11,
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
  });
}

const gateStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,.55)",
    justifyContent: "center",
    padding: 20,
  },
  box: {
    borderRadius: 24,
    padding: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 8,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 18,
  },
  lang: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 10,
  },
  langText: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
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
