import { db, hasDb, json } from "./_db.js";

// GET /api/track?ref=WDO-...: the guest's order status for the Track order page.
// Refs carry 8 random hex characters; only progress is returned (no name, phone, address or items).
//   payment: "to_verify" (GCash/bank, not checked yet) | "confirmed" | "cash" (paid on handover)
//   dispatched: the rider has left (delivery);  completed: served, picked up or delivered
//   cancelled: the sale was voided on the dashboard, or the order never reached the board
export async function GET(request) {
  const ref = (new URL(request.url).searchParams.get("ref") ?? "").trim().toUpperCase();
  if (!/^WDO-[A-Z0-9]{10,}$/.test(ref)) return json({ error: "That doesn't look like an order reference (it starts with WDO-)." }, 400);
  if (!hasDb()) return json({ error: "Order tracking isn't available right now." }, 503);

  const r = await db(
    `orders?ref=eq.${ref}&select=ref,mode,ready_date,ready_time,status,payment_method,paid_at,dispatched_at,created_at,sale:sales(status,order_status,completed_at)`
  );
  if (!r.ok) return json({ error: "We couldn't check your order. Please try again." }, 502);
  const o = r.data[0];
  if (!o) return json({ error: "We couldn't find that order. Check the reference and try again." }, 404);

  const cancelled = o.status === "cancelled" || o.status === "expired" || o.sale?.status === "voided" || (!o.sale && o.status === "pending");
  return Response.json(
    {
      ref: o.ref,
      mode: o.mode,
      date: o.ready_date,
      time: o.ready_time,
      placedAt: o.created_at,
      method: o.payment_method ?? "online",
      payment: o.status === "paid" ? "confirmed" : o.payment_method === "cash" ? "cash" : "to_verify",
      paidAt: o.paid_at,
      dispatched: !!o.dispatched_at,
      dispatchedAt: o.dispatched_at,
      completed: o.sale?.order_status === "completed" && o.sale?.status !== "voided",
      completedAt: o.sale?.completed_at ?? null,
      cancelled,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
