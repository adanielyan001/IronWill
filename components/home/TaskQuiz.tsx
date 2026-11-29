import { useState } from "react";
import { Text, View } from "react-native";
import type { Lang } from "../../lib/i18n";
import type { makeStyles } from "../../lib/theme";
import { screenCopy, type Task } from "../../lib/home";
import { Button, TextField } from "./Shared";

type Props = {
  questions: NonNullable<Task["quiz"]>;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  accent: string;
  onClose?: () => void;
};

export function TaskQuiz({ questions, lang, styles, accent, onClose }: Props) {
  const [index, setIndex] = useState(onClose ? 0 : -1);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const labels = screenCopy[lang];

  function move(next: number) {
    setIndex(next);
    setAnswer("");
    setRevealed(false);
  }

  if (!questions.length) return null;
  if (index < 0) {
    return <Button title={`Quiz (${questions.length})`} styles={styles} accent={accent} onPress={() => move(0)} />;
  }
  if (index >= questions.length) {
    return (
      <View>
        <Text style={styles.text}>{labels.complete}</Text>
        <Button title={labels.retry} styles={styles} accent={accent} onPress={() => move(0)} />
      </View>
    );
  }

  const lastQuestion = index + 1 === questions.length;
  const nextLabel = lastQuestion ? labels.finish : labels.next;
  return (
    <View style={styles.card}>
      <Text style={styles.microLabel}>{index + 1} / {questions.length}</Text>
      <Text style={styles.taskTitle}>{questions[index].q}</Text>
      <TextField
        styles={styles}
        placeholder={labels.answer}
        accessibilityLabel={labels.answer}
        value={answer}
        editable={!revealed}
        onChangeText={setAnswer}
      />
      {revealed && <Text style={styles.text}>{questions[index].a}</Text>}
      <Button
        title={revealed ? nextLabel : labels.reveal}
        styles={styles}
        accent={accent}
        disabled={!answer.trim()}
        onPress={() => revealed ? move(index + 1) : setRevealed(true)}
      />
      <Button title={labels.cancel} styles={styles} accent={accent} variant="secondary" onPress={onClose ?? (() => move(-1))} />
    </View>
  );
}
