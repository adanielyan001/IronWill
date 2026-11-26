export type RouteStop = {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
};

export const mockItinerary: RouteStop[] = [
  { id: "1", title: "Start", latitude: 40.8074, longitude: 44.497 },
  { id: "2", title: "Checkpoint", latitude: 40.812, longitude: 44.492 },
];
