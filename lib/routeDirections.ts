import type { RouteMode } from "./routeEstimate";

export type RouteCoordinate = {
  latitude: number;
  longitude: number;
};

const ROUTER_PROFILE_BY_MODE: Record<RouteMode, string> = {
  car: "routed-car",
  motorcycle: "routed-car",
  bicycle: "routed-bike",
  walking: "routed-foot",
};

export function buildOpenStreetMapRouteUrl(
  from: RouteCoordinate,
  to: RouteCoordinate,
  mode: RouteMode
): string {
  const profile = ROUTER_PROFILE_BY_MODE[mode];
  const coordinates = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const query = "overview=full&geometries=geojson&steps=false";
  return `https://routing.openstreetmap.de/${profile}/route/v1/driving/${coordinates}?${query}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export async function getRoadRoute(
  from: RouteCoordinate,
  to: RouteCoordinate,
  mode: RouteMode,
  signal?: AbortSignal
): Promise<RouteCoordinate[]> {
  const response = await fetch(buildOpenStreetMapRouteUrl(from, to, mode), {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Routing service returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || payload.code !== "Ok" || !Array.isArray(payload.routes)) {
    const message = isRecord(payload) && typeof payload.message === "string"
      ? payload.message
      : "Routing service did not return a route.";
    throw new Error(message);
  }

  const route = payload.routes[0];
  const geometry = isRecord(route) ? route.geometry : null;
  const pairs = isRecord(geometry) ? geometry.coordinates : null;
  if (!Array.isArray(pairs)) {
    throw new Error("Routing service returned invalid route geometry.");
  }

  const coordinates: RouteCoordinate[] = pairs.map(pair => {
    if (
      !Array.isArray(pair) ||
      typeof pair[0] !== "number" ||
      typeof pair[1] !== "number" ||
      !Number.isFinite(pair[0]) ||
      !Number.isFinite(pair[1]) ||
      Math.abs(pair[0]) > 180 ||
      Math.abs(pair[1]) > 90
    ) {
      throw new Error("Routing service returned invalid route coordinates.");
    }
    return { longitude: pair[0], latitude: pair[1] };
  });

  if (coordinates.length < 2) {
    throw new Error("Routing service returned an incomplete route.");
  }
  return coordinates;
}
