import AsyncStorage from "@react-native-async-storage/async-storage";
import { AICall, CreateAICallInput } from "./types";
import { scheduleNotification, cancelNotification } from "./notificationService";

const STORAGE_KEY = "@ironwill_ai_calls";

async function getAllCalls(): Promise<AICall[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as AICall[];
  } catch {
    return [];
  }
}

async function saveCalls(calls: AICall[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(calls));
}

export async function getAICall(callId: string): Promise<AICall | undefined> {
  const calls = await getAllCalls();
  return calls.find((call) => call.id === callId);
}

export async function getActiveAICalls(): Promise<AICall[]> {
  const calls = await getAllCalls();
  return calls.filter((call) => call.status === "scheduled");
}

export async function createAICall(input: CreateAICallInput): Promise<AICall> {
  if (input.scheduledAt.getTime() <= Date.now()) {
    throw new Error("Choose a future date and time.");
  }

  const id = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const soundTemplate = input.soundTemplate ?? "task_start";

  const notificationId = await scheduleNotification(
    id,
    input.title,
    input.message,
    input.scheduledAt,
    input.taskId,
    soundTemplate
  );

  const call: AICall = {
    id,
    taskId: input.taskId,
    type: input.type,
    title: input.title,
    message: input.message,
    soundTemplate,
    scheduledAt: input.scheduledAt.toISOString(),
    notificationId,
    status: "scheduled",
    createdAt: new Date().toISOString(),
  };

  const calls = await getAllCalls();
  calls.push(call);
  await saveCalls(calls);

  return call;
}

export async function cancelAICall(callId: string) {
  const calls = await getAllCalls();
  const call = calls.find((item) => item.id === callId);
  if (!call || call.status !== "scheduled") return false;

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }
  call.status = "cancelled";
  await saveCalls(calls);
  return true;
}

export async function completeAICall(callId: string) {
  const calls = await getAllCalls();
  const call = calls.find((item) => item.id === callId);
  if (!call || call.status !== "scheduled") return false;

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }
  call.status = "completed";
  await saveCalls(calls);
  return true;
}

export async function snoozeAICall(callId: string, minutes = 10) {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error("Snooze duration must be positive.");
  }

  const calls = await getAllCalls();
  const call = calls.find((item) => item.id === callId);
  if (!call || call.status !== "scheduled") return false;

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  const newTime = new Date(Date.now() + minutes * 60 * 1000);
  const newNotificationId = await scheduleNotification(
    call.id,
    call.title,
    call.message,
    newTime,
    call.taskId,
    call.soundTemplate ?? "task_start"
  );

  call.scheduledAt = newTime.toISOString();
  call.notificationId = newNotificationId;
  await saveCalls(calls);
  return true;
}

export async function rescheduleAICall(callId: string, newDate: Date) {
  if (newDate.getTime() <= Date.now()) {
    throw new Error("New time must be in the future.");
  }

  const calls = await getAllCalls();
  const call = calls.find((item) => item.id === callId);
  if (!call || call.status !== "scheduled") return false;

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  const newNotificationId = await scheduleNotification(
    call.id,
    call.title,
    call.message,
    newDate,
    call.taskId,
    call.soundTemplate ?? "task_start"
  );

  call.scheduledAt = newDate.toISOString();
  call.notificationId = newNotificationId;
  await saveCalls(calls);
  return true;
}

export async function cancelTaskCalls(taskId: string) {
  const calls = await getAllCalls();
  const taskCalls = calls.filter(
    (call) => call.taskId === taskId && call.status === "scheduled"
  );

  for (const call of taskCalls) {
    if (call.notificationId) {
      await cancelNotification(call.notificationId);
    }
    call.status = "cancelled";
  }

  await saveCalls(calls);
  return taskCalls.length;
}
