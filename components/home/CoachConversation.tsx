import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { transcribeAudio } from "../../lib/ai";
import { tr, type Lang } from "../../lib/i18n";
import { makeStyles, type AppColors } from "../../lib/theme";
import { Button } from "./Shared";

type Message = { role: "user" | "assistant"; content: string };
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
  goal: string;
  progress: number;
  energy: number;
  completedTasks: number;
  totalTasks: number;
  ask: (question: string, history: Message[]) => Promise<string>;
};

const HISTORY_KEY = "ironwill_ai_conversation_v1";

function restoreTurns(raw: string): Turn[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];

  return parsed.filter((item): item is Turn => {
    if (typeof item !== "object" || item === null) return false;
    const turn = item as Record<string, unknown>;
    if (typeof turn.id !== "number" || typeof turn.question !== "string") return false;
    if (typeof turn.reply !== "object" || turn.reply === null) return false;
    const reply = turn.reply as Record<string, unknown>;
    return reply.status === "answered" && typeof reply.text === "string";
  });
}

export function CoachConversation({
  visible,
  lang,
  colors,
  prompts,
  goal,
  progress,
  energy,
  completedTasks,
  totalTasks,
  ask,
}: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [showPrompts, setShowPrompts] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const nextId = useRef(0);
  const inFlight = useRef(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const messagesRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const visibleRef = useRef(visible);
  const busy = transcribing || turns.some(turn => turn.reply.status === "pending");
  const styles = makeStyles(colors, colors.accent);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(HISTORY_KEY)
      .then(raw => {
        if (!active || !raw) return;
        const restored = restoreTurns(raw);
        nextId.current = restored.reduce((max, turn) => Math.max(max, turn.id + 1), 0);
        setTurns(restored);
      })
      .catch(error => console.warn("Could not load AI conversation:", error))
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
      Speech.stop();
      const currentRecording = recordingRef.current;
      recordingRef.current = null;
      if (currentRecording) {
        void currentRecording.stopAndUnloadAsync()
          .catch(error => console.warn("Could not stop AI voice recording:", error))
          .finally(() => resetAudioMode());
      }
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const savedTurns = turns.filter(turn => turn.reply.status === "answered");
    AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(savedTurns)).catch(error =>
      console.warn("Could not save AI conversation:", error)
    );
  }, [hydrated, turns]);

  useEffect(() => {
    visibleRef.current = visible;
    if (!visible) {
      Speech.stop();
      setSpeakingId(null);
      const currentRecording = recordingRef.current;
      recordingRef.current = null;
      setRecording(false);
      if (currentRecording) {
        void currentRecording.stopAndUnloadAsync()
          .catch(error => console.warn("Could not stop hidden AI voice recording:", error))
          .finally(() => resetAudioMode());
      }
    }
  }, [visible]);

  function resetAudioMode() {
    return Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    }).catch(error => console.warn("Could not reset audio mode:", error));
  }

  function conversationHistory(excludeId?: number): Message[] {
    return turns
      .filter(turn => turn.id !== excludeId)
      .flatMap(turn => {
        if (turn.reply.status !== "answered") return [];
        return [
          { role: "user" as const, content: turn.question },
          { role: "assistant" as const, content: turn.reply.text },
        ];
      })
      .slice(-12);
  }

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
    setVoiceError("");
    Keyboard.dismiss();

    let reply: Turn["reply"];
    try {
      const answer = (await ask(text, conversationHistory(retryId))).trim();
      reply = answer ? { status: "answered", text: answer } : { status: "failed" };
    } catch {
      reply = { status: "failed" };
    } finally {
      inFlight.current = false;
    }
    setTurns(previous => previous.map(turn => turn.id === id ? { ...turn, reply } : turn));
  }

  function sendDraft() {
    const question = draft.trim();
    if (!question || inFlight.current) return;
    setDraft("");
    void submit(question);
  }

  function clearConversation() {
    Alert.alert(tr(lang, "assistantNewChat"), tr(lang, "assistantClearConfirm"), [
      { text: tr(lang, "cancelEdit"), style: "cancel" },
      {
        text: tr(lang, "assistantClear"),
        style: "destructive",
        onPress: () => {
          Speech.stop();
          setSpeakingId(null);
          setTurns([]);
          setShowPrompts(false);
        },
      },
    ]);
  }

  async function startRecording() {
    if (busy || inFlight.current || recordingRef.current) return;
    inFlight.current = true;
    setVoiceError("");
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setVoiceError(tr(lang, "assistantMicPermission"));
        return;
      }
      if (!visibleRef.current) return;
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: nextRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      if (!visibleRef.current) {
        await nextRecording.stopAndUnloadAsync();
        await resetAudioMode();
        return;
      }
      recordingRef.current = nextRecording;
      setRecording(true);
    } catch (error) {
      console.warn("Could not start AI voice recording:", error);
      setVoiceError(tr(lang, "assistantVoiceError"));
    } finally {
      inFlight.current = false;
    }
  }

  async function stopRecording() {
    const currentRecording = recordingRef.current;
    if (!currentRecording || inFlight.current) return;
    inFlight.current = true;
    recordingRef.current = null;
    setRecording(false);
    setTranscribing(true);
    setVoiceError("");
    try {
      await currentRecording.stopAndUnloadAsync();
      const uri = currentRecording.getURI();
      if (!uri) throw new Error("Recording did not produce an audio file.");
      const language = lang === "ru" ? "ru" : lang === "hy" ? "hy" : "en";
      const transcript = await transcribeAudio(uri, language);
      setDraft(previous => previous.trim() ? `${previous.trim()} ${transcript}` : transcript);
    } catch (error) {
      console.warn("Could not transcribe AI voice recording:", error);
      setVoiceError(tr(lang, "assistantVoiceError"));
    } finally {
      await resetAudioMode();
      setTranscribing(false);
      inFlight.current = false;
    }
  }

  function speak(id: number, text: string) {
    if (speakingId === id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    setSpeakingId(id);
    Speech.speak(text, {
      language: lang === "ru" ? "ru-RU" : lang === "hy" ? "hy-AM" : "en-US",
      rate: 0.95,
      onDone: () => setSpeakingId(null),
      onStopped: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  }

  if (!visible) return null;

  return (
    <View style={chat.page}>
      <View style={[chat.hero, { backgroundColor: colors.hero, borderColor: colors.glassBorder }]}>
        <View style={chat.heroTop}>
          <View style={chat.brandMark}>
            <Ionicons name="sparkles" size={19} color={colors.onAccent} />
          </View>
          <View style={[chat.statusPill, { backgroundColor: "rgba(255,255,255,0.12)" }]}>
            <View style={[chat.statusDot, { backgroundColor: "#32d583" }]} />
            <Text style={chat.statusText}>{tr(lang, "assistantStatus")}</Text>
          </View>
          {turns.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr(lang, "assistantNewChat")}
              hitSlop={8}
              onPress={clearConversation}
              style={chat.newChat}
            >
              <Ionicons name="add" size={18} color="#ffffff" />
              <Text style={chat.newChatText}>{tr(lang, "assistantNewChat")}</Text>
            </Pressable>
          )}
        </View>
        <Text accessibilityRole="header" style={chat.heroTitle}>{tr(lang, "assistantTitle")}</Text>
        <Text style={chat.heroSubtitle}>{tr(lang, "assistantSubtitle")}</Text>
      </View>

      <View style={[chat.context, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.microLabel, chat.contextHeading]}>{tr(lang, "assistantContext")}</Text>
        <View style={chat.goalRow}>
          <View style={[chat.goalIcon, { backgroundColor: colors.soft }]}>
            <Ionicons name="flag-outline" size={17} color={colors.accent} />
          </View>
          <View style={chat.goalCopy}>
            <Text style={[styles.microLabel, chat.goalLabel]}>{tr(lang, "assistantGoalLabel")}</Text>
            <Text numberOfLines={2} style={[styles.text, chat.goalText]}>
              {goal.trim() || tr(lang, "assistantGoalEmpty")}
            </Text>
          </View>
        </View>
        <View style={[chat.metrics, { borderTopColor: colors.border }]}>
          <View style={chat.metric}>
            <Ionicons name="flash-outline" size={15} color={colors.accent} />
            <Text style={[styles.microLabel, chat.metricText]}>
              {tr(lang, "assistantEnergyLabel")} <Text style={[chat.metricValue, { color: colors.text }]}>{energy}/5</Text>
            </Text>
          </View>
          <View style={[chat.metricDivider, { backgroundColor: colors.border }]} />
          <View style={chat.metric}>
            <Ionicons name="checkmark-circle-outline" size={15} color={colors.accent} />
            <Text style={[styles.microLabel, chat.metricText]}>
              {tr(lang, "assistantProgressLabel")} <Text style={[chat.metricValue, { color: colors.text }]}>{completedTasks}/{totalTasks} · {progress}%</Text>
            </Text>
          </View>
        </View>
      </View>

      <View style={[chat.conversation, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={chat.conversationTop}>
          <Text style={[styles.cardTitle, chat.conversationTitle]}>{tr(lang, "coach")}</Text>
          <Text style={styles.microLabel}>{turns.length > 0 ? `${turns.length}` : ""}</Text>
        </View>

        {turns.length === 0 ? (
          <View style={chat.emptyState}>
            <View style={[chat.emptyIcon, { backgroundColor: colors.soft }]}>
              <Ionicons name="chatbubbles-outline" size={24} color={colors.accent} />
            </View>
            <Text style={[styles.cardTitle, chat.emptyTitle]}>{tr(lang, "assistantEmptyTitle")}</Text>
            <Text style={[styles.text, chat.emptyText, { color: colors.muted }]}>
              {tr(lang, "assistantEmptyText")}
            </Text>
            <View style={chat.prompts}>
              {prompts.map(prompt => (
                <Pressable
                  key={prompt}
                  accessibilityRole="button"
                  disabled={busy || inFlight.current}
                  onPress={() => void submit(prompt)}
                  style={({ pressed }) => [
                    chat.prompt,
                    { backgroundColor: colors.input, borderColor: colors.border },
                    pressed && chat.pressed,
                  ]}
                >
                  <Text style={[styles.text, chat.promptText]}>{prompt}</Text>
                  <Ionicons name="arrow-up-outline" size={16} color={colors.accent} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <>
            <ScrollView
              ref={messagesRef}
              style={chat.messages}
              contentContainerStyle={chat.messageList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => messagesRef.current?.scrollToEnd({ animated: true })}
            >
              {turns.map(({ id, question, reply }) => (
                <View key={id} style={chat.turn}>
                  <View style={[chat.question, { backgroundColor: colors.accent }]}>
                    <Text style={chat.youLabel}>{tr(lang, "chatYou")}</Text>
                    <Text selectable style={[styles.text, { color: colors.onAccent }]}>{question}</Text>
                  </View>
                  <View style={chat.answerRow}>
                    <View style={[chat.answerIcon, { backgroundColor: colors.soft }]}>
                      <Ionicons name="sparkles" size={14} color={colors.accent} />
                    </View>
                    <View style={[chat.answer, { backgroundColor: colors.input, borderColor: colors.border }]}>
                      <Text style={[styles.microLabel, chat.answerLabel]}>{tr(lang, "coach")}</Text>
                      {reply.status === "answered" ? (
                        <>
                          <Text selectable style={styles.text}>{reply.text}</Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={tr(lang, speakingId === id ? "assistantStopSpeaking" : "assistantSpeak")}
                            onPress={() => speak(id, reply.text)}
                            style={chat.speakButton}
                          >
                            <Ionicons
                              name={speakingId === id ? "stop-circle-outline" : "volume-high-outline"}
                              size={16}
                              color={colors.accent}
                            />
                            <Text style={[chat.speakText, { color: colors.accent }]}>
                              {tr(lang, speakingId === id ? "assistantStopSpeaking" : "assistantSpeak")}
                            </Text>
                          </Pressable>
                        </>
                      ) : reply.status === "pending" ? (
                        <View style={chat.pending}>
                          <ActivityIndicator size="small" color={colors.accent} />
                          <Text style={[styles.text, { color: colors.muted }]}>{tr(lang, "chatThinking")}</Text>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.text}>{tr(lang, "chatError")}</Text>
                          <Button
                            title={tr(lang, "retry")}
                            variant="secondary"
                            styles={styles}
                            accent={colors.accent}
                            disabled={busy}
                            onPress={() => void submit(question, id)}
                          />
                        </>
                      )}
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showPrompts }}
              onPress={() => setShowPrompts(value => !value)}
              style={chat.suggestionToggle}
            >
              <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
              <Text style={[chat.suggestionLabel, { color: colors.accent }]}>{tr(lang, "suggestedQuestions")}</Text>
              <Ionicons name={showPrompts ? "chevron-up" : "chevron-down"} size={15} color={colors.accent} />
            </Pressable>
            {showPrompts && (
              <View style={chat.prompts}>
                {prompts.map(prompt => (
                  <Pressable
                    key={prompt}
                    accessibilityRole="button"
                    disabled={busy || inFlight.current}
                    onPress={() => void submit(prompt)}
                    style={[chat.prompt, { backgroundColor: colors.input, borderColor: colors.border }]}
                  >
                    <Text style={[styles.text, chat.promptText]}>{prompt}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        <View style={[chat.composer, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            editable={!busy && !recording}
            accessibilityLabel={tr(lang, "chatMessage")}
            placeholder={tr(lang, "coachPlaceholder")}
            placeholderTextColor={colors.muted}
            style={[chat.input, { color: colors.text }]}
            onSubmitEditing={sendDraft}
            blurOnSubmit={false}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, recording ? "assistantStopRecording" : "assistantRecord")}
            accessibilityState={{ disabled: busy, selected: recording }}
            disabled={busy || inFlight.current}
            onPress={() => recording ? void stopRecording() : void startRecording()}
            style={({ pressed }) => [
              chat.iconButton,
              { backgroundColor: recording ? "#d92d20" : colors.soft },
              pressed && chat.pressed,
              busy && chat.disabled,
            ]}
          >
            <Ionicons
              name={recording ? "stop" : "mic-outline"}
              size={19}
              color={recording ? "#ffffff" : colors.accent}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "assistantSend")}
            accessibilityState={{ disabled: busy || !draft.trim() }}
            disabled={busy || !draft.trim() || recording}
            onPress={sendDraft}
            style={({ pressed }) => [
              chat.iconButton,
              { backgroundColor: colors.accent },
              pressed && chat.pressed,
              (busy || !draft.trim() || recording) && chat.disabled,
            ]}
          >
            <Ionicons name="arrow-up" size={20} color={colors.onAccent} />
          </Pressable>
        </View>
        {recording || transcribing || voiceError ? (
          <View style={chat.voiceStatus} accessibilityLiveRegion="polite">
            {recording || transcribing ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : null}
            <Text style={[styles.microLabel, voiceError ? { color: "#d92d20" } : null]}>
              {voiceError || tr(lang, recording ? "assistantListening" : "assistantTranscribing")}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const chat = StyleSheet.create({
  page: { gap: 12, paddingBottom: 8 },
  hero: { borderWidth: 1, borderRadius: 24, padding: 20, overflow: "hidden" },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 9 },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  newChat: { flexDirection: "row", alignItems: "center", gap: 3, marginLeft: "auto", padding: 5 },
  newChatText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  heroTitle: { color: "#ffffff", fontSize: 25, fontWeight: "800", letterSpacing: -0.5, marginTop: 16 },
  heroSubtitle: { color: "#d6d3d1", fontSize: 13, lineHeight: 20, marginTop: 6 },
  context: { borderWidth: 1, borderRadius: 20, padding: 15 },
  contextHeading: { fontWeight: "800", letterSpacing: 0.7, textTransform: "uppercase", marginBottom: 12 },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  goalIcon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  goalCopy: { flex: 1 },
  goalLabel: { fontSize: 9, fontWeight: "800", letterSpacing: 0.7, marginBottom: 2 },
  goalText: { fontSize: 14, fontWeight: "700", lineHeight: 19 },
  metrics: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, marginTop: 13, paddingTop: 11, gap: 10 },
  metric: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  metricText: { fontSize: 10, flexShrink: 1 },
  metricValue: { fontWeight: "800", fontSize: 11 },
  metricDivider: { width: 1, height: 18 },
  conversation: { borderWidth: 1, borderRadius: 20, padding: 14 },
  conversationTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  conversationTitle: { marginBottom: 4 },
  emptyState: { alignItems: "center", paddingVertical: 15 },
  emptyIcon: { width: 48, height: 48, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  emptyTitle: { fontSize: 17, marginBottom: 4, textAlign: "center" },
  emptyText: { textAlign: "center", fontSize: 13, lineHeight: 19, maxWidth: 290 },
  prompts: { width: "100%", gap: 8, marginTop: 14 },
  prompt: { minHeight: 46, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  promptText: { flex: 1, fontSize: 12, lineHeight: 17 },
  messages: { maxHeight: 410, minHeight: 150, marginTop: 8 },
  messageList: { gap: 14, paddingVertical: 8 },
  turn: { gap: 9 },
  question: { alignSelf: "flex-end", maxWidth: "88%", borderRadius: 18, borderBottomRightRadius: 5, paddingHorizontal: 13, paddingVertical: 10, gap: 3 },
  youLabel: { color: "rgba(255,255,255,0.74)", fontSize: 10, fontWeight: "700" },
  answerRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  answerIcon: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center", marginTop: 3 },
  answer: { flex: 1, borderWidth: 1, borderRadius: 17, borderTopLeftRadius: 5, padding: 12, gap: 6 },
  answerLabel: { fontSize: 10, fontWeight: "700" },
  speakButton: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, minHeight: 32, marginTop: 2, paddingRight: 6 },
  speakText: { fontSize: 11, fontWeight: "700" },
  pending: { flexDirection: "row", alignItems: "center", gap: 9 },
  suggestionToggle: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 36, marginTop: 3, marginBottom: 4 },
  suggestionLabel: { fontSize: 12, fontWeight: "700" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 7, borderWidth: 1, borderRadius: 18, padding: 7, marginTop: 10 },
  input: { flex: 1, maxHeight: 120, minHeight: 42, paddingHorizontal: 7, paddingTop: 10, paddingBottom: 8, fontSize: 14, lineHeight: 19, textAlignVertical: "top" },
  iconButton: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  voiceStatus: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 24, paddingHorizontal: 4 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
});
