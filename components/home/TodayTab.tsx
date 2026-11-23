import { TaskQuiz } from "./TaskQuiz";
import { useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { Lang, tr } from "../../lib/i18n";
import { AppColors, makeStyles } from "../../lib/theme";
import { State, Task, Settings, addDays, scheduleKeys, screenCopy } from "../../lib/home";
import { Card, Button } from "./Shared";

type Props = {
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
  lang: Lang;
  copy: Record<string,string>;
  schedule: Settings["schedule"];
  pct: number;
  s: State;
  energy: number;
  completed: number;
  todays: Task[];
  hasUnfinished: boolean;
  loading: boolean;
  runRecovery: (reason: string) => void;
  update: (state: State) => Promise<void>;
  challengeList: string[];
  challengeIndex: number;
  challengeDoneToday: boolean;
  completeChallengeDay: () => void;
  focusDur: 25 | 50;
  focusLeft: number | null;
  setFocusDur: (n: 25 | 50) => void;
  setFocusLeft: (n: number | null) => void;
  setEnergy: (n: number) => void;
  goal: string;
  setGoal: (value: string) => void;
  due: string;
  setDue: (value: string) => void;
  createPlan: () => void;
  toggleTask: (task: Task) => void;
};

export function TodayTab({
  styles,
  colors,
  accent,
  lang,
  copy,
  schedule,
  pct,
  s,
  energy,
  completed,
  todays,
  hasUnfinished,
  loading,
  runRecovery,
  update,
  challengeList,
  challengeIndex,
  challengeDoneToday,
  completeChallengeDay,
  focusDur,
  focusLeft,
  setFocusDur,
  setFocusLeft,
  setEnergy,
  goal,
  setGoal,
  due,
  setDue,
  createPlan,
  toggleTask
}: Props) {
  const [picking, setPicking] = useState(false);
  const labels = screenCopy[lang];
  return (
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
          {scheduleKeys.filter(key => schedule[key]?.trim()).map(key => (
            <View key={key} style={styles.heroChip}><Text style={styles.heroChipText}>{labels[key]} · {schedule[key]}</Text></View>
          ))}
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
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: accent },
            ]}
          />
        </View>

        {hasUnfinished && (
          <Pressable
            onPress={() => setPicking(true)}
            disabled={loading}
            style={styles.heroActionPill}
          >
            <Text style={styles.heroActionText}>
              🛟 {tr(lang, "recover")}
            </Text>
          </Pressable>
        )}
      </View>

      {/* 30-Day IronWill Challenge */}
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
            <Text style={[styles.taskTitle, { marginTop: 8, marginBottom: 10 }]}>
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

      {/* Dopamine-Free Focus Mode */}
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
            <View key={t.id}>
            <Pressable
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
                </View>
              </View>
            </Pressable>
            {!!t.quiz?.length && <TaskQuiz questions={t.quiz} lang={lang} styles={styles} accent={accent} />}
            </View>
          ))
        )}
      </Card>

      <Card title={tr(lang, "recoveryTitle")} styles={styles}>
        <Text style={styles.text}>{tr(lang, "recoveryText")}</Text>
        <Button
          title={tr(lang, "recover")}
          styles={styles}
          accent={accent}
          disabled={loading || !hasUnfinished}
          onPress={() => setPicking(true)}
        />
      </Card>
    <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <View style={{flex:1, justifyContent:"center", backgroundColor:"#0008", padding:20}}>
          <View style={styles.card}>
            <Text style={styles.taskTitle}>{labels.reason}</Text>
            {(["tired","time","difficulty"] as const).map(key => (
              <Button key={key} title={labels[key]} accent={accent} styles={styles}
                onPress={() => { setPicking(false); runRecovery(labels[key]); }} />
            ))}
            <Button title={labels.cancel} accent={accent} styles={styles} onPress={() => setPicking(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}
