import { useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { tr, type Lang } from "../../lib/i18n";
import { makeStyles, type AppColors } from "../../lib/theme";
import { Button, Card, TextField } from "./Shared";

type Props = {
  goal: string;
  due: string;
  tasks: ReadonlyArray<{ id: string; title: string; done: boolean }>;
  lang: Lang;
  colors: AppColors;
  busy: boolean;
  dateInDays: (days: number) => string;
  generate: (goal: string, due: string) => Promise<boolean>;
};

export function GoalPanel({ goal, due, tasks, lang, colors, busy, dateInDays, generate }: Props) {
  const [editing, setEditing] = useState(!goal.trim());
  const [draft, setDraft] = useState(goal);
  const [deadline, setDeadline] = useState(due || dateInDays(7));
  const submitting = useRef(false);
  const styles = makeStyles(colors, colors.accent);
  const completed = tasks.filter(task => task.done).length;

  async function save() {
    if (busy || submitting.current || !draft.trim() || !deadline.trim()) return;
    submitting.current = true;
    Keyboard.dismiss();
    try {
      if (await generate(draft.trim(), deadline.trim())) setEditing(false);
    } finally {
      submitting.current = false;
    }
  }

  if (editing) {
    return (
      <Card title={tr(lang, goal ? "editGoal" : "createGoal")} styles={styles}>
        <View style={panel.form}>
          <Text style={styles.text}>{tr(lang, "yourGoal")}</Text>
          <TextField styles={styles} value={draft} onChangeText={setDraft} editable={!busy}
            accessibilityLabel={tr(lang, "yourGoal")} placeholder={tr(lang, "goalPlaceholder")} multiline />
          <Text style={styles.text}>{tr(lang, "deadlineLabel")}</Text>
          <TextField styles={styles} value={deadline} onChangeText={setDeadline} editable={!busy}
            accessibilityLabel={tr(lang, "deadlineLabel")} placeholder={tr(lang, "duePlaceholder")} />
          <View style={panel.presets}>
            {[3, 7, 14, 30].map(days => {
              const value = dateInDays(days);
              const selected = deadline === value;
              return (
                <Pressable key={days} accessibilityRole="button" accessibilityState={{ selected, disabled: busy }}
                  disabled={busy} onPress={() => setDeadline(value)}
                  style={[panel.preset, { borderColor: selected ? colors.accent : colors.border,
                    backgroundColor: selected ? colors.soft : colors.card }]}>
                  <Text style={styles.text}>+{days} {tr(lang, "daysShort")}</Text>
                </Pressable>
              );
            })}
          </View>
          {tasks.length > 0 && <Text style={styles.muted}>{tr(lang, "replaceTodayHint")}</Text>}
          <Button styles={styles} accent={colors.accent}
            title={tr(lang, busy ? "makingPlan" : "createPlan")} disabled={busy || !draft.trim() || !deadline.trim()}
            onPress={() => void save()} />
          {!!goal && <Button styles={styles} variant="secondary" accent={colors.accent}
            title={tr(lang, "cancelEdit")} disabled={busy} onPress={() => setEditing(false)} />}
        </View>
      </Card>
    );
  }

  return (
    <>
      <View style={styles.card}>
        <Text selectable style={[panel.goal, { color: colors.text }]}>{goal}</Text>
        {!!due && <Text style={[styles.muted, panel.deadline]}>{tr(lang, "deadlineLabel")} · {due}</Text>}
        <Button styles={styles} variant="secondary" accent={colors.accent} title={tr(lang, "editGoal")}
          onPress={() => {
            setDraft(goal);
            setDeadline(due || dateInDays(7));
            setEditing(true);
          }} />
      </View>
      <Card title={tr(lang, "todayProgress")} styles={styles}>
        {tasks.length ? (
          <>
            <Text style={styles.text}>{completed} / {tasks.length}</Text>
            <View accessibilityRole="progressbar" accessibilityLabel={tr(lang, "todayProgress")}
              accessibilityValue={{ min: 0, max: tasks.length, now: completed }}
              style={[panel.track, { backgroundColor: colors.border }]}>
              <View style={{ width: `${100 * completed / tasks.length}%`, height: "100%", backgroundColor: colors.accent }} />
            </View>
            {tasks.map(task => (
              <View key={task.id} style={[panel.task, { borderTopColor: colors.border }]}>
                <Text accessibilityLabel={tr(lang, task.done ? "taskDone" : "taskOpen")}
                  style={{ color: colors.text }}>{task.done ? "✓" : "○"}</Text>
                <Text style={[styles.text, panel.taskName]}>{task.title}</Text>
              </View>
            ))}
          </>
        ) : <Text style={styles.muted}>{tr(lang, "noPlanToday")}</Text>}
      </Card>
    </>
  );
}

const panel = StyleSheet.create({
  goal: { fontSize: 24, fontWeight: "700", lineHeight: 30 },
  deadline: { marginVertical: 12 },
  form: { gap: 8 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  preset: { borderWidth: 1, minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 14 },
  track: { height: 6, overflow: "hidden", borderRadius: 3, marginVertical: 12 },
  task: { borderTopWidth: StyleSheet.hairlineWidth, flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 10 },
  taskName: { flex: 1 },
});
