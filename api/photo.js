// GET /api/photo?f=<file>: a menu photo uploaded from the dashboard (Inventory › Details), served from this
// site's own domain. Photos live in Supabase's public menu-photos bucket; every upload gets a new file name,
// so a file never changes and is cached for a year: in the guest's browser, and at Cloudflare's edge (Cache API),
// so Supabase is asked for each file about once per edge location, not on every visit.
const FILE = /^[a-z0-9-]+\.(webp|jpg)$/;
const FOREVER = "public, max-age=31536000, immutable";

export async function GET(request) {
  const f = new URL(request.url).searchParams.get("f") ?? "";
  if (!FILE.test(f) || !process.env.SUPABASE_URL) return new Response("Not found", { status: 404 });

  const cache = globalThis.caches?.default; // Cloudflare only; under `npm run dev` there is none
  const hit = await cache?.match(request);
  if (hit) return hit;

  const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/public/menu-photos/${f}`);
  if (!r.ok) return new Response("Not found", { status: 404, headers: { "cache-control": "public, max-age=60" } });
  const response = new Response(r.body, {
    headers: { "content-type": r.headers.get("content-type") ?? "image/webp", "cache-control": FOREVER },
  });
  if (cache) await cache.put(request, response.clone());
  return response;
}
