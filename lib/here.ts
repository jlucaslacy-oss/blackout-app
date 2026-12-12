import { useEffect, useState } from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import { parsePoint, distanceKm } from "./geo";

// "Here" = within the event radius. Only people here can post and send sparks;
// everyone else who joined is watching from afar.
// The radius lives in public.app_config (key here_radius_miles) so it can change
// without a build; only the admin can write that table. 8 miles if it can't be read.
const DEFAULT_MILES = 8;
let radiusMiles = DEFAULT_MILES;
let loading: Promise<void> | null = null;

export function loadHereRadius(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      try {
        const { supabase } = await import("./supabase");
        const { data } = await supabase.from("app_config").select("value").eq("key", "here_radius_miles").maybeSingle();
        const n = parseFloat(data?.value ?? "");
        if (Number.isFinite(n) && n >= 1 && n <= 50) radiusMiles = n;
      } catch {}
    })();
  }
  return loading;
}

export const hereRadiusMiles = () => radiusMiles;
const hereRadiusKm = () => radiusMiles * 1.609344;

type Coords = { latitude: number; longitude: number };

export function useHere(partyLocation: unknown, enabled: boolean) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const point = parsePoint(partyLocation);

  useEffect(() => {
    if (!enabled || !point) return;
    let cancelled = false;
    const check = async () => {
      try {
        await loadHereRadius();
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted") return;
        const last = await Location.getLastKnownPositionAsync();
        const pos =
          last && Date.now() - last.timestamp < 2 * 60 * 1000
            ? last
            : await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (cancelled || !pos) return;
        const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setCoords(c);
        setDistance(distanceKm(c.latitude, c.longitude, point.lat, point.lng));
      } catch {}
    };
    check();
    // Walked in with this screen open, or just allowed location in Settings
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, point?.lat, point?.lng]);

  return {
    coords,
    distanceKm: distance,
    here: distance !== null && distance <= hereRadiusKm(),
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
    await loadHereRadius();
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return false;
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]).catch(() => null);
    const pos = current ?? (await Location.getLastKnownPositionAsync());
    if (!pos) return false;
    return distanceKm(pos.coords.latitude, pos.coords.longitude, point.lat, point.lng) <= hereRadiusKm();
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
    await loadHereRadius();
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return false;
    // A slow GPS can't hang the Post button
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]).catch(() => null);
    const pos = current ?? (await Location.getLastKnownPositionAsync());
    if (!pos) return false;
    return distanceKm(pos.coords.latitude, pos.coords.longitude, point.lat, point.lng) <= hereRadiusKm();
  } catch {
    return true;
  }
}
