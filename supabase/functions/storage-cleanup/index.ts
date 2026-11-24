// Removes the files queued in public.storage_delete_queue with the Storage API.
// Runs from pg_cron. It takes no input and can only process what the database
// already queued, so calling it early has no effect beyond running sooner.
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const BATCH = 100;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data, error } = await sb.rpc("claim_storage_deletions", { p_limit: BATCH });
  if (error) {
    console.error("claim failed", error.message);
    return Response.json({ ok: false }, { status: 500 });
  }

  const byBucket = new Map<string, string[]>();
  for (const row of (data ?? []) as { bucket: string; path: string }[]) {
    byBucket.set(row.bucket, [...(byBucket.get(row.bucket) ?? []), row.path]);
  }

  let removed = 0;
  let failed = 0;
  for (const [bucket, paths] of byBucket) {
    const { error: removeError } = await sb.storage.from(bucket).remove(paths);
    const { error: finishError } = await sb.rpc("finish_storage_deletions", {
      p_bucket: bucket,
      p_paths: paths,
      p_error: removeError?.message ?? null,
    });
    if (finishError) console.error("finish failed", bucket, finishError.message);
    if (removeError) {
      console.error("remove failed", bucket, removeError.message);
      failed += paths.length;
    } else {
      removed += paths.length;
    }
  }

  return Response.json({ ok: failed === 0, removed, failed });
});
