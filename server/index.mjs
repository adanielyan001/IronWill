import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";

GEMINI_API_KEY="AQ.Ab8RN6LjA3h10YJaLWXy0knc2fnWFZ1K_lpOOVtplg0MB6wYaw"
PORT=3000

const app = express();
app.use(cors());
app.use(express.json({limit:"2mb"}));

const client = new OpenAI({apiKey: process.env.OPENAI_API_KEY});
const model = process.env.OPENAI_MODEL || "gpt-6-astra";

const base = `Ты IronWill — AI-ассистент достижения целей. Цель может быть любой: учёба, спорт, работа, бизнес, деньги, проект, привычка или личная задача.
Ты строгий, но уважительный. Не унижай пользователя и не используй токсичную мотивацию.
Главная задача — превратить большую цель в следующий выполнимый шаг.
Отвечай на языке пользователя.`;

app.post("/ai", async (req,res) => {
  try {
    const {action,payload={}} = req.body || {};
    let prompt = "";

    if (action === "plan") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Создай план только на СЕГОДНЯ.
Цель: ${payload.goal}
Дедлайн: ${payload.due}
Уровень: ${payload.level}/10
Сложность: ${payload.difficulty}/5
Энергия сегодня: ${payload.energy}/5
Верни JSON: {"tasks":[{"title":"короткая задача","time":"18:00","min":25,"quiz":[{"q":"...","a":"..."}]}]}
Максимум 3 задачи. Если энергия <=2, делай задачи короткими.`;
    } else if (action === "recovery") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Пользователь сорвал день. Перепиши только невыполненные задачи в микрошаги до 5 минут.
Верни JSON {"tasks":[{"id":"ID из входа","title":"новый микрошаг"}]}.
Задачи: ${JSON.stringify(payload.tasks)}`;
    } else if (action === "study") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Из учебного материала создай до 8 flashcards.
Верни JSON {"cards":[{"q":"вопрос","a":"краткий ответ"}]}.
Материал:
${payload.text}`;
    } else if (action === "coach") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Цель: ${payload.goal}
Прогресс сегодня: ${payload.progress}%
Энергия: ${payload.energy}/5
Вопрос пользователя: ${payload.question}
Ответь максимум в 4 коротких предложениях. Дай конкретное действие на ближайшие 5 минут.`;
    } else {
      return res.status(400).json({error:"unknown action"});
    }

    const response = await client.responses.create({
      model,
      input: prompt
    });

    const raw = response.output_text || "";
    if (action === "coach") return res.json({text:raw});

    const cleaned = raw.replace(/^```json\\s*/,"").replace(/\\s*```$/,"");
    try { return res.json(JSON.parse(cleaned)); }
    catch { return res.status(502).json({error:"AI returned invalid JSON", raw}); }
  } catch (e) {
    console.error(e);
    res.status(500).json({error:"AI server error"});
  }
});

app.get("/health",(_,res)=>res.json({ok:true}));
app.listen(Number(process.env.PORT||8000),"0.0.0.0",()=>console.log("IronWill AI server running"));

async function askGemini(prompt, schemaHint = "") {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY не задан на сервере");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${prompt}\n${schemaHint}` }] }],
      generationConfig: {
        temperature: 0.5,
        responseMimeType: "application/json",
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(rawText);
}
