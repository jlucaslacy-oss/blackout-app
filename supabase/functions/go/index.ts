// Tracked link: GET /functions/v1/go?s=<source>
// Logs one row in public.link_clicks, then 302s to the App Store with the
// same source as the App Store Connect campaign token (ct), so App Analytics
// can show page views / downloads for that source.
//
// Deploy with --no-verify-jwt (it's opened from Instagram, no auth header).
// Optional secret ASC_PROVIDER_ID (the pt= value from ASC Campaign Generator):
//   supabase secrets set ASC_PROVIDER_ID=123456789 --project-ref eryogltkczyqqbczreum
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const APP_ID = "6781531385";
const BOT = /bot|crawl|spider|facebookexternalhit|meta-external|preview|slurp|curl|wget|python|headless|whatsapp|telegram|discord|slack|twitterbot|skype|imessage/i;

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const source = (url.searchParams.get("s") || "direct").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "direct";

  const pt = Deno.env.get("ASC_PROVIDER_ID");
  const store = new URL(`https://apps.apple.com/us/app/danzo/id${APP_ID}`);
  if (pt) store.searchParams.set("pt", pt);
  store.searchParams.set("ct", source);
  store.searchParams.set("mt", "8");

  const ua = req.headers.get("user-agent") ?? "";
  // Only real people are logged. Bots and link previews are skipped, and an
  // Instagram link (s=ig_*) only counts when opened inside Instagram/Facebook
  // (their in-app browser puts "Instagram" / "FBAN" in the user agent), which
  // also drops Meta's ad-review visits from desktop/emulated phones.
  // Danzo is iPhone-only and the ads target iPhones, so only iPhone/iPad taps
  // count (Meta's ad reviewers open links from Android phones).
  const fromMetaApp = /Instagram|FBAN|FBAV/.test(ua);
  const iOS = /iPhone|iPad|iPod/.test(ua);
  const human = !BOT.test(ua) && iOS && (!source.startsWith("ig_") || fromMetaApp);

  if (req.method === "GET" && human) {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    const day = new Date().toISOString().slice(0, 10);
    try {
      await db.from("link_clicks").insert({
        source,
        ua: ua.slice(0, 300),
        visitor: await sha256(`${ip}|${ua}|${day}`),
        country: req.headers.get("cf-ipcountry"),
        is_bot: false,
      });
    } catch (_) {
      // never block the redirect on logging
    }
  }

  return new Response(null, {
    status: 302,
    headers: { location: store.toString(), "cache-control": "no-store" },
  });
});
