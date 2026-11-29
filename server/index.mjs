import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const base = `Ты IronWill — AI-ассистент достижения целей. Цель может быть любой: учёба, спорт, работа, бизнес, деньги, проект, привычка или личная задача.
Ты строгий, но уважительный. Не унижай пользователя и не используй токсичную мотивацию.
Главная задача — превратить большую цель в следующий выполнимый шаг.
Отвечай на языке пользователя.`;

async function askGemini(prompt, { json = true } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY не задан на сервере");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig = { temperature: 0.5 };
  if (json) generationConfig.responseMimeType = "application/json";

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!json) return rawText.trim();

  const cleaned = rawText.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(cleaned);
}

app.post("/ai", async (req, res) => {
  try {
    const { action, payload = {} } = req.body || {};
    let prompt = "";

    if (action === "plan") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Создай план только на СЕГОДНЯ.
Цель: ${payload.goal}
Дедлайн: ${payload.due}
Учитывай расписание: ${JSON.stringify(payload.schedule || {})}
Уровень: ${payload.level}/10
Сложность: ${payload.difficulty}/5
Энергия сегодня: ${payload.energy}/5
Верни строго JSON вида: {"tasks":[{"title":"короткая задача","time":"18:00","min":25,"quiz":[{"q":"...","a":"..."}]}]}
Максимум 3 задачи. Если энергия <=2, делай задачи короткими.`;
      return res.json(await askGemini(prompt, { json: true }));
    }

    if (action === "recovery") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Пользователь сорвал день. Перепиши только невыполненные задачи в микрошаги до 5 минут.
Верни строго JSON вида {"tasks":[{"id":"ID из входа","title":"новый микрошаг"}]}.
Задачи: ${JSON.stringify(payload.tasks)}
Адаптируй задачи с учётом причины срыва: ${JSON.stringify(payload.reason || "")}`;
      return res.json(await askGemini(prompt, { json: true }));
    }

    if (action === "study") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Из учебного материала создай до 8 flashcards.
Верни строго JSON вида {"cards":[{"q":"вопрос","a":"краткий ответ"}]}.
Материал:
${payload.text}`;
      return res.json(await askGemini(prompt, { json: true }));
    }

    if (action === "coach") {
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Цель: ${payload.goal}
Прогресс сегодня: ${payload.progress}%
Энергия: ${payload.energy}/5
Вопрос пользователя: ${payload.question}
Ответь максимум в 4 коротких предложениях. Дай конкретное действие на ближайшие 5 минут.`;
      const text = await askGemini(prompt, { json: false });
      return res.json({ text });
    }

    if (action === "goal-reminder") {
      const tasks = Array.isArray(payload.tasks)
        ? payload.tasks.slice(0, 8).map(({ title, done, time }) => ({ title, done, time }))
        : [];
      prompt = `${base}
Язык ответа: ${payload.language || "ru"}.
Создай одно короткое, уважительное ежедневное push-напоминание (не более 24 слов).
Пользователь хочет не терять фокус на цели и вовремя завершать день, чтобы успеть домой.
Цель: ${payload.goal || "не указана"}
План на день: ${JSON.stringify(tasks)}
Ориентир возвращения домой: ${payload.returnTime || "20:00"}.
Напоминание должно звучать естественно каждый день, помочь выбрать следующий небольшой шаг и мягко предложить закончить работу вовремя. Верни только текст уведомления.`;
      const text = await askGemini(prompt, { json: false });
      if (!text) throw new Error("Gemini returned an empty reminder");
      return res.json({ text });
    }

    return res.status(400).json({ error: "unknown action" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e?.message || "AI server error" });
  }
});

app.get("/health", (_, res) => res.json({ ok: true }));

const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`IronWill AI server running on :${port}`));
