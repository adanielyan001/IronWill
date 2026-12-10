import Constants from "expo-constants";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

type ChatMessage = { role: "user" | "assistant"; content: string };

async function callGroq(
  systemPrompt: string,
  userPrompt: string,
  jsonMode = false,
  history: ChatMessage[] = []
) {
  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("Missing EXPO_PUBLIC_GROQ_API_KEY");
  }

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.65,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

function buildPlanSystemPrompt(payload: any): string {
  const lang = payload?.language || "ru";
  const totalDays = Math.max(1, Math.min(30, Number(payload?.totalDays) || 7));
  const startDate = payload?.startDate || new Date().toISOString().slice(0, 10);
  const due = payload?.due || startDate;
  const energy = Number(payload?.energy) || 3;

  return `You are an elite, practical AI mentor and curriculum designer in the IronWill app.
Your job: build a realistic, progressive, day-by-day action plan from ${startDate} to ${due} (total days: ${totalDays}) in language "${lang}".

STRICT QUALITY RULES:
1. NO FLUFF OR GENERIC TASKS. Never output vague tasks like "Study English 30 min" or "Do workout".
2. Every task MUST contain a concrete action, measurable volume, and real study sources or specific exercises:
   - Language learning: exact grammar/vocabulary topic, real trusted sources (e.g. BBC Learning English, Cambridge Grammar in Use, Anki 20 cards, YouTube shadowing of a specific dialogue), and an output check (e.g. write/speak 10 sentences).
   - Fitness / Sports: exact exercises, sets, reps, rest times, and form focus (e.g. "5 min warm-up + 4x12 push-ups + 3x45s plank, 60s rest").
   - Study / Career / Projects: exact module, deliverable, and verification checklist.
3. Build clear progression from Day 1 to Day ${totalDays}: foundation -> active practice -> increasing difficulty -> spaced review -> final milestone by deadline.
4. Adapt Day 1 intensity to today's energy (${energy}/5): if energy <= 2, keep Day 1 tasks shorter (15-25 min); if >= 4, make them deeper.
5. Output 1 to 3 focused tasks per day (ideally 2), with realistic "HH:MM" start times and "min" between 10 and 60.
6. Return EVERY day sequentially from day 1 to day ${totalDays}.

OUTPUT STRICTLY VALID JSON (no markdown, no extra text):
{
  "days": [
    {
      "day": 1,
      "date": "${startDate}",
      "focus": "Short theme of the day",
      "tasks": [
        {
          "title": "Concrete action + exercise/resource (short for list)",
          "details": "Step-by-step instructions: what exactly to do, which book/site/channel/exercises to use, and how to verify completion.",
          "resources": ["Concrete source or tool 1", "Concrete source 2"],
          "time": "19:00",
          "min": 25,
          "quiz": [
            { "q": "Short self-check question for this task?", "a": "Concise expected answer" }
          ]
        }
      ]
    }
  ]
}`;
}

export async function ai(mode: "plan" | "recovery" | "coach" | "study", payload: any) {
  const lang = payload?.language || "ru";

  if (mode === "plan") {
    const raw = await callGroq(
      buildPlanSystemPrompt(payload),
      JSON.stringify(payload),
      true
    );
    return JSON.parse(raw);
  }

  if (mode === "recovery") {
    const raw = await callGroq(
      `Simplify unfinished tasks into 5-minute micro-steps. Respond ONLY with valid JSON in language "${lang}": {"tasks":[{"id":"...","title":"...","min":5}]}`,
      JSON.stringify(payload),
      true
    );
    return JSON.parse(raw);
  }

  if (mode === "study") {
    const raw = await callGroq(
      `Create study flashcards from text. Respond ONLY with valid JSON in language "${lang}": {"cards":[{"q":"...","a":"..."}]}`,
      payload?.text || "",
      true
    );
    return JSON.parse(raw);
  }

  const history: ChatMessage[] = Array.isArray(payload?.history)
    ? payload.history
        .filter(
          (message: unknown): message is ChatMessage =>
            typeof message === "object" &&
            message !== null &&
            "role" in message &&
            (message.role === "user" || message.role === "assistant") &&
            "content" in message &&
            typeof message.content === "string"
        )
        .slice(-12)
    : [];
  const context =
    typeof payload?.context === "object" && payload.context !== null
      ? JSON.stringify(payload.context)
      : "{}";
  const text = await callGroq(
    `You are IronWill, a thoughtful and practical AI assistant. Be warm, concise, and specific. Use the user's goal and current progress when relevant, remember the conversation, and suggest one achievable next step instead of generic motivation. Never claim to have changed tasks or settings. Respond in language "${lang}". Current user context: ${context}`,
    typeof payload?.question === "string" ? payload.question : "",
    false,
    history
  );
  return { text };
}

export async function transcribeAudio(uri: string, language: string): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("Missing EXPO_PUBLIC_GROQ_API_KEY");
  }

  const fileName = uri.split("/").pop() || "voice-message.m4a";
  type NativeFile = { uri: string; name: string; type: string };
  // React Native FormData accepts local file URIs; DOM typings only allow Blob values.
  const form = new FormData() as FormData & {
    append(name: string, value: NativeFile): void;
  };
  form.append("file", {
    uri,
    name: fileName,
    type: fileName.endsWith(".caf") ? "audio/x-caf" : "audio/mp4",
  });
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", language);

  const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const data = (await response.json()) as { text?: unknown; error?: { message?: unknown } };
  if (!response.ok) {
    const message = data.error?.message;
    throw new Error(typeof message === "string" ? message : `Transcription error (${response.status}).`);
  }
  if (typeof data.text !== "string" || !data.text.trim()) {
    throw new Error("The audio transcription was empty.");
  }
  return data.text.trim();
}

export async function generateGoalReminder(payload: {
  goal: string;
  tasks: { title: string; done: boolean; time: string }[];
  language: string;
  returnTime: string;
}): Promise<string> {
  const apiUrl =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    Constants.expoConfig?.extra?.apiUrl;
  if (typeof apiUrl !== "string" || !apiUrl.trim()) {
    throw new Error("AI server URL is not configured. Set extra.apiUrl in app.json.");
  }

  const response = await fetch(`${apiUrl.replace(/\/+$/, "")}/ai`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "goal-reminder", payload }),
  });

  let data: { text?: unknown; error?: unknown };
  try {
    data = await response.json();
  } catch {
    throw new Error("AI server returned an invalid response.");
  }

  if (!response.ok) {
    const message = typeof data.error === "string" ? data.error : `AI server error (${response.status}).`;
    throw new Error(message);
  }
  if (typeof data.text !== "string" || !data.text.trim()) {
    throw new Error("AI server returned an empty reminder.");
  }

  return data.text.trim();
}
