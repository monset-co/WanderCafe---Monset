import { db, hasDb, json, signedUrl } from "./_db.js";

// GET /api/proof?t=<token>: the receipt screenshot linked from an order's note on the dashboard's order
// board. The bucket is private; this swaps the order's unguessable token for a 2-minute signed link.
export async function GET(request) {
  const t = new URL(request.url).searchParams.get("t") ?? "";
  if (!hasDb() || !/^[A-Za-z0-9_-]{20,}$/.test(t)) return json({ error: "Not found" }, 404);
  const r = await db(`orders?proof_token=eq.${t}&select=proof_path`);
  const path = r.ok && r.data[0]?.proof_path;
  const url = path && (await signedUrl("payment-proofs", path, 120));
  if (!url) return json({ error: "Not found" }, 404);
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store" } });
}
