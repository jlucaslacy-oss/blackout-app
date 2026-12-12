import { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { Text, TextInput } from "../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import { supabase } from "../lib/supabase";
import { askForReviewSoon } from "../lib/review";
import { PROFILE_COLUMNS, myHiddenPeople } from "../lib/profilePrivacy";
import { Profile } from "../lib/types";
import { notify } from "../lib/notifications";
import Avatar from "../components/Avatar";
import { colors, spacing, fonts, radii } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import {
  RecentUser,
  getRecentSearches,
  getRecentUsers,
  addRecentSearch,
  removeRecentSearch,
  removeRecentUser,
  clearRecents,
} from "../lib/recents";

import { a11y } from "../lib/a11y";
import { goBack } from "../lib/nav";
const t = defineStrings({
  en: {
    error: "Oops",
    acceptFailed: "Couldn't accept the request. Try again.",
    declineFailed: "Couldn't decline the request. Try again.",
    people: "People",
    searchPlaceholder: "Search people...",
    noResults: "No one found",
    pendingRequests: "Follow requests ({count})",
    noRequests: "No follow requests",
    findPeople: "Find people to follow",
    followBack: "Follow back",
    following: "Following",
    requested: "Requested",
    accepted: "Accepted",
    followFailed: "Couldn't send the request. Try again.",
    recentSearches: "Recent searches",
    fromParties: "From your events",
    atParty: "At {name}",
    sharedParties: "{n} events together",
    follow: "Follow",
    recentlyViewed: "Recently viewed",
    clearAll: "Clear all",
    suggested: "Suggested for you",
    newOnDanzo: "New on Danzo",
  },
  es: {
    error: "Ups",
    acceptFailed: "No se pudo aceptar la solicitud. Intenta de nuevo.",
    declineFailed: "No se pudo rechazar la solicitud. Intenta de nuevo.",
    people: "Gente",
    searchPlaceholder: "Buscar gente...",
    noResults: "No encontramos a nadie",
    pendingRequests: "Solicitudes pendientes ({count})",
    noRequests: "No tienes solicitudes",
    findPeople: "Busca gente para seguir",
    followBack: "Seguir también",
    following: "Siguiendo",
    requested: "Solicitado",
    accepted: "Aceptado",
    followFailed: "No se pudo enviar la solicitud. Intenta de nuevo.",
    recentSearches: "Búsquedas recientes",
    fromParties: "De tus eventos",
    atParty: "En {name}",
    sharedParties: "{n} eventos juntos",
    follow: "Seguir",
    recentlyViewed: "Vistos recientemente",
    clearAll: "Borrar todo",
    suggested: "Sugerencias para ti",
    newOnDanzo: "Nuevo en Danzo",
  },
  de: {
    error: "Hoppla",
    acceptFailed: "Die Anfrage konnte nicht angenommen werden. Versuch es noch mal.",
    declineFailed: "Die Anfrage konnte nicht abgelehnt werden. Versuch es noch mal.",
    people: "Leute",
    searchPlaceholder: "Leute suchen...",
    noResults: "Niemand gefunden",
    pendingRequests: "Folgeanfragen ({count})",
    noRequests: "Keine Folgeanfragen",
    findPeople: "Finde Leute zum Folgen",
    followBack: "Zurückfolgen",
    following: "Folge ich",
    requested: "Angefragt",
    accepted: "Angenommen",
    followFailed: "Die Anfrage konnte nicht gesendet werden. Versuch es noch mal.",
    recentSearches: "Letzte Suchen",
    fromParties: "Von deinen Events",
    atParty: "Bei {name}",
    sharedParties: "{n} gemeinsame Events",
    follow: "Folgen",
    recentlyViewed: "Zuletzt angesehen",
    clearAll: "Alle löschen",
    suggested: "Vorschläge für dich",
    newOnDanzo: "Neu bei Danzo",
  },
  fr: {
    error: "Oups",
    acceptFailed: "Impossible d'accepter la demande. Réessaie.",
    declineFailed: "Impossible de refuser la demande. Réessaie.",
    people: "Personnes",
    searchPlaceholder: "Rechercher des personnes...",
    noResults: "Aucun résultat",
    pendingRequests: "Demandes d'abonnement ({count})",
    noRequests: "Aucune demande d'abonnement",
    findPeople: "Trouve des personnes à suivre",
    followBack: "Suivre en retour",
    following: "Suivi",
    requested: "Demandé",
    accepted: "Acceptée",
    followFailed: "Impossible d'envoyer la demande. Réessaie.",
    recentSearches: "Recherches récentes",
    fromParties: "De tes événements",
    atParty: "À {name}",
    sharedParties: "{n} événements ensemble",
    follow: "Suivre",
    recentlyViewed: "Vus récemment",
    clearAll: "Tout effacer",
    suggested: "Suggestions pour toi",
    newOnDanzo: "Nouveau sur Danzo",
  },
  it: {
    error: "Ops",
    acceptFailed: "Impossibile accettare la richiesta. Riprova.",
    declineFailed: "Impossibile rifiutare la richiesta. Riprova.",
    people: "Persone",
    searchPlaceholder: "Cerca persone...",
    noResults: "Nessuno trovato",
    pendingRequests: "Richieste di follow ({count})",
    noRequests: "Nessuna richiesta di follow",
    findPeople: "Trova persone da seguire",
    followBack: "Segui anche tu",
    following: "Segui già",
    requested: "Richiesto",
    accepted: "Accettata",
    followFailed: "Impossibile inviare la richiesta. Riprova.",
    recentSearches: "Ricerche recenti",
    fromParties: "Dai tuoi eventi",
    atParty: "A {name}",
    sharedParties: "{n} eventi insieme",
    follow: "Segui",
    recentlyViewed: "Visti di recente",
    clearAll: "Cancella tutto",
    suggested: "Suggeriti per te",
    newOnDanzo: "Nuovo su Danzo",
  },
  pt: {
    error: "Ups",
    acceptFailed: "Não foi possível aceitar o pedido. Tenta de novo.",
    declineFailed: "Não foi possível recusar o pedido. Tenta de novo.",
    people: "Pessoas",
    searchPlaceholder: "Procurar pessoas...",
    noResults: "Não encontrámos ninguém",
    pendingRequests: "Pedidos para seguir ({count})",
    noRequests: "Não tens pedidos para seguir",
    findPeople: "Encontra pessoas para seguir",
    followBack: "Seguir também",
    following: "A seguir",
    requested: "Pedido",
    accepted: "Aceite",
    followFailed: "Não foi possível enviar o pedido. Tenta de novo.",
    recentSearches: "Pesquisas recentes",
    fromParties: "Dos teus eventos",
    atParty: "Em {name}",
    sharedParties: "{n} eventos juntos",
    follow: "Seguir",
    recentlyViewed: "Vistos recentemente",
    clearAll: "Limpar tudo",
    suggested: "Sugestões para ti",
    newOnDanzo: "Novo no Danzo",
  },
});

const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };
const SEARCH_DEBOUNCE_MS = 300;

interface FollowRequest {
  id: string;
  follower_id: string;
  status: string;
  profiles: Profile;
}

interface SearchResult {
  id: string;
  username: string;
  avatar_url: string | null;
}

type PartyPerson = {
  id: string;
  username: string;
  avatar_url: string | null;
  peda_name: string | null;
  shared: number;
};

export default function FollowRequestsScreen() {
  const router = useRouter();
  const [requests, setRequests] = useState<FollowRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchSettled, setSearchSettled] = useState(false);
  const [myId, setMyId] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestQueryRef = useRef("");
  // Requests accepted in this visit stay listed so you can follow back
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(new Set());
  // My own follow status toward people in the list ("pending" | "accepted")
  const [myFollowing, setMyFollowing] = useState<Record<string, string>>({});
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  // People you were at a party with and don't follow yet
  const [partyPeople, setPartyPeople] = useState<PartyPerson[]>([]);
  // Newest people you don't follow yet, so the screen is never empty
  const [suggested, setSuggested] = useState<(SearchResult & { bio: string | null })[]>([]);

  const loadSuggested = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: mine }, { data: profs }] = await Promise.all([
      supabase.from("follows").select("following_id").eq("follower_id", user.id),
      supabase
        .from("profiles")
        .select("id, username, avatar_url, bio")
        .neq("id", user.id)
        .eq("onboarding_completed", true)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);
    const skip = new Set([
      ...(mine ?? []).map((f: any) => f.following_id as string),
      ...(await myHiddenPeople(user.id)),
    ]);
    setSuggested(((profs ?? []) as any[]).filter((p) => !skip.has(p.id)).slice(0, 10));
  }, []);

  const loadRecents = useCallback(async () => {
    const [searches, users] = await Promise.all([getRecentSearches(), getRecentUsers()]);
    setRecentSearches(searches);
    setRecentUsers(users);
  }, []);

  const loadPartyPeople = useCallback(async () => {
    const { data, error } = await supabase.rpc("people_from_my_parties");
    if (!error && data) setPartyPeople(data as PartyPerson[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecents();
      loadPartyPeople();
      loadSuggested();
    }, [loadRecents, loadPartyPeople, loadSuggested])
  );

  const fetchRequests = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setMyId(user.id);

    const { data } = await supabase
      .from("follows")
      .select(`id, follower_id, status, profiles:follower_id(${PROFILE_COLUMNS})`)
      .eq("following_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (data) setRequests(data as unknown as FollowRequest[]);
    const { data: mine } = await supabase
      .from("follows")
      .select("following_id, status")
      .eq("follower_id", user.id);
    const map: Record<string, string> = {};
    for (const row of mine ?? []) map[(row as any).following_id] = (row as any).status;
    setMyFollowing(map);
  }, []);

  useEffect(() => {
    fetchRequests();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [fetchRequests]);

  async function acceptRequest(followId: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const request = requests.find((r) => r.id === followId);
    setAcceptedIds((prev) => new Set(prev).add(followId));
    const { error } = await supabase
      .from("follows")
      .update({ status: "accepted" })
      .eq("id", followId);
    if (error) {
      setAcceptedIds((prev) => {
        const next = new Set(prev);
        next.delete(followId);
        return next;
      });
      Alert.alert(t("error"), t("acceptFailed"));
      return;
    }
    if (request) {
      notify(request.follower_id, "follow_accepted");
    }
    askForReviewSoon("follow_accept");
  }

  async function followBack(userId: string) {
    if (!myId || myFollowing[userId]) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMyFollowing((prev) => ({ ...prev, [userId]: "pending" }));
    const { error } = await supabase
      .from("follows")
      .insert({ follower_id: myId, following_id: userId });
    if (error && error.code !== "23505") {
      setMyFollowing((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      Alert.alert(t("error"), t("followFailed"));
      return;
    }
    if (!error) notify(userId, "follow_request");
  }

  function openSearchResult(userId: string) {
    addRecentSearch(searchQuery);
    router.push(`/user/${userId}`);
  }

  async function removeSearch(q: string) {
    await removeRecentSearch(q);
    loadRecents();
  }

  async function removeUser(id: string) {
    await removeRecentUser(id);
    loadRecents();
  }

  async function clearAllRecents() {
    await clearRecents();
    loadRecents();
  }

  async function declineRequest(followId: string) {
    const prevRequests = requests;
    setRequests((prev) => prev.filter((r) => r.id !== followId));
    // Delete instead of marking "declined": a leftover row would block the
    // unique (follower_id, following_id) pair and they could never ask again.
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("id", followId);
    if (error) {
      setRequests(prevRequests);
      Alert.alert(t("error"), t("declineFailed"));
    }
  }

  function onChangeSearch(query: string) {
    setSearchQuery(query);
    latestQueryRef.current = query;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      setSearchSettled(false);
      return;
    }

    setSearching(true);
    setSearchSettled(false);
    debounceRef.current = setTimeout(() => {
      runSearch(query);
    }, SEARCH_DEBOUNCE_MS);
  }

  async function runSearch(query: string) {
    let request = supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .ilike("username", `%${query.trim()}%`)
      .limit(20);
    if (myId) request = request.neq("id", myId);
    const [{ data }, hidden] = await Promise.all([request, myId ? myHiddenPeople(myId) : Promise.resolve([] as string[])]);
    // Guard against stale out-of-order responses
    if (latestQueryRef.current !== query) return;
    // Blocked either way, or they declined my request: they stay out of search
    const skip = new Set(hidden);
    setSearchResults(((data as SearchResult[]) ?? []).filter((r) => !skip.has(r.id)));
    setSearching(false);
    setSearchSettled(true);
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("back")}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t("people")}</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textDim} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={onChangeSearch}
          placeholder={t("searchPlaceholder")}
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching && (
          <ActivityIndicator size="small" color={colors.textDim} />
        )}
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              if (debounceRef.current) clearTimeout(debounceRef.current);
              latestQueryRef.current = "";
              setSearchQuery("");
              setSearchResults([]);
              setSearching(false);
              setSearchSettled(false);
            }}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a11y("clear")}
          >
            <Ionicons name="close-circle" size={18} color={colors.textDim} />
          </TouchableOpacity>
        )}
      </View>

      {searchQuery.trim().length >= 2 ? (
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.userRow}
              onPress={() => openSearchResult(item.id)}
            >
              <Avatar
                username={item.username}
                avatarUrl={item.avatar_url}
                size="md"
              />
              <Text style={styles.userRowName}>{item.username}</Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textDim}
              />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            !searching && searchSettled ? (
              <Text style={styles.emptyText}>{t("noResults")}</Text>
            ) : null
          }
        />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled">
          {requests.length > 0 && (
            <Text style={styles.sectionTitle}>
              {t("pendingRequests", {
                count: requests.filter((r) => !acceptedIds.has(r.id)).length,
              })}
            </Text>
          )}
          {requests.map((item) => {
            const isAccepted = acceptedIds.has(item.id);
            const mine = myFollowing[item.follower_id];
            return (
              <View key={item.id} style={styles.requestRow}>
                <TouchableOpacity
                  style={styles.requestUser}
                  onPress={() => router.push(`/user/${item.follower_id}`)}
                >
                  <Avatar
                    username={item.profiles?.username ?? "?"}
                    avatarUrl={item.profiles?.avatar_url}
                    size="md"
                  />
                  <Text style={styles.userRowName}>{item.profiles?.username}</Text>
                </TouchableOpacity>
                {isAccepted ? (
                  mine ? (
                    <View style={styles.pillOutline}>
                      <Text style={styles.pillOutlineText}>
                        {mine === "accepted" ? t("following") : t("requested")}
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.pill}
                      onPress={() => followBack(item.follower_id)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.pillText}>{t("followBack")}</Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <View style={styles.requestActions}>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => acceptRequest(item.id)}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("accept")}
                    >
                      <Ionicons name="checkmark" size={22} color={colors.background} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      onPress={() => declineRequest(item.id)}
                      accessibilityRole="button"
                      accessibilityLabel={a11y("close")}
                    >
                      <Ionicons name="close" size={22} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}

          {partyPeople.length > 0 && (
            <Text style={styles.sectionTitle}>{t("fromParties")}</Text>
          )}
          {partyPeople.map((u) => {
            const mine = myFollowing[u.id];
            return (
              <View key={`p-${u.id}`} style={styles.requestRow}>
                <TouchableOpacity
                  style={styles.requestUser}
                  onPress={() => router.push(`/user/${u.id}`)}
                >
                  <Avatar username={u.username} avatarUrl={u.avatar_url} size="md" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userRowName} numberOfLines={1}>{u.username}</Text>
                    <Text style={styles.partySub} numberOfLines={1}>
                      {u.shared > 1
                        ? t("sharedParties", { n: u.shared })
                        : t("atParty", { name: u.peda_name ?? "" })}
                    </Text>
                  </View>
                </TouchableOpacity>
                {mine ? (
                  <View style={styles.pillOutline}>
                    <Text style={styles.pillOutlineText}>
                      {mine === "accepted" ? t("following") : t("requested")}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.pill}
                    onPress={() => followBack(u.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.pillText}>{t("follow")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}

          {(recentSearches.length > 0 || recentUsers.length > 0) && (
            <View style={styles.recentHeader}>
              <Text style={[styles.sectionTitle, styles.recentHeaderTitle]}>
                {recentSearches.length > 0 ? t("recentSearches") : t("recentlyViewed")}
              </Text>
              <TouchableOpacity onPress={clearAllRecents} hitSlop={HIT_SLOP}>
                <Text style={styles.clearAll}>{t("clearAll")}</Text>
              </TouchableOpacity>
            </View>
          )}
          {recentSearches.map((q) => (
            <View key={`s-${q}`} style={styles.userRow}>
              <TouchableOpacity
                style={styles.recentTap}
                onPress={() => onChangeSearch(q)}
              >
                <View style={styles.recentIcon}>
                  <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
                </View>
                <Text style={styles.userRowName}>{q}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => removeSearch(q)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("close")}>
                <Ionicons name="close" size={18} color={colors.textDim} />
              </TouchableOpacity>
            </View>
          ))}
          {recentSearches.length > 0 && recentUsers.length > 0 && (
            <Text style={styles.sectionTitle}>{t("recentlyViewed")}</Text>
          )}
          {recentUsers.map((u) => (
            <View key={`u-${u.id}`} style={styles.userRow}>
              <TouchableOpacity
                style={styles.recentTap}
                onPress={() => router.push(`/user/${u.id}`)}
              >
                <Avatar username={u.username} avatarUrl={u.avatar_url} size="md" />
                <Text style={styles.userRowName}>{u.username}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => removeUser(u.id)} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={a11y("close")}>
                <Ionicons name="close" size={18} color={colors.textDim} />
              </TouchableOpacity>
            </View>
          ))}

          {suggested.filter((u) => !partyPeople.some((p) => p.id === u.id)).length > 0 && (
            <Text style={styles.sectionTitle}>{t("suggested")}</Text>
          )}
          {suggested
            .filter((u) => !partyPeople.some((p) => p.id === u.id))
            .map((u) => {
              const mine = myFollowing[u.id];
              return (
                <View key={`g-${u.id}`} style={styles.requestRow}>
                  <TouchableOpacity
                    style={styles.requestUser}
                    onPress={() => router.push(`/user/${u.id}`)}
                  >
                    <Avatar username={u.username} avatarUrl={u.avatar_url} size="md" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.userRowName} numberOfLines={1}>{u.username}</Text>
                      <Text style={styles.partySub} numberOfLines={1}>
                        {u.bio || t("newOnDanzo")}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {mine ? (
                    <View style={styles.pillOutline}>
                      <Text style={styles.pillOutlineText}>
                        {mine === "accepted" ? t("following") : t("requested")}
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.pill}
                      onPress={() => followBack(u.id)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.pillText}>{t("follow")}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}

          {requests.length === 0 && partyPeople.length === 0 && suggested.length === 0 && recentSearches.length === 0 && recentUsers.length === 0 && (
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={48} color={colors.textDimmer} />
              <Text style={styles.emptyTitle}>{t("noRequests")}</Text>
              <Text style={styles.emptySubtext}>{t("findPeople")}</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  title: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "700",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: fonts.small,
    paddingVertical: spacing.md,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    fontWeight: "600",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
    minHeight: 44,
  },
  partySub: {
    color: colors.textMuted,
    fontSize: fonts.caption,
    marginTop: 2,
  },
  userRowName: {
    color: colors.text,
    fontSize: fonts.body,
    fontWeight: "600",
    flex: 1,
  },
  requestRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  requestUser: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    flex: 1,
  },
  requestActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  acceptBtn: {
    backgroundColor: colors.accent,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  declineBtn: {
    backgroundColor: colors.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  pill: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: 4,
    minHeight: 36,
    justifyContent: "center",
  },
  pillText: {
    color: colors.background,
    fontSize: fonts.small,
    fontWeight: "800",
  },
  pillOutline: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: 4,
    minHeight: 36,
    justifyContent: "center",
  },
  pillOutlineText: {
    color: colors.textDim,
    fontSize: fonts.small,
    fontWeight: "700",
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: spacing.lg,
  },
  recentHeaderTitle: {
    flex: 1,
  },
  clearAll: {
    color: colors.textSecondary,
    fontSize: fonts.caption,
    fontWeight: "700",
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  recentTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  recentIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    alignItems: "center",
    paddingTop: 80,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.textDim,
    fontSize: fonts.body,
    fontWeight: "600",
  },
  emptySubtext: {
    color: colors.textDimmer,
    fontSize: fonts.small,
  },
  emptyText: {
    color: colors.textDim,
    fontSize: fonts.small,
    textAlign: "center",
    marginTop: spacing.xxl,
  },
});
