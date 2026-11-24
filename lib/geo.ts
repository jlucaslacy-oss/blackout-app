// PostgREST returns geography columns as hex EWKB ("0101000020E6100000…").
// Reads a Point into { lat, lng }; also accepts GeoJSON.
export function parsePoint(value: unknown): { lat: number; lng: number } | null {
  if (value && typeof value === "object" && Array.isArray((value as any).coordinates)) {
    const [lng, lat] = (value as any).coordinates;
    return typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null;
  }
  if (typeof value !== "string" || value.length < 42 || value.length % 2) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(value.substr(i * 2, 2), 16);
  }
  const view = new DataView(bytes.buffer);
  const le = bytes[0] === 1;
  const type = view.getUint32(1, le);
  if ((type & 0xff) !== 1) return null; // not a Point
  const offset = type & 0x20000000 ? 9 : 5; // skip SRID when present
  if (bytes.length < offset + 16) return null;
  const lng = view.getFloat64(offset, le);
  const lat = view.getFloat64(offset + 8, le);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}
