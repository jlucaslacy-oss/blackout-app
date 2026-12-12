import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { supabase } from "./supabase";
import { defineStrings } from "./i18n";
import { publishApplicationPhotos } from "./profilePhotos";

// Founding Class: who can take part. The server enforces it
// (supabase-founding-class.sql); the app only decides what to show.
export type MemberStatus = "approved" | "pending" | "rejected" | "paused";

type MemberState = {
  status: MemberStatus;
  hasApplication: boolean;
  queuePriority: boolean;
  reapplyAfter: string | null;
  gateEnabled: boolean;
  isReviewer: boolean;
  isDemo: boolean;
  // Danzo+ for everyone: the paywall applies to this person, and whether
  // they have access (paid, or exempt)
  paywall: boolean;
  hasAccess: boolean;
  // Answered the profile questions (interests, who they want to meet...)
  answered: boolean;
  // Never pays (danzo, James, App Review demo)
  exempt: boolean;
};

type Ctx = MemberState & {
  loaded: boolean;
  canParticipate: boolean;
  // Has to fill in the application before using the app
  needsApplication: boolean;
  canReapply: boolean;
  needsQuestions: boolean;
  needsPaywall: boolean;
  refresh: () => Promise<void>;
  // App Review demo account only: switch between member and applicant
  setDemoApplicant: (on: boolean) => Promise<void>;
};

const APPROVED: MemberState = {
  status: "approved",
  hasApplication: false,
  queuePriority: false,
  reapplyAfter: null,
  gateEnabled: false,
  isReviewer: false,
  isDemo: false,
  paywall: false,
  hasAccess: true,
  answered: true,
  exempt: false,
};

const MembershipContext = createContext<Ctx>({
  ...APPROVED,
  loaded: false,
  canParticipate: true,
  needsApplication: false,
  canReapply: false,
  needsQuestions: false,
  needsPaywall: false,
  refresh: async () => {},
  setDemoApplicant: async () => {},
});

export function useMembership() {
  return useContext(MembershipContext);
}

export function MembershipProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<MemberState>(APPROVED);
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    if (!userId) {
      setState(APPROVED);
      setLoadedFor(null);
      return;
    }
    const [{ data, error }, access] = await Promise.all([
      supabase.rpc("my_member_state"),
      supabase.rpc("my_access"),
    ]);
    const row = (Array.isArray(data) ? data[0] : data) as any;
    const acc = (Array.isArray(access.data) ? access.data[0] : access.data) as any;
    // No answer: don't lock anyone out, the server still enforces the rules
    if (!error && row) {
      setState({
        status: row.status,
        hasApplication: !!row.has_application,
        queuePriority: !!row.queue_priority,
        reapplyAfter: row.reapply_after ?? null,
        gateEnabled: !!row.gate_enabled,
        isReviewer: !!row.is_reviewer,
        isDemo: !!row.is_demo,
        paywall: !access.error && acc ? !!acc.paywall : false,
        hasAccess: !access.error && acc ? !!acc.has_access : true,
        answered: !access.error && acc ? !!acc.answered : true,
        exempt: !access.error && acc ? !!acc.exempt : false,
      });
    } else if (error) {
      setState((cur) => cur);
    }
    setLoadedFor(userId);
  }, [userId]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  // Newly approved: their application photos go to their profile
  useEffect(() => {
    if (userId && loadedFor === userId && state.status === "approved" && state.hasAccess && state.gateEnabled) {
      publishApplicationPhotos();
    }
  }, [userId, loadedFor, state.status, state.gateEnabled]);

  const setDemoApplicant = useCallback(
    async (on: boolean) => {
      await supabase.rpc("demo_set_applicant", { p_on: on });
      await refresh();
    },
    [refresh]
  );

  const value = useMemo<Ctx>(() => {
    const canReapply =
      state.status === "rejected" &&
      !!state.reapplyAfter &&
      new Date(state.reapplyAfter).getTime() <= Date.now();
    return {
      ...state,
      loaded: loadedFor === userId,
      canParticipate: state.status === "approved" && state.hasAccess,
      needsApplication: state.status === "pending" && !state.hasApplication,
      canReapply,
      needsQuestions: !state.answered,
      needsPaywall: state.paywall && !state.hasAccess,
      refresh,
      setDemoApplicant,
    };
  }, [state, loadedFor, userId, refresh, setDemoApplicant]);

  return <MembershipContext.Provider value={value}>{children}</MembershipContext.Provider>;
}

export const PLACE_IDS = [
  "deep_ellum",
  "uptown",
  "greenville",
  "knox_henderson",
  "bishop_arts",
  "downtown",
  "design_district",
  "plano_frisco",
  "other",
] as const;

const placeNames = defineStrings({
  en: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Somewhere else",
  },
  es: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Otro lugar",
  },
  de: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Woanders",
  },
  fr: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Ailleurs",
  },
  it: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Altrove",
  },
  pt: {
    deep_ellum: "Deep Ellum",
    uptown: "Uptown",
    greenville: "Lower Greenville",
    knox_henderson: "Knox-Henderson",
    bishop_arts: "Bishop Arts",
    downtown: "Downtown",
    design_district: "Design District",
    plano_frisco: "Plano / Frisco",
    other: "Outro sítio",
  },
});

export function placeLabel(id: string) {
  return (PLACE_IDS as readonly string[]).includes(id) ? placeNames(id as (typeof PLACE_IDS)[number]) : id;
}
