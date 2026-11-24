import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { sendPushToMany } from "./notifications";
import { scalarList } from "./sparks";
import { OFFICIAL_ACCOUNT_ID } from "./hosts";

// "Your friends are out": when you create or join a public party, your
// followers who are within 5 km of it get a push so they can come too.
// Once per party per device, never for private parties. Who's nearby is
// decided on the server (supabase-nearby-alerts.sql); locations never reach
// the app.

type PartyInfo = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  is_private?: boolean | null;
  starts_at?: string | null;
  created_by?: string | null;
};

export async function announceParty(party: PartyInfo, kind: "created" | "joined") {
  try {
    if (party.is_private) return;
    const key = `announced:${party.id}`;
    if (await AsyncStorage.getItem(key)) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: me } = await supabase.from("profiles").select("username").eq("id", user.id).single();
    if (!me?.username) return;

    // Scheduled (host) events say when they start
    const later = party.starts_at && new Date(party.starts_at).getTime() > Date.now() + 10 * 60_000;
    const when = later
      ? new Date(party.starts_at!).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })
      : "";
    // Listed events open before they really start, so nobody is "out" yet
    const official = party.created_by === OFFICIAL_ACCOUNT_ID;
    const title =
      kind === "created"
        ? later
          ? `${me.username} posted an event near you`
          : `${me.username} started a party near you 🎉`
        : later || official
          ? `${me.username} is going to ${party.name}`
          : `${me.username} is out at ${party.name}`;
    const body =
      kind === "created"
        ? later
          ? `${party.name} · ${when}. Tap to see who's going.`
          : `${party.name}. Tap to see who's going.`
        : later
          ? `${when}. It's close to you. Tap to see the event.`
          : official
            ? "It's close to you. Tap to see the event."
            : "It's close to you. Tap to see who's there.";
    const data = { screen: "peda", pedaId: party.id };

    // The server picks the nearby followers and sends the push
    // (supabase-profiles-lockdown-2.sql). Before that SQL runs, use the old RPC.
    const { error: serverErr } = await supabase.rpc("push_nearby_followers", {
      lat: party.lat,
      lng: party.lng,
      title,
      body,
      data,
    });
    if (!serverErr) {
      await AsyncStorage.setItem(key, "1");
      return;
    }
    const { data: tokens, error } = await supabase.rpc("nearby_follower_tokens", {
      lat: party.lat,
      lng: party.lng,
      radius_km: 5,
    });
    // Without the nearby check (backend not updated) nobody is notified
    if (error) return;
    await AsyncStorage.setItem(key, "1");
    const list = scalarList(tokens);
    if (!list.length) return;
    await sendPushToMany(list, title, body, data);
  } catch {
    // Best effort: never block joining a party
  }
}
