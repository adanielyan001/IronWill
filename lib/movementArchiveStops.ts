import type { ArchivePoint } from "./movementArchive";

export type ArchiveStop = {
  id: string;
  latitude: number;
  longitude: number;
  arrival: number;
  departure: number;
};

const STOP_RADIUS_METERS = 100;
const MIN_STOP_DURATION = 5 * 60 * 1000;

function distanceMeters(a: ArchivePoint, b: ArchivePoint) {
  const radians = (value: number) => value * Math.PI / 180;
  const latitudeDelta = radians(b.latitude - a.latitude);
  const longitudeDelta = radians(b.longitude - a.longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function findArchiveStops(points: ArchivePoint[]): ArchiveStop[] {
  const stops: ArchiveStop[] = [];
  let start = 0;
  let anchor = points[0];
  if (!anchor) return stops;

  const saveStop = (end: number) => {
    const first = points[start];
    const last = points[end];
    if (last.timestamp - first.timestamp >= MIN_STOP_DURATION) {
      stops.push({
        id: String(first.timestamp),
        latitude: points.slice(start, end + 1).reduce((sum, point) => sum + point.latitude, 0) / (end - start + 1),
        longitude: points.slice(start, end + 1).reduce((sum, point) => sum + point.longitude, 0) / (end - start + 1),
        arrival: first.timestamp,
        departure: last.timestamp,
      });
    }
  };

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (distanceMeters(anchor, point) > STOP_RADIUS_METERS) {
      saveStop(index - 1);
      start = index;
      anchor = point;
    } else {
      anchor = {
        latitude: (anchor.latitude + point.latitude) / 2,
        longitude: (anchor.longitude + point.longitude) / 2,
        timestamp: point.timestamp,
      };
    }
  }
  saveStop(points.length - 1);
  return stops;
}
