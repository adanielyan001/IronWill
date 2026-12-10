type Entry = Record<string, unknown>;

function isEntry(value: unknown): value is Entry {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : NaN;
}

const dayMs = 86_400_000;

export function planLength(start: string, due: string) {
  const days = 1 + (readDate(due) - readDate(start)) / dayMs;
  return days >= 1 ? Math.min(30, days) : 0;
}

export function readPlan(response: unknown, start: string, days: number, batchId: string) {
  if (!isEntry(response)) return [];
  const groups = Array.isArray(response.days) ? response.days : [{ day: 1, tasks: response.tasks }];
  const startMs = readDate(start);
  if (!Number.isFinite(startMs)) return [];
  return groups.flatMap((group: unknown, index: number) => {
    if (!isEntry(group) || !Array.isArray(group.tasks)) return [];
    const day = Number(group.day ?? index + 1);
    if (!Number.isInteger(day) || day < 1 || day > days) return [];
    const date = new Date(startMs + (day - 1) * dayMs).toISOString().slice(0, 10);
    return group.tasks.flatMap((item: unknown, taskIndex: number) => {
      if (!isEntry(item) || typeof item.title !== "string" || !item.title.trim()) return [];
      const minutes = Number(item.min);
      const quiz = Array.isArray(item.quiz) ? item.quiz.flatMap((entry: unknown) =>
        isEntry(entry) && typeof entry.q === "string" && entry.q.trim() && typeof entry.a === "string" && entry.a.trim()
          ? [{ q: entry.q.trim(), a: entry.a.trim() }] : []
      ) : undefined;
      return [{
        id: `${batchId}-${index}-${taskIndex}`,
        dayNumber: day,
        date,
        title: item.title.trim(),
        details: typeof item.details === "string" ? item.details.trim() : undefined,
        time: typeof item.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time) ? item.time : "18:00",
        min: Number.isFinite(minutes) && minutes > 0 ? Math.min(60, Math.max(5, Math.round(minutes))) : 25,
        done: false,
        resources: Array.isArray(item.resources) ? item.resources.filter((r): r is string => typeof r === "string" && !!r.trim()) : undefined,
        quiz,
      }];
    });
  });
}

export function recoverySteps(response: unknown, requested: ReadonlySet<string>) {
  const steps = new Map<string, string>();
  if (!isEntry(response) || !Array.isArray(response.tasks)) return steps;
  for (const item of response.tasks) {
    if (isEntry(item) && typeof item.id === "string" && requested.has(item.id)
        && typeof item.title === "string" && item.title.trim()) {
      steps.set(item.id, item.title.trim());
    }
  }
  return steps;
}
