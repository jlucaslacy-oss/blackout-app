// App Store Server Notifications v2 for Danzo+.
//
// Apple calls this URL on every subscription event (purchase, renewal,
// auto-renew turned off, expiry, refund...). We check Apple's signature,
// save the event in plus_events (payment funnel history) and keep
// plus_status up to date even if the person never reopens the app.
//
// Set in App Store Connect > App Information > App Store Server
// Notifications, Version 2, for Production and Sandbox:
//   https://<project>.supabase.co/functions/v1/plus-notify
// Deployed with --no-verify-jwt: Apple sends no Supabase token; the Apple
// signature is the check.

import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import * as x509 from "npm:@peculiar/x509@1.12.3";
import { compactVerify, decodeProtectedHeader } from "npm:jose@5.9.6";

const BUNDLE_ID = "com.jlucaslacy.blackout";
const PRODUCTS = new Set(["danzo_plus_weekly", "danzo_plus_monthly"]);
// SHA-256 of Apple Root CA - G3 (https://www.apple.com/certificateauthority/)
const APPLE_ROOT_G3_SHA256 = "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179";
// Apple marks its StoreKit signing certificates with these extensions
const OID_LEAF = "1.2.840.113635.100.6.11.1";
const OID_INTERMEDIATE = "1.2.840.113635.100.6.2.1";

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function b64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function sha256Hex(data: ArrayBuffer) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyAppleJWS(jws: string, rootSha256 = APPLE_ROOT_G3_SHA256) {
  const header = decodeProtectedHeader(jws);
  const chain = (header.x5c ?? []) as string[];
  if (header.alg !== "ES256" || chain.length !== 3) throw new Error("bad_header");
  const [leaf, intermediate, root] = chain.map((c) => new x509.X509Certificate(b64(c)));

  if ((await sha256Hex(root.rawData)) !== rootSha256) throw new Error("bad_root");
  if (!(await leaf.verify({ publicKey: intermediate.publicKey }))) throw new Error("bad_leaf");
  if (!(await intermediate.verify({ publicKey: root.publicKey }))) throw new Error("bad_intermediate");
  if (rootSha256 === APPLE_ROOT_G3_SHA256) {
    if (!leaf.getExtension(OID_LEAF) || !intermediate.getExtension(OID_INTERMEDIATE)) throw new Error("bad_oids");
  }

  const key = await leaf.publicKey.export({ name: "ECDSA", namedCurve: "P-256" }, ["verify"]);
  const { payload } = await compactVerify(jws, key);
  return JSON.parse(new TextDecoder().decode(payload)) as Record<string, any> & {
    bundleId?: string;
    productId?: string;
    originalTransactionId?: string;
    expiresDate?: number;
    revocationDate?: number;
    appAccountToken?: string;
    environment?: string;
  };
}


const ms = (v?: number) => (v ? new Date(v).toISOString() : null);

// Read a JWS payload WITHOUT checking the signature: only to keep a trace of
// notifications we could not process (never used to grant access).
function peek(jws: string): Record<string, any> {
  try {
    const p = (jws.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = p + "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(new TextDecoder().decode(b64(padded)));
  } catch {
    return {};
  }
}

// Every notification we can't fully process goes to a private table
// (plus_notify_failures) so no payment is ever lost without a trace.
async function logFailure(status: number, reason: string, raw: string) {
  try {
    const outer = peek(raw);
    const d = outer.data ?? {};
    const tx = d.signedTransactionInfo ? peek(String(d.signedTransactionInfo)) : {};
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("plus_notify_failures").insert({
      status,
      reason: reason.slice(0, 200),
      notification_type: outer.notificationType ?? null,
      subtype: outer.subtype ?? null,
      environment: d.environment ?? tx.environment ?? null,
      original_transaction_id: tx.originalTransactionId ?? null,
      product_id: tx.productId ?? null,
      app_account_token: tx.appAccountToken ?? null,
      purchase_date: ms(tx.purchaseDate),
      raw: raw.slice(0, 20000),
    });
  } catch {
    // logging must never change the reply to Apple
  }
}
const SANDBOX_MIN_MS = 24 * 60 * 60 * 1000;
// Events that end access right away
const ENDS = new Set(["REFUND", "REVOKE"]);

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405, { error: "method" });
  let signed = "";
  const body = await req.text().catch(() => "");
  try {
    signed = String(JSON.parse(body)?.signedPayload ?? "");
  } catch {
    await logFailure(400, "bad_body", body);
    return reply(400, { error: "bad_body" });
  }
  if (!signed) {
    await logFailure(400, "bad_body", body);
    return reply(400, { error: "bad_body" });
  }

  let note;
  try {
    note = await verifyAppleJWS(signed);
  } catch (e) {
    await logFailure(400, (e as Error).message || "bad_signature", signed);
    return reply(400, { error: (e as Error).message || "bad_signature" });
  }
  const data = note.data ?? {};
  if (data.bundleId && data.bundleId !== BUNDLE_ID) return reply(200, { ignored: "other_app" });

  let tx: Record<string, any> = {};
  let renewal: Record<string, any> = {};
  try {
    if (data.signedTransactionInfo) tx = await verifyAppleJWS(data.signedTransactionInfo);
    if (data.signedRenewalInfo) renewal = await verifyAppleJWS(data.signedRenewalInfo);
  } catch (e) {
    await logFailure(400, "bad_inner_" + ((e as Error).message || "signature"), signed);
    return reply(400, { error: "bad_inner_" + ((e as Error).message || "signature") });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const otid = tx.originalTransactionId ?? renewal.originalTransactionId ?? null;

  // Who: the app buys with appAccountToken = Danzo user id; else the owner on file
  let userId: string | null = null;
  const token = (tx.appAccountToken ?? renewal.appAccountToken ?? "").toLowerCase();
  if (token) {
    const { data: p } = await admin.from("profiles").select("id").eq("id", token).maybeSingle();
    if (p) userId = p.id;
  }
  if (!userId && otid) {
    const { data: s } = await admin.from("plus_status").select("user_id").eq("original_transaction_id", otid).maybeSingle();
    if (s) userId = s.user_id;
  }

  const { error: insErr } = await admin.from("plus_events").upsert({
    notification_uuid: note.notificationUUID ?? null,
    user_id: userId,
    notification_type: String(note.notificationType ?? "UNKNOWN"),
    subtype: note.subtype ?? null,
    product_id: tx.productId ?? renewal.productId ?? null,
    environment: data.environment ?? tx.environment ?? null,
    original_transaction_id: otid,
    transaction_id: tx.transactionId ?? null,
    purchase_date: ms(tx.purchaseDate),
    expires_date: ms(tx.expiresDate),
    revocation_date: ms(tx.revocationDate),
    auto_renew: renewal.autoRenewStatus == null ? null : renewal.autoRenewStatus === 1,
    signed_date: ms(note.signedDate),
  }, { onConflict: "notification_uuid", ignoreDuplicates: true });
  if (insErr) {
    await logFailure(500, "save_failed: " + (insErr.message ?? ""), signed);
    return reply(500, { error: "save_failed" });
  }
  // A real Danzo+ payment we can't tie to an account: keep it to fix by hand
  if (!userId && tx.productId && PRODUCTS.has(tx.productId)) {
    await logFailure(200, "no_user", signed);
  }

  // Keep access in sync (same rules as plus-verify)
  if (userId && tx.productId && PRODUCTS.has(tx.productId) && tx.expiresDate) {
    const { data: cur } = await admin.from("plus_status").select("plus_until, product_id, original_transaction_id").eq("user_id", userId).maybeSingle();
    // Two plans (1.0.21): a refund of an older period (a week paid before moving
    // to monthly) must not end the period that is still paid
    const paidUntil = cur?.plus_until ? new Date(cur.plus_until).getTime() : 0;
    const older = paidUntil > Date.now() && paidUntil > tx.expiresDate + 60_000;
    let until: string | null;
    if (older && (data.environment ?? tx.environment) !== "Sandbox") {
      until = cur!.plus_until;
    } else if (tx.revocationDate || ENDS.has(String(note.notificationType))) {
      until = null;
    } else {
      const exp = (data.environment ?? tx.environment) === "Sandbox"
        ? Math.max(tx.expiresDate, Date.now() + SANDBOX_MIN_MS)
        : tx.expiresDate;
      until = new Date(exp).toISOString();
      if (cur?.plus_until && new Date(cur.plus_until).getTime() > exp) until = cur.plus_until;
    }
    await admin.from("plus_status").upsert({
      user_id: userId,
      plus_until: until,
      original_transaction_id: older ? cur!.original_transaction_id : otid,
      product_id: older ? cur!.product_id : tx.productId,
      environment: data.environment ?? tx.environment ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
  }
  return reply(200, { ok: true });
});
