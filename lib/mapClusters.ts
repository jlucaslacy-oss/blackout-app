import type { Region } from "react-native-maps";

// Map pins are a fixed size on screen, so when you zoom out pins that are close
// together pile up on top of each other. Here pins that would touch on screen
// become one group pin; tapping it zooms in until they come apart (James, Dec 6).

export type MapCluster<T> = { key: string; lat: number; lng: number; items: T[] };

type Pt = { id: string; lat: number; lng: number };

// Roughly the size of one pin, in points: closer than this and they touch
const PIN_W = 78;
const PIN_H = 38;

const mercY = (lat: number) => {
  const l = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + l / 2));
};

// items must come sorted by importance: the first one of each group is the pin
// that stays on top (and where the group sits)
export function clusterPins<T extends Pt>(
  items: T[],
  region: Region | null,
  size: { width: number; height: number },
): MapCluster<T>[] {
  if (!region || !size.width || !size.height) {
    return items.map((p) => ({ key: p.id, lat: p.lat, lng: p.lng, items: [p] }));
  }
  const top = mercY(region.latitude + region.latitudeDelta / 2);
  const bottom = mercY(region.latitude - region.latitudeDelta / 2);
  const west = region.longitude - region.longitudeDelta / 2;
  const toScreen = (p: Pt) => ({
    x: ((p.lng - west) / region.longitudeDelta) * size.width,
    y: ((top - mercY(p.lat)) / (top - bottom || 1)) * size.height,
  });

  const groups: (MapCluster<T> & { x: number; y: number })[] = [];
  for (const p of items) {
    const s = toScreen(p);
    const g = groups.find((c) => Math.abs(c.x - s.x) < PIN_W && Math.abs(c.y - s.y) < PIN_H);
    if (g) g.items.push(p);
    else groups.push({ key: p.id, lat: p.lat, lng: p.lng, items: [p], x: s.x, y: s.y });
  }
  return groups.map(({ x, y, ...c }) => c);
}

// The group's pins are basically at the same spot (same venue): zooming in
// won't pull them apart
export function samePlace(items: Pt[]) {
  const lats = items.map((p) => p.lat);
  const lngs = items.map((p) => p.lng);
  return Math.max(...lats) - Math.min(...lats) < 0.0015 && Math.max(...lngs) - Math.min(...lngs) < 0.0015;
}
