import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Lang } from "../../lib/i18n";
import { makeStyles } from "../../lib/theme";
import { Task, screenCopy } from "../../lib/home";
import { Button } from "./Shared";

export function TaskQuiz({questions, lang, styles, accent}: {
  questions: NonNullable<Task["quiz"]>; lang: Lang; styles: ReturnType<typeof makeStyles>; accent: string;
}) {
  const [index, setIndex] = useState(-1);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const labels = screenCopy[lang];
  function move(next: number) {
    setIndex(next);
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
