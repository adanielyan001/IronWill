export type RouteMode = "car" | "bicycle" | "motorcycle" | "walking";

export type RouteCoordinate = {
  latitude: number;
  longitude: number;
};

const MODE_ESTIMATES: Record<
  RouteMode,
  { speedKmh: number; minObservedSpeedKmh: number; maxObservedSpeedKmh: number; distanceFactor: number }
> = {
  car: { speedKmh: 30, minObservedSpeedKmh: 3, maxObservedSpeedKmh: 160, distanceFactor: 1.35 },
  bicycle: { speedKmh: 15, minObservedSpeedKmh: 1, maxObservedSpeedKmh: 60, distanceFactor: 1.2 },
  motorcycle: { speedKmh: 35, minObservedSpeedKmh: 3, maxObservedSpeedKmh: 180, distanceFactor: 1.3 },
  walking: { speedKmh: 4.5, minObservedSpeedKmh: 0.5, maxObservedSpeedKmh: 10, distanceFactor: 1.1 },
};

function haversineDistanceKm(from: RouteCoordinate, to: RouteCoordinate): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function estimateTravelMinutes(
  from: RouteCoordinate,
  to: RouteCoordinate,
  mode: RouteMode,
  observedSpeedKmh?: number | null
): number {
  const estimate = MODE_ESTIMATES[mode];
  if (!estimate) throw new RangeError(`Unsupported travel mode: ${mode}`);

  const distanceKm = haversineDistanceKm(from, to) * estimate.distanceFactor;
  if (!Number.isFinite(distanceKm)) {
    throw new RangeError("Route coordinates must be finite numbers.");
  }
  if (distanceKm === 0) return 0;

  const speedKmh =
    observedSpeedKmh != null &&
    Number.isFinite(observedSpeedKmh) &&
    observedSpeedKmh >= estimate.minObservedSpeedKmh &&
    observedSpeedKmh <= estimate.maxObservedSpeedKmh
      ? observedSpeedKmh
      : estimate.speedKmh;

  return Math.max(1, Math.ceil((distanceKm / speedKmh) * 60));
}
