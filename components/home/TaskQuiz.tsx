import { useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Lang } from "../../lib/i18n";
import { makeStyles } from "../../lib/theme";
import { Task, screenCopy } from "../../lib/home";
import { Button } from "./Shared";

export function TaskQuiz({questions, lang, styles, accent, initialIndex = -1, onMove}: {
  initialIndex?: number; onMove?: (index: number) => Promise<boolean>;
  questions: NonNullable<Task["quiz"]>; lang: Lang; styles: ReturnType<typeof makeStyles>; accent: string;
}) {
  const [index, setIndex] = useState(Math.max(-1, Math.min(questions.length, initialIndex)));
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const labels = screenCopy[lang];
  const moving = useRef(false);
  async function move(next: number) {
    if (moving.current) return;
    moving.current = true;
    try {
      if (onMove && !await onMove(next)) return;
      setIndex(next);
    } finally { moving.current = false; }
    setAnswer("");
    setRevealed(false);
  }
  if (index < 0) return <Button title={`Quiz (${questions.length})`} styles={styles} accent={accent} onPress={() => move(0)} />;
  if (index >= questions.length) return <View><Text style={styles.text}>{labels.complete}</Text>
    <Button title={labels.retry} styles={styles} accent={accent} onPress={() => move(0)} /></View>;
  return <View style={styles.card}>
    <Text style={styles.microLabel}>{index + 1} / {questions.length}</Text>
    <Text style={styles.taskTitle}>{questions[index].q}</Text>
    <TextInput style={[styles.input, styles.text]} placeholder={labels.answer} accessibilityLabel={labels.answer}
      value={answer} editable={!revealed} onChangeText={setAnswer} />
    {revealed && <Text style={styles.text}>{questions[index].a}</Text>}
    <Button title={revealed ? (index + 1 === questions.length ? labels.finish : labels.next) : labels.reveal}
      styles={styles} accent={accent} disabled={!answer.trim()} onPress={() => revealed ? move(index + 1) : setRevealed(true)} />
    <Button title={labels.cancel} styles={styles} accent={accent} onPress={() => move(-1)} />
  </View>;
}
