// Danzo+ purchase check.
//
// The app sends the signed transaction StoreKit 2 gives it (a JWS). We check
// that Apple signed it (certificate chain up to Apple Root CA - G3), that it's
// our app and our product, then save until when the person has Danzo+ in
// plus_status. This is the only place that can give someone Danzo+.
//
// No secrets needed: SUPABASE_URL, SUPABASE_ANON_KEY and
// SUPABASE_SERVICE_ROLE_KEY are already set in every Supabase Edge Function.
//
// Deploy: Supabase > Edge Functions > Deploy a new function > Via editor,
// name it "plus-verify", paste this file, Deploy. (Keep "Verify JWT" on.)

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

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

function b64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function sha256Hex(data: ArrayBuffer) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyAppleJWS(jws: string, rootSha256 = APPLE_ROOT_G3_SHA256) {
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
  return JSON.parse(new TextDecoder().decode(payload)) as {
    bundleId?: string;
    productId?: string;
    originalTransactionId?: string;
    expiresDate?: number;
    revocationDate?: number;
    appAccountToken?: string;
    environment?: string;
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return reply(401, { error: "signed_out" });

  let jws = "";
  try {
    jws = String((await req.json())?.jws ?? "");
  } catch {
    return reply(400, { error: "bad_body" });
  }
  if (!jws) return reply(400, { error: "bad_body" });

  let tx;
  try {
    tx = await verifyAppleJWS(jws);
  } catch (e) {
    return reply(400, { error: (e as Error).message || "bad_signature" });
  }
  if (tx.bundleId !== BUNDLE_ID || !tx.productId || !PRODUCTS.has(tx.productId)) return reply(400, { error: "wrong_product" });
  if (!tx.originalTransactionId || !tx.expiresDate) return reply(400, { error: "bad_transaction" });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // The app sets appAccountToken = the Danzo user id when it buys. Another
  // account's purchase is refused while that account exists; if it was deleted,
  // the person who paid can use it from their new account (below, one account
  // at a time: original_transaction_id is unique). Any doubt = refused.
  const bought = (tx.appAccountToken ?? "").toLowerCase();
  if (bought && bought !== user.id.toLowerCase()) {
    const { data: buyer, error: buyerErr } = await admin.from("profiles").select("id").eq("id", bought).maybeSingle();
    if (buyerErr) return reply(500, { error: "lookup_failed" });
    if (buyer) return reply(409, { error: "other_account" });
  }

  const { data: owner, error: ownerErr } = await admin
    .from("plus_status")
    .select("user_id")
    .eq("original_transaction_id", tx.originalTransactionId)
    .maybeSingle();
  if (ownerErr) return reply(500, { error: "lookup_failed" });
  if (owner && owner.user_id !== user.id) return reply(409, { error: "other_account" });

  const { data: current } = await admin.from("plus_status").select("plus_until").eq("user_id", user.id).maybeSingle();
  // Sandbox (App Review, TestFlight): a weekly plan renews every 3 minutes and
  // stops after ~12 renewals, which would drop a reviewer back to the paywall
  // mid-review. Sandbox purchases last at least 24 hours instead.
  const SANDBOX_MIN_MS = 24 * 60 * 60 * 1000;
  const expires = tx.environment === "Sandbox"
    ? Math.max(tx.expiresDate, Date.now() + SANDBOX_MIN_MS)
    : tx.expiresDate;
  let until: string | null = new Date(expires).toISOString();
  if (tx.revocationDate) until = null;
  // An older receipt never shortens it
  else if (current?.plus_until && new Date(current.plus_until).getTime() > expires) until = current.plus_until;

  const { error } = await admin.from("plus_status").upsert({
    user_id: user.id,
    plus_until: until,
    original_transaction_id: tx.originalTransactionId,
    product_id: tx.productId,
    environment: tx.environment ?? null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) return reply(500, { error: "save_failed" });

  return reply(200, { plus_until: until });
});
