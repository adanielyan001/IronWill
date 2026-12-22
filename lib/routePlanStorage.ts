import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RouteMode } from "./routeEstimate";

export type RoutePlanCoordinate = {
  latitude: number;
  longitude: number;
};

export type StoredRouteStop = RoutePlanCoordinate & {
  id: number;
  title: string;
  mode: RouteMode | null;
  dwellMinutes?: number | null;
};

export type StoredRoutePlan = {
  origin: RoutePlanCoordinate | null;
  stops: StoredRouteStop[];
};

const STORAGE_KEY = "@ironwill/route-plan-v1";
const ROUTE_MODES: RouteMode[] = ["car", "bicycle", "motorcycle", "walking"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isCoordinate = (
  value: unknown
): value is RoutePlanCoordinate & Record<string, unknown> => {
  if (!isRecord(value)) return false;
  return (
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    Math.abs(value.latitude) <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.longitude) <= 180
  );
};

const isRouteMode = (value: unknown): value is RouteMode =>
  ROUTE_MODES.some(mode => mode === value);

const isStoredRouteStop = (value: unknown): value is StoredRouteStop =>
  isRecord(value) &&
  isCoordinate(value) &&
  Number.isSafeInteger(value.id) &&
  typeof value.title === "string" &&
  (value.mode === null || isRouteMode(value.mode)) &&
  (value.dwellMinutes === undefined ||
    value.dwellMinutes === null ||
    (typeof value.dwellMinutes === "number" &&
      Number.isSafeInteger(value.dwellMinutes) &&
      value.dwellMinutes >= 0));

export function parseStoredRoutePlan(raw: string | null): StoredRoutePlan {
  if (raw === null) return { origin: null, stops: [] };

  const parsed: unknown = JSON.parse(raw);
  if (
    !isRecord(parsed) ||
    parsed.version !== 1 ||
    !(parsed.origin === null || isCoordinate(parsed.origin)) ||
    !Array.isArray(parsed.stops) ||
    !parsed.stops.every(isStoredRouteStop)
  ) {
    throw new Error("Stored route plan has an invalid format.");
  }

  const ids = parsed.stops.map(stop => stop.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("Stored route plan contains duplicate stop IDs.");
  }

  return { origin: parsed.origin, stops: parsed.stops };
}

export async function loadRoutePlan(): Promise<StoredRoutePlan> {
  return parseStoredRoutePlan(await AsyncStorage.getItem(STORAGE_KEY));
}

export async function saveRoutePlan(plan: StoredRoutePlan): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, ...plan })
  );
}
