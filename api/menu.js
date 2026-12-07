import { json, loadMenu } from "./_db.js";

// GET /api/menu: today's prices, what's on the menu and uploaded photos, from the dashboard's Inventory, for
// the order page. [{ code, name, price, active, img }]. The page falls back to menu.js if this fails; checkout never does.
// Kept 30 s at Cloudflare's edge and 30 s in the browser: one Supabase read serves every guest in that window,
// and a change in Inventory still shows within about a minute.
const FRESH = "public, max-age=30";

export async function GET(request) {
  const cache = globalThis.caches?.default; // Cloudflare only
  const hit = await cache?.match(request);
  if (hit) return hit;
  const menu = await loadMenu();
  if (!menu) return json({ error: "Menu unavailable" }, 503);
  const response = Response.json(menu, { headers: { "cache-control": FRESH } });
  if (cache) await cache.put(request, response.clone());
  return response;
}
