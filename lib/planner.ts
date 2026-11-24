import type { Task } from "./home";

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

function minute(value: string) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

type Block = [number, number];
type Timed = { time: string; min: number };
type Schedule = Partial<Record<string, string>>;

function blocksFor(schedule: Schedule, fixed: Timed[]): Block[] {
  const blocks: Block[] = [];
  for (const range of Object.values(schedule)) {
    if (!range) continue;
    const [from, to] = range.split(/\s*[-–—]\s*/);
    const start = minute(from);
    if (start === null) continue;
    const end = to ? minute(to) : start + 1;
    if (end === null) continue;
    if (end <= start) blocks.push([0, end], [start, 1440]);
    else blocks.push([start, end]);
  }
  for (const task of fixed) {
    const start = minute(task.time);
    if (start !== null) blocks.push([start, start + task.min]);
  }
  return blocks;
}

// Stable first-fit. Try the suggested start, then earlier free time if needed.
export function scheduleTasks<T extends Timed>(tasks: T[], schedule: Schedule, fixed: Timed[], earliest: number) {
  const blocks = blocksFor(schedule, fixed);
  function findSlot(from: number, duration: number) {
    let start = from;
    for (const [a, b] of blocks) {
      if (start + duration <= a) break;
      if (start < b) start = b;
    }
    return start + duration <= 1440 ? start : null;
  }
  return tasks.map(task => {
    blocks.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const start = findSlot(Math.max(earliest, minute(task.time) ?? earliest), task.min) ?? findSlot(earliest, task.min);
    if (start === null) return { ...task, time: "" };
    blocks.push([start, start + task.min]);
    return { ...task, time: [Math.floor(start / 60), start % 60].map(n => String(n).padStart(2, "0")).join(":") };
  });
}

export function dailyTasks(value: unknown) {
  if (!Array.isArray(value) || !value.length) throw new Error("Empty plan");
  return value.slice(0, 3).map(task => {
    if (typeof task?.title !== "string" || !task.title.trim()) throw new Error("Invalid task");
    return {
      title: task.title.trim(),
      min: Math.max(5, Math.min(60, Math.round(Number(task.min)) || 25)),
      time: typeof task.time === "string" ? task.time : "",
      quiz: Array.isArray(task.quiz) ? task.quiz.filter((c: { q?: string; a?: string }) =>
        typeof c?.q === "string" && typeof c.a === "string") : undefined,
    };
  });
}


export function replaceDayPlan(history: Task[], proposals: ReturnType<typeof dailyTasks>, schedule: Schedule, date: string, earliest: number, activeTask?: string): Task[] {
  const sameDay = history.filter(task => task.date === date && !task.archived);
  const fixed = sameDay.filter(task => task.done || task.id === activeTask);
  const replaced = new Set(sameDay.filter(task => !task.done && task.id !== activeTask).map(task => task.id));
  const planned = scheduleTasks(proposals, schedule, fixed, earliest).map((task, i) => ({
    ...task, date, done: false, id: date + "-" + history.length + "-" + i,
  }));
  return [...history.map(task => replaced.has(task.id) ? { ...task, archived: true } : task), ...planned];
}
