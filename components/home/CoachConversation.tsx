import { useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { tr, type Lang } from "../../lib/i18n";
import { makeStyles, type AppColors } from "../../lib/theme";
import { Button, Card, TextField } from "./Shared";

type Turn = {
  id: number;
  question: string;
  reply: { status: "pending" | "failed" } | { status: "answered"; text: string };
};

type Props = {
  visible: boolean;
  lang: Lang;
  colors: AppColors;
  prompts: string[];
  ask: (question: string) => Promise<string>;
};

export function CoachConversation({ visible, lang, colors, prompts, ask }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [showPrompts, setShowPrompts] = useState(false);
  const nextId = useRef(0);
  const inFlight = useRef(false);
  const busy = turns.some(turn => turn.reply.status === "pending");

  async function submit(question: string, retryId?: number) {
    const text = question.trim();
    if (!text || inFlight.current) return;
    inFlight.current = true;
    const id = retryId ?? nextId.current++;
    const pending: Turn = { id, question: text, reply: { status: "pending" } };
    setTurns(previous => retryId === undefined
      ? [...previous, pending]
      : previous.map(turn => turn.id === id ? pending : turn));
    setShowPrompts(false);
    Keyboard.dismiss();
    let reply: Turn["reply"];
    try {
      const answer = (await ask(text)).trim();
      reply = answer ? { status: "answered", text: answer } : { status: "failed" };
    } catch {
      reply = { status: "failed" };
    } finally {
      inFlight.current = false;
    }
    setTurns(previous => previous.map(turn => turn.id === id ? { ...turn, reply } : turn));
  }

  if (!visible) return null;
  const styles = makeStyles(colors, colors.accent);
  return (
    <Card title={tr(lang, "coach")} styles={styles}>
      {turns.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showPrompts }}
          onPress={() => setShowPrompts(value => !value)} style={chat.suggestions}>
          <Text style={styles.text}>{tr(lang, "suggestedQuestions")}</Text>
        </Pressable>
      )}
      {(turns.length === 0 || showPrompts) && (
        <View style={chat.intro}>
          {turns.length === 0 && <Text style={styles.text}>{tr(lang, "coachIntro")}</Text>}
          <View style={chat.prompts}>
            {prompts.map(prompt => (
              <Pressable key={prompt} accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
                onPress={() => void submit(prompt)}
                style={[chat.prompt, { borderColor: colors.border }]}>
                <Text style={styles.text}>{prompt}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {turns.map(({ id, question, reply }) => (
        <View key={id} style={chat.turn}>
          <View style={[chat.question, { backgroundColor: colors.soft }]}>
            <Text style={styles.microLabel}>{tr(lang, "chatYou")}</Text>
            <Text selectable style={styles.text}>{question}</Text>
          </View>
          <View accessibilityLiveRegion="polite" style={[chat.reply, { borderLeftColor: colors.accent }]}>
            <Text style={styles.microLabel}>{tr(lang, "coach")}</Text>
            {reply.status === "answered" ? <Text selectable style={styles.text}>{reply.text}</Text>
              : reply.status === "pending" ? (
                <View style={chat.pending}>
                  <ActivityIndicator size="small" color={colors.text} />
                  <Text style={styles.text}>{tr(lang, "chatThinking")}</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.text}>{tr(lang, "chatError")}</Text>
                  <Button title={tr(lang, "retry")} variant="secondary" styles={styles}
                    accent={colors.accent} disabled={busy} onPress={() => void submit(question, id)} />
                </>
              )}
          </View>
        </View>
      ))}
      <TextField styles={styles} value={draft} onChangeText={setDraft} multiline
        accessibilityLabel={tr(lang, "chatMessage")} placeholder={tr(lang, "coachPlaceholder")}
        style={chat.input} />
      <Button title={tr(lang, "ask")} styles={styles} accent={colors.accent}
        disabled={busy || !draft.trim()} onPress={() => {
          if (!draft.trim() || inFlight.current) return;
          void submit(draft);
          setDraft("");
        }} />
    </Card>
  );
}

const chat = StyleSheet.create({
  suggestions: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  intro: { gap: 12, marginBottom: 16 },
  prompts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  prompt: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  turn: { gap: 12, marginBottom: 18 },
  question: { alignSelf: "flex-end", maxWidth: "90%", padding: 12, borderRadius: 14, gap: 4 },
  reply: { alignSelf: "stretch", borderLeftWidth: 3, paddingLeft: 12, gap: 6 },
  pending: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { minHeight: 72, maxHeight: 144, textAlignVertical: "top", marginBottom: 8 },
});
