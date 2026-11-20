const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

async function callGroq(systemPrompt: string, userPrompt: string, jsonMode = false) {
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
      temperature: 0.7,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: systemPrompt },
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

export async function ai(mode: "plan" | "recovery" | "coach" | "study", payload: any) {
  const lang = payload?.language || "ru";

  if (mode === "plan") {
    const raw = await callGroq(
      `You are a strict productivity planner. Respond ONLY with valid JSON in language "${lang}": {"tasks":[{"title":"...","time":"18:00","min":25,"quiz":[{"q":"...","a":"..."}]}]}`,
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

  const text = await callGroq(
    `You are IronWill AI Coach. Answer concisely and practically in language "${lang}".`,
    JSON.stringify(payload),
    false
  );
  return { text };
}
