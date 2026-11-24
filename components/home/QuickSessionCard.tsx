import { useEffect, useMemo, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import type { Task } from "../../lib/home";
import type { Lang } from "../../lib/i18n";
import type { makeStyles } from "../../lib/theme";
import { secondsLeft, suggestSteps, type QuickMinutes, type QuickSession } from "../../lib/quickSession";
import { Button, Card } from "./Shared";

const copy = {
  en: { title: "I have a few minutes", unit: "min", step: "Do the first unfinished part, then note where to resume.", outline: "List the next two steps and begin the smaller one.", quiz: "Answer from memory, then check your answer in the task quiz.", start: "Start", another: "Pick another", finish: "I finished this step", cancel: "Cancel session", expired: "Time’s up. Did you finish this step?", progress: "Short steps completed" },
  ru: { title: "Есть несколько минут", unit: "мин", step: "Сделай первую незавершённую часть и отметь, где продолжить.", outline: "Запиши два следующих шага и начни с меньшего.", quiz: "Ответь по памяти, затем сверь ответ в тесте задания.", start: "Начать", another: "Другой вариант", finish: "Шаг выполнен", cancel: "Отменить сессию", expired: "Время вышло. Шаг выполнен?", progress: "Коротких шагов выполнено" },
  hy: { title: "Մի քանի րոպե ունեմ", unit: "րոպե", step: "Կատարիր առաջին անավարտ մասը և նշիր՝ որտեղից շարունակել։", outline: "Գրիր հաջորդ երկու քայլերը և սկսիր ավելի փոքրից։", quiz: "Պատասխանիր հիշողությամբ, ապա ստուգիր պատասխանդ առաջադրանքի թեստում։", start: "Սկսել", another: "Ընտրել այլ քայլ", finish: "Ավարտեցի քայլը", cancel: "Չեղարկել", expired: "Ժամանակն ավարտվեց։ Կատարեցի՞ր քայլը։", progress: "Կատարված կարճ քայլեր" },
};

export function quickProgress(lang: Lang, steps: number) {
  return `${copy[lang].progress} · ${steps}`;
}

type Props = {
  tasks: Task[];
  activeTask?: Task;
  session?: QuickSession;
  lang: Lang;
  accent: string;
  styles: ReturnType<typeof makeStyles>;
  busy: boolean;
  onStart: (session: QuickSession) => void;
  onEnd: (completed: boolean) => void;
};

export function QuickSessionCard({ tasks, activeTask, session, lang, styles, accent, busy, onStart, onEnd }: Props) {
  const labels = copy[lang];
  const [minutes, setMinutes] = useState<QuickMinutes>(5);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!session) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener("change", tick);
    return () => { clearInterval(timer); subscription.remove(); };
  }, [session]);

  const options = useMemo(() => suggestSteps(tasks, minutes), [tasks, minutes]);
  const choice = session ?? (options.length ? options[index % options.length] : undefined);
  const task = session ? activeTask : tasks.find(item => item.id === choice?.taskId);
  if (!task || !choice) return null;
  const left = session ? secondsLeft(session, now) : 0;
  const question = choice.action === "quiz" && task.quiz?.[0]?.q;
  return (
    <Card title={labels.title} styles={styles}>
      {!session && <View style={styles.presetRow}>
        {([5, 10, 15] as const).map(value => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === minutes }}
            style={[styles.presetChip, value === minutes && { borderColor: accent }]}
            onPress={() => { setMinutes(value); setIndex(0); }}>
            <Text style={styles.presetChipText}>{value} {labels.unit}</Text>
          </Pressable>
        ))}
      </View>}
      <Text style={styles.taskTitle}>{task.title}</Text>
      {question && <Text style={styles.text}>{question}</Text>}
      <Text style={styles.text}>{labels[choice.action]}</Text>
      {session && <Text style={left ? styles.big : styles.text}>
        {left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : labels.expired}
      </Text>}
      <Button title={session ? labels.finish : labels.start} styles={styles} accent={accent} disabled={busy}
        onPress={() => {
          if (session) return onEnd(true);
          const start = Date.now();
          setNow(start);
          onStart({ ...choice, minutes, endsAt: start + minutes * 60000 });
        }} />
      <Pressable accessibilityRole="button" disabled={busy} style={styles.presetChip}
        onPress={() => session ? onEnd(false) : setIndex(index + 1)}>
        <Text style={styles.presetChipText}>{session ? labels.cancel : labels.another}</Text>
      </Pressable>
    </Card>
  );
}
