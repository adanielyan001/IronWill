
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  AICall,
  CreateAICallInput,
} from "./types";

import {
  scheduleNotification,
  cancelNotification,
} from "./notificationService";

const STORAGE_KEY = "@ironwill_ai_calls";

// Get all saved calls.
async function getAllCalls(): Promise<AICall[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);

  if (!raw) return [];

  try {
    return JSON.parse(raw) as AICall[];
  } catch {
    return [];
  }
}

// Save all calls.
async function saveCalls(calls: AICall[]) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(calls)
  );
}

// Find a call by ID.
export async function getAICall(
  callId: string
): Promise<AICall | undefined> {
  const calls = await getAllCalls();

  return calls.find((call) => call.id === callId);
}

// Get active calls.
export async function getActiveAICalls(): Promise<AICall[]> {
  const calls = await getAllCalls();

  return calls.filter(
    (call) => call.status === "scheduled"
  );
}

// Create a new AI Call.
export async function createAICall(
  input: CreateAICallInput
): Promise<AICall> {
  if (input.scheduledAt.getTime() <= Date.now()) {
    throw new Error("Choose a future date and time.");
  }

  const id =
    `call_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  const notificationId = await scheduleNotification(
    id,
    input.title,
    input.message,
    input.scheduledAt,
    input.taskId
  );

  const call: AICall = {
    id,
    taskId: input.taskId,
    type: input.type,
    title: input.title,
    message: input.message,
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

// Cancel an AI Call.
export async function cancelAICall(callId: string) {
  const calls = await getAllCalls();

  const call = calls.find(
    (item) => item.id === callId
  );

  if (!call || call.status !== "scheduled") {
    return false;
  }

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  call.status = "cancelled";

  await saveCalls(calls);

  return true;
}

// Complete an AI Call.
export async function completeAICall(callId: string) {
  const calls = await getAllCalls();

  const call = calls.find(
    (item) => item.id === callId
  );

  if (!call || call.status !== "scheduled") {
    return false;
  }

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  call.status = "completed";

  await saveCalls(calls);

  return true;
}

// Snooze an AI Call.
export async function snoozeAICall(
  callId: string,
  minutes = 10
) {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error("Snooze duration must be positive.");
  }

  const calls = await getAllCalls();

  const call = calls.find(
    (item) => item.id === callId
  );

  if (!call || call.status !== "scheduled") {
    return false;
  }

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  const newTime = new Date(
    Date.now() + minutes * 60 * 1000
  );

  const newNotificationId = await scheduleNotification(
    call.id,
    call.title,
    call.message,
    newTime,
    call.taskId
  );

  call.scheduledAt = newTime.toISOString();
  call.notificationId = newNotificationId;

  await saveCalls(calls);

  return true;
}

// Reschedule an AI Call.
export async function rescheduleAICall(
  callId: string,
  newDate: Date
) {
  if (newDate.getTime() <= Date.now()) {
    throw new Error("New time must be in the future.");
  }

  const calls = await getAllCalls();

  const call = calls.find(
    (item) => item.id === callId
  );

  if (!call || call.status !== "scheduled") {
    return false;
  }

  if (call.notificationId) {
    await cancelNotification(call.notificationId);
  }

  const newNotificationId = await scheduleNotification(
    call.id,
    call.title,
    call.message,
    newDate,
    call.taskId
  );

  call.scheduledAt = newDate.toISOString();
  call.notificationId = newNotificationId;

  await saveCalls(calls);

  return true;
}

// Cancel all calls connected to a task.
export async function cancelTaskCalls(taskId: string) {
  const calls = await getAllCalls();

  const taskCalls = calls.filter(
    (call) =>
      call.taskId === taskId &&
      call.status === "scheduled"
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
