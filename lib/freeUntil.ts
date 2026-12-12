import { useEffect, useState } from "react";
import { lang, locale } from "./i18n";
import { supabase } from "./supabase";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Accounts created before Dec 18 2026 use Danzo free until Jun 18 2027
// (public.my_free_until, app_config early_free). James, Dec 7.
// Returns the date already written for the screen ("June 18" / "18 de junio"),
// or null when it doesn't apply or couldn't be read.
export function useFreeUntil(): string | null {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    supabase.rpc("my_free_until").then(
      ({ data, error }) => {
        if (cancelled || error || typeof data !== "string") return;
        const t = new Date(data).getTime();
        if (isNaN(t) || t <= Date.now()) return;
        // The end is midnight in Dallas (UTC-6): read the date there, so it
        // never shows as the 17th in other time zones
        const d = new Date(t - 6 * 3600_000);
        const m = d.getUTCMonth();
        const day = d.getUTCDate();
        setLabel(
          lang === "es" ? `${day} de ${MONTHS_ES[m]}`
          : lang === "en" ? `${MONTHS_EN[m]} ${day}`
          : new Date(Date.UTC(2000, m, day, 12)).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" })
        );
      },
      () => {}
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return label;
}
