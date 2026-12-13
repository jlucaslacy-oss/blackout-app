import { useEffect } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors } from "../components/theme";
import { supabase } from "../lib/supabase";
import { savePendingEvent } from "../lib/shareEvent";

// blackout://e?id=EVENT (from a shared event's page, docs/e): keep the event,
// then carry on. The map opens it as soon as it's on screen, so someone who
// just installed lands on it right after signing up.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SharedEventLink() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  useEffect(() => {
    (async () => {
      if (typeof id === "string" && UUID.test(id)) {
        const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
        await savePendingEvent(id.toLowerCase(), !data.session);
      }
      router.replace("/");
    })();
  }, [id, router]);
  return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
}
