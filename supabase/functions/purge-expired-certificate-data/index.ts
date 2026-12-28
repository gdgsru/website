import { createClient } from 'npm:@supabase/supabase-js@2';

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('method_not_allowed', { status: 405 });
  }
  const expected = Deno.env.get('CRON_SECRET') || '';
  const supplied = req.headers.get('x-cron-secret') || '';
  // Fail closed when CRON_SECRET is missing/empty and compare in constant time
  if (!expected || !supplied || !timingSafeEqual(supplied, expected)) {
    return new Response('forbidden', { status: 403 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: 'server_misconfigured' }, { status: 503 });
  }
  const db = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  // Deletes expired rows in SQL and returns the image paths.
  const { data, error } = await db.rpc('purge_expired_certificate_data');
  if (error) {
    console.error('purge_expired_certificate_data failed:', error.message);
    return Response.json({ error: 'purge_failed' }, { status: 500 });
  }

  const paths = (data ?? []) as string[];
  let removed = 0;
  const failed: string[] = [];
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { error: rmErr } = await db.storage.from('certificate-logos').remove(chunk);
    if (rmErr) {
      console.error('storage remove failed:', rmErr.message, chunk.length);
      failed.push(...chunk);
    } else {
      removed += chunk.length;
    }
  }

  if (failed.length > 0) {
    return Response.json(
      { error: 'partial_storage_cleanup_failed', images_scheduled: paths.length, images_removed: removed, failed_count: failed.length },
      { status: 500 }
    );
  }
  return Response.json({ images_scheduled: paths.length, images_removed: removed });
});
