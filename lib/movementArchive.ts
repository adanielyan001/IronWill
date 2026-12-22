import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

export const ARCHIVE_LOCATION_TASK = "ironwill-movement-archive";
const ARCHIVE_POINTS_KEY = "ironwill_movement_archive_points_v1";
const ARCHIVE_TRACKING_KEY = "ironwill_movement_archive_tracking_v1";
const RETENTION_DAYS = 7;

export type ArchivePoint = {
  latitude: number;
  longitude: number;
  timestamp: number;
};

type LocationTaskData = {
  locations?: Array<{
    coords?: { latitude?: unknown; longitude?: unknown };
    timestamp?: unknown;
  }>;
};

function archiveCutoff() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - (RETENTION_DAYS - 1));
  return date.getTime();
}

function isArchivePoint(value: unknown): value is ArchivePoint {
  if (!value || typeof value !== "object") return false;
  const point = value as Record<string, unknown>;
  return typeof point.latitude === "number"
    && Number.isFinite(point.latitude)
    && typeof point.longitude === "number"
    && Number.isFinite(point.longitude)
    && typeof point.timestamp === "number"
    && Number.isFinite(point.timestamp);
}

TaskManager.defineTask(ARCHIVE_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error("Movement archive location task failed:", error);
    return;
  }

  const locations = (data as LocationTaskData | null)?.locations;
  if (!Array.isArray(locations) || locations.length === 0) return;

  try {
    const raw = await AsyncStorage.getItem(ARCHIVE_POINTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed) || !parsed.every(isArchivePoint)) {
      throw new Error("Stored movement archive is invalid.");
    }

    const next = locations.flatMap(location => {
      const { latitude, longitude } = location.coords ?? {};
      const timestamp = location.timestamp;
      if (typeof latitude !== "number" || !Number.isFinite(latitude)
        || typeof longitude !== "number" || !Number.isFinite(longitude)
        || typeof timestamp !== "number" || !Number.isFinite(timestamp)) {
        return [];
      }
      return [{ latitude, longitude, timestamp }];
    });

    const cutoff = archiveCutoff();
    const retained = [...parsed, ...next]
      .filter(point => point.timestamp >= cutoff)
      .sort((a, b) => a.timestamp - b.timestamp);
    await AsyncStorage.setItem(ARCHIVE_POINTS_KEY, JSON.stringify(retained));
  } catch (storageError) {
    console.error("Could not save movement archive locations:", storageError);
    throw storageError;
  }
});

export async function readArchivePoints(): Promise<ArchivePoint[]> {
  const raw = await AsyncStorage.getItem(ARCHIVE_POINTS_KEY);
  if (!raw) return [];

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isArchivePoint)) {
    throw new Error("Stored movement archive is invalid.");
  }
  const cutoff = archiveCutoff();
  const retained = parsed.filter(point => point.timestamp >= cutoff);
  if (retained.length !== parsed.length) {
    await AsyncStorage.setItem(ARCHIVE_POINTS_KEY, JSON.stringify(retained));
  }
  return retained;
}

export async function isArchiveTrackingEnabled() {
  const [enabled, taskStarted] = await Promise.all([
    AsyncStorage.getItem(ARCHIVE_TRACKING_KEY),
    Location.hasStartedLocationUpdatesAsync(ARCHIVE_LOCATION_TASK),
  ]);
  return enabled === "1" && taskStarted;
}

export async function startArchiveTracking() {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== "granted") throw new Error("foreground-location-permission");

  const background = await Location.requestBackgroundPermissionsAsync();
  if (background.status !== "granted") throw new Error("background-location-permission");

  const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(ARCHIVE_LOCATION_TASK);
  let startedHere = false;
  if (!alreadyStarted) {
    await Location.startLocationUpdatesAsync(ARCHIVE_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 60_000,
      distanceInterval: 50,
      foregroundService: {
        notificationTitle: "IronWill",
        notificationBody: "Recording movement for your 7-day archive.",
      },
    });
    startedHere = true;
  }
  try {
    await AsyncStorage.setItem(ARCHIVE_TRACKING_KEY, "1");
  } catch (storageError) {
    if (startedHere) {
      try {
        await Location.stopLocationUpdatesAsync(ARCHIVE_LOCATION_TASK);
      } catch (stopError) {
        console.error("Could not stop movement tracking after saving its state failed:", stopError);
      }
    }
    throw storageError;
  }
}

export async function stopArchiveTracking() {
  const started = await Location.hasStartedLocationUpdatesAsync(ARCHIVE_LOCATION_TASK);
  if (started) await Location.stopLocationUpdatesAsync(ARCHIVE_LOCATION_TASK);
  await AsyncStorage.removeItem(ARCHIVE_TRACKING_KEY);
}
