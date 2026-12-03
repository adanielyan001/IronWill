export type AICallType =
  | "TASK_CALL"
  | "SCHEDULE_CALL"
  | "LOCATION_CALL";

export type AICallStatus =
  | "scheduled"
  | "completed"
  | "cancelled";

export type AICallSoundTemplate =
  | "go_home"
  | "tasks_pending"
  | "task_start";

export interface AICall {
  id: string;
  taskId?: string;
  type: AICallType;
  title: string;
  message: string;
  soundTemplate?: AICallSoundTemplate;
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
  soundTemplate?: AICallSoundTemplate;
  scheduledAt: Date;
}
