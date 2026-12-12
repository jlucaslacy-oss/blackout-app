import { label, type Answers } from "./answers";
import { supabase } from "./supabase";

// "Setting up your Danzo" + "Your Danzo is ready." (1.0.21), right after the
// last question. Switch: public.app_config onboarding_ready = on. Off, missing
// or no signal = the 1.0.20 onboarding (/week).
const DANZO = "d4a2f0e0-0000-4000-8000-000000000001";
const DALLAS = { lat: 32.7767, lng: -96.797 };
const WEEK_MS = 7 * 24 * 3600 * 1000;

let on: boolean | null = null;
let asking: Promise<void> | null = null;

// Whatever happens, an answer in ms (null = too late or it failed)
export function within<T>(p: PromiseLike<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    Promise.resolve(p).then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

// Asked when the questions open, so it's known by the end. A failed try can be
// made again.
export function loadSetupSwitch(): Promise<void> {
  if (on !== null) return Promise.resolve();
  if (!asking) {
    asking = (async () => {
      const r = await within(supabase.from("app_config").select("value").eq("key", "onboarding_ready").maybeSingle(), 4000);
      if (r && !r.error) on = r.data?.value === "on";
      asking = null;
    })();
  }
  return asking;
}

export const afterQuestions = (): "/ready" | "/week" => (on === true ? "/ready" : "/week");

// What they just answered, kept in memory so the lines show right away
let answered: Answers | null = null;
export const keepAnswers = (a: Answers) => {
  answered = a;
};
export const justAnswered = () => answered;

export const words = (ids: string[], max: number) => ids.slice(0, max).map((id) => label(id).toLowerCase());

// How many real people share 2+ interests. Only a total, 10 or more, or null.
export async function peopleSharing(): Promise<number | null> {
  const r = await within(supabase.rpc("people_sharing_interests"), 2000);
  const n = r && !r.error ? r.data : null;
  return typeof n === "number" && n >= 10 ? n : null;
}

export type Plan = { id: string; name: string; starts_at: string | null; adults: boolean };

// 21 on the day of the event, only if their own birthdate says so
function is21On(birthdate: string | null | undefined, when: number) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthdate ?? "");
  if (!m) return false;
  const d = new Date(when);
  const day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return day - (Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3])) >= 210000;
}

async function myBirthdate(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) return null;
  const r = await supabase.from("profile_private").select("birthdate").eq("id", id).maybeSingle();
  return r.error ? null : ((r.data?.birthdate as string | null) ?? null);
}

// The next event by the danzo account this week (never anyone else's). 21+
// events only for people we know are 21; not sure = not shown.
export async function nextPlan(): Promise<Plan | null> {
  const [r, birthdate] = await Promise.all([
    within(supabase.rpc("nearby_pedas", { user_lat: DALLAS.lat, user_lng: DALLAS.lng, radius_km: 60 }), 2000),
    within(myBirthdate(), 2000),
  ]);
  if (!r || r.error || !Array.isArray(r.data)) return null;
  const now = Date.now();
  const at = (e: any) => (e.starts_at ? new Date(e.starts_at).getTime() : now);
  const adults = (e: any) => /21\s*\+/.test(`${e.name ?? ""} ${e.address ?? ""}`);
  const list = (r.data as any[])
    .filter((e) => e.created_by === DANZO && !e.is_private)
    .filter((e) => new Date(e.expires_at).getTime() > now && at(e) < now + WEEK_MS)
    .filter((e) => !adults(e) || is21On(birthdate, at(e)))
    .sort((a, b) => at(a) - at(b));
  return list[0] ? { id: list[0].id, name: list[0].name, starts_at: list[0].starts_at, adults: adults(list[0]) } : null;
}
