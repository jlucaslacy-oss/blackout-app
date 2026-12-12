// Counts installs: on the first launch after an install, save one anonymous
// row in public.app_installs (random id, platform, app version). No user data.
// AsyncStorage is wiped on uninstall, so a reinstall counts again, the same
// way Apple counts downloads.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "./supabase";
import { logInstall } from "./funnel";

const KEY = "danzo.install_id";

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function registerInstall() {
  try {
    if (await AsyncStorage.getItem(KEY)) return;
    const id = uuid();
    const { error } = await supabase.from("app_installs").insert({
      install_id: id,
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? null,
    });
    if (error) return;
    await AsyncStorage.setItem(KEY, id);
    logInstall("first_open");
  } catch {
    // retry on next launch
  }
}
