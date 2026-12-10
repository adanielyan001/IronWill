import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from "expo-audio";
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
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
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
