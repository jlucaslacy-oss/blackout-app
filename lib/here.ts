import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { parsePoint, distanceKm } from "./geo";

// "Here" = within 5 km of the party. Only people here can post and send ⚡;
// everyone else who joined is watching from afar.
export const HERE_RADIUS_KM = 5;

type Coords = { latitude: number; longitude: number };

export function useHere(partyLocation: unknown, enabled: boolean) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const point = parsePoint(partyLocation);

  useEffect(() => {
    if (!enabled || !point) return;
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted") return;
        const last = await Location.getLastKnownPositionAsync();
        const pos =
          last && Date.now() - last.timestamp < 10 * 60 * 1000
            ? last
            : await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (cancelled || !pos) return;
        const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setCoords(c);
        setDistance(distanceKm(c.latitude, c.longitude, point.lat, point.lng));
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, point?.lat, point?.lng]);

  return {
    coords,
    distanceKm: distance,
    here: distance !== null && distance <= HERE_RADIUS_KM,
    // Still working out where you are
    checking: enabled && !!point && distance === null,
  };
}

// True only when we know the person is at the event. No permission, no fix or
// a slow GPS (5 s) count as "not confirmed".
export async function isConfirmedHere(partyLocation: unknown): Promise<boolean> {
  const point = parsePoint(partyLocation);
  if (!point) return false;
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return false;
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]).catch(() => null);
    const pos = current ?? (await Location.getLastKnownPositionAsync());
    if (!pos) return false;
    return distanceKm(pos.coords.latitude, pos.coords.longitude, point.lat, point.lng) <= HERE_RADIUS_KM;
  } catch {
    return false;
  }
}

// One-off check right before posting to a party
export async function isHereNow(partyId: string): Promise<boolean> {
  try {
    const { supabase } = await import("./supabase");
    const { data } = await supabase.from("pedas").select("location").eq("id", partyId).single();
    const point = parsePoint(data?.location);
    if (!point) return true; // can't tell: don't block
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return false;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return distanceKm(pos.coords.latitude, pos.coords.longitude, point.lat, point.lng) <= HERE_RADIUS_KM;
  } catch {
    return true;
  }
}
