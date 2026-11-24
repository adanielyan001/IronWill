export const featureCopy = {
  en: { writeError: "Couldn’t save the change. Try again.", unscheduled: "No free time today", history: "Activity history", past: "Unfinished task history", save: "Save exchange", forget: "Forget", saved: "Saved exchanges", tone: "Coach style", direct: "Direct", supportive: "Supportive", remembered: "Remembered", again: "Practice again", progress: "Remembered cards", access: "AI proxy access token", connect: "Connect", readError: "Couldn’t open local data. Try again.", retry: "Retry" },
  ru: { writeError: "Не удалось сохранить изменения.", unscheduled: "Сегодня нет свободного окна", history: "История действий", past: "История незавершённых задач", save: "Сохранить диалог", forget: "Забыть", saved: "Сохранённые диалоги", tone: "Стиль тренера", direct: "Прямой", supportive: "Поддерживающий", remembered: "Помню", again: "Повторить", progress: "Запомнено карточек", access: "Токен доступа к AI-прокси", connect: "Подключить", readError: "Не удалось открыть данные. Попробуйте ещё раз.", retry: "Повторить" },
  hy: { writeError: "Չհաջողվեց պահպանել փոփոխությունը։", unscheduled: "Այսօր ազատ ժամանակ չկա", history: "Գործողությունների պատմություն", past: "Անավարտ առաջադրանքների պատմություն", save: "Պահպանել զրույցը", forget: "Մոռանալ", saved: "Պահպանված զրույցներ", tone: "Մարզչի ոճը", direct: "Ուղիղ", supportive: "Աջակցող", remembered: "Հիշեցի", again: "Կրկնել", progress: "Մտապահված քարտեր", access: "AI պրոքսիի հասանելիության նշան", connect: "Միանալ", readError: "Չհաջողվեց բացել տվյալները։ Կրկին փորձիր։", retry: "Կրկնել" },
};

const events: Record<string, [string, string, string]> = {
  "task.created": ["Task planned", "Задача запланирована", "Պլանավորված առաջադրանք"],
  "task.imported": ["Previous task", "Задача из истории", "Նախորդ առաջադրանք"],
  "task.updated": ["Task updated", "Задача обновлена", "Առաջադրանքը թարմացվել է"],
  "task.archived": ["Unfinished task archived", "Незавершённая задача в архиве", "Անավարտ առաջադրանքը պահվել է"],
  "task.completed": ["Task completed", "Задача выполнена", "Առաջադրանքը կատարվել է"],
  "task.reopened": ["Task reopened", "Задача снова открыта", "Առաջադրանքը վերաբացվել է"],
  "plan.generated": ["Daily plan created", "План на день создан", "Օրվա պլանը ստեղծվել է"],
  "plan.recovery": ["Recovery plan", "План восстановления", "Վերականգնման պլան"],
  "focus.started": ["Focus started", "Начало фокуса", "Ֆոկուսի սկիզբ"],
  "focus.cancelled": ["Focus stopped", "Фокус остановлен", "Ֆոկուսը դադարեցվել է"],
  "focus.completed": ["Focus completed", "Фокус завершён", "Ֆոկուսն ավարտվել է"],
  "challenge.completed": ["Challenge completed", "Челлендж выполнен", "Մարտահրավերն ավարտվել է"],
  energy: ["Energy check-in", "Оценка энергии", "Էներգիայի գնահատում"],
  "card.review": ["Flashcard reviewed", "Карточка повторена", "Քարտը կրկնվել է"],
  "quiz.progress": ["Quiz progress", "Ход теста", "Թեստի առաջընթաց"],
};

export function eventLabel(row: { kind: string; data: string }, lang: keyof typeof featureCopy) {
  const label = events[row.kind]?.[{ en: 0, ru: 1, hy: 2 }[lang]] ?? row.kind;
  const data = JSON.parse(row.data);
  return [label, data.title ?? data.level ?? data.date].filter(Boolean).join(" · ");
}
