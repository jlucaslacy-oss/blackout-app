import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

// Saves the user's approximate location (the server rounds it to ~1 km) so
// "a friend started a party near you" pushes only reach people nearby.
// Never asks for permission and runs at most every 30 minutes.

const KEY = "myLocation:savedAt";
const EVERY_MS = 30 * 60 * 1000;

export async function saveMyLocation(coords?: { latitude: number; longitude: number }) {
  try {
    const last = Number(await AsyncStorage.getItem(KEY)) || 0;
    if (Date.now() - last < EVERY_MS) return;
    let c = coords;
    if (!c) {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getLastKnownPositionAsync();
      if (!pos) return;
      c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    }
    const { error } = await supabase.rpc("set_my_location", { lat: c.latitude, lng: c.longitude });
    if (!error) await AsyncStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Best effort
  }
}
