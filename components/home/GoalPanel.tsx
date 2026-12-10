import { useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { tr, type Lang } from "../../lib/i18n";
import { makeStyles, type AppColors } from "../../lib/theme";
import { Button, Card, TextField } from "./Shared";

type Props = {
  goal: string;
  due: string;
  tasks: ReadonlyArray<{ id: string; title: string; date: string; time: string; min: number; done: boolean; details?: string; resources?: string[] }>;
  lang: Lang;
  colors: AppColors;
  busy: boolean;
  generating: boolean;
  onOpenToday: () => void;
  dateInDays: (days: number) => string;
  generate: (goal: string, due: string) => Promise<string | null>;
};

export function GoalPanel({ goal, due, tasks, lang, colors, busy, generating, dateInDays, generate, onOpenToday }: Props) {
  const [editing, setEditing] = useState(!goal.trim());
  const [draft, setDraft] = useState(goal);
  const [deadline, setDeadline] = useState(due || dateInDays(7));
  const submitting = useRef(false);
  const styles = makeStyles(colors, colors.accent);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const today = dateInDays(0);
  const dates = [...new Set([today, ...tasks.map(task => task.date)])].sort();
  const activeDate = dates.includes(selectedDate) ? selectedDate : today;
  const visibleTasks = tasks.filter(task => task.date === activeDate).sort((a, b) => a.time.localeCompare(b.time));
  const completed = visibleTasks.filter(task => task.done).length;

  async function save() {
    if (busy || submitting.current || !draft.trim() || !deadline.trim()) return;
    submitting.current = true;
    Keyboard.dismiss();
    setError(null);
    try {
      const message = await generate(draft.trim(), deadline.trim());
      if (message) setError(message);
      else {
        setSelectedDate("");
        setEditing(false);
      }
    } catch {
      setError(tr(lang, "planError"));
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
          {!!error && <Text accessibilityRole="alert" style={styles.text}>{error}</Text>}
          <Button styles={styles} accent={colors.accent}
            title={tr(lang, generating ? "makingPlan" : error ? "retry" : "createPlan")} disabled={busy || !draft.trim() || !deadline.trim()}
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
            setError(null);
            setDraft(goal);
            setDeadline(due || dateInDays(7));
            setEditing(true);
          }} />
      </View>
      <Card title={tr(lang, "planTasks")} styles={styles}>
        {dates.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={panel.dates}>
            {dates.map(date => (
              <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: date === activeDate }}
                onPress={() => setSelectedDate(date)} style={[panel.preset, {
                  borderColor: date === activeDate ? colors.accent : colors.border,
                  backgroundColor: date === activeDate ? colors.soft : colors.card,
                }]}>
                <Text style={styles.text}>{date === today ? tr(lang, "today") : date}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {visibleTasks.length ? (
          <>
            <Text style={styles.text}>{completed} / {visibleTasks.length}</Text>
            <View accessibilityRole="progressbar" accessibilityLabel={activeDate}
              accessibilityValue={{ min: 0, max: visibleTasks.length, now: completed }}
              style={[panel.track, { backgroundColor: colors.border }]}>
              <View style={{ width: `${100 * completed / visibleTasks.length}%`, height: "100%", backgroundColor: colors.accent }} />
            </View>
            {visibleTasks.map(task => (
              <View key={task.id} style={[panel.task, { borderTopColor: colors.border }]}>
                <Text accessibilityLabel={tr(lang, task.done ? "taskDone" : "taskOpen")}
                  style={{ color: colors.text }}>{task.done ? "✓" : "○"}</Text>
                <View style={panel.taskName}>
                  <Text style={styles.text}>{task.title}</Text>
                  <Text style={styles.muted}>{task.time} · {task.min} {tr(lang, "minutes")}</Text>
                  {!!task.details && <Text selectable style={styles.text}>{task.details}</Text>}
                  {!!task.resources?.length && <Text selectable style={styles.muted}>{task.resources.join(" · ")}</Text>}
                </View>
              </View>
            ))}
            {activeDate === today && <Button styles={styles} accent={colors.accent}
              title={tr(lang, "openTodayTasks")} onPress={onOpenToday} />}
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
  taskName: { flex: 1, gap: 4 },
  dates: { gap: 8, paddingVertical: 8 },
});
