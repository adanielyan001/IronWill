export type QuickMinutes = 5 | 10 | 15;
export type QuickAction = "quiz" | "step" | "outline";
export type QuickSession = {
  taskId: string;
  action: QuickAction;
  minutes: QuickMinutes;
  endsAt: number;
};

type QuickTask = {
  id: string;
  min: number;
  done: boolean;
  quiz?: { q: string }[];
  quickSteps?: number;
};

export function suggestSteps(tasks: QuickTask[], minutes: QuickMinutes) {
  const open = tasks.filter(task => !task.done).sort((a, b) =>
    Math.abs(a.min - minutes) - Math.abs(b.min - minutes)
  );
  const primary = open.map(task => ({
    taskId: task.id,
    action: (task.quiz?.[0]?.q ? "quiz" : "step") as QuickAction,
  }));
  return primary.concat(open.map(task => ({ taskId: task.id, action: "outline" })));
}

export function secondsLeft(session: QuickSession, now: number) {
  return Math.max(0, Math.ceil((session.endsAt - now) / 1000));
}

export function finishQuickStep<T extends QuickTask>(tasks: T[], session: QuickSession) {
  return tasks.map(task => task.id === session.taskId && !task.done
    ? { ...task, quickSteps: (task.quickSteps ?? 0) + 1 }
    : task);
}
