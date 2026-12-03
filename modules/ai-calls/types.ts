export type AICallSoundTemplate =
  | "go_home"        // «Тебе пора домой»
  | "tasks_pending"  // «Ты ещё не выполнил свои задачи на сегодня»
  | "task_start";    // «Пора приступать к задаче»

export type AICallType =
  | "TASK_CALL"
  | "SCHEDULE_CALL"
  | "LOCATION_CALL";

export type AICallStatus =
  | "scheduled"
  | "completed"
  | "cancelled";

export interface AICall {
  id: string;
  taskId?: string;

  type: AICallType;

  title: string;
  message: string;

  scheduledAt: string;

  notificationId?: string;

  status: AICallStatus;

  createdAt: string;
}

export interface CreateAICallInput {
  taskId?: string;

  type: AICallType;

  title: string;
  message: string;

  scheduledAt: Date;
}
