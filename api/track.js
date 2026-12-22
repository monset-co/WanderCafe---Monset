import { db, hasDb, json } from "./_db.js";

// GET /api/track?ref=WDO-...: the guest's order status for the Track order page.
// Refs carry 8 random hex characters; only progress is returned (no name, phone, address or items).
//   payment: "to_verify" (GCash/bank, not checked yet) | "confirmed"
//   dispatched: the rider has left (delivery);  completed: served, picked up or delivered
//   denied: staff turned it down on the order board: { reason, note }, written for the guest to read
//   cancelled: denied, the sale was voided on the dashboard, or the order never reached the board
export async function GET(request) {
  const ref = (new URL(request.url).searchParams.get("ref") ?? "").trim().toUpperCase();
  if (!/^WDO-[A-Z0-9]{10,}$/.test(ref)) return json({ error: "That doesn't look like an order reference (it starts with WDO-)." }, 400);
  if (!hasDb()) return json({ error: "Order tracking isn't available right now." }, 503);

  const query = (more) =>
    db(`orders?ref=eq.${ref}&select=ref,mode,ready_date,ready_time,status,payment_method,paid_at,dispatched_at,created_at,${more}sale:sales(status,order_status,completed_at)`);
  let r = await query("denied_at,denied_reason,denied_note,");
  // a database without the dashboard's 20261222020000_deny_orders.sql yet: tracking still works, just no reason
  if (!r.ok && ["42703", "PGRST204"].includes(r.code)) r = await query("");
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
      payment: o.status === "paid" ? "confirmed" : "to_verify",
      paidAt: o.paid_at,
      dispatched: !!o.dispatched_at,
      dispatchedAt: o.dispatched_at,
      completed: o.sale?.order_status === "completed" && o.sale?.status !== "voided",
      completedAt: o.sale?.completed_at ?? null,
      cancelled,
      // "Other" says nothing to the guest: the note does
      denied: o.denied_at ? { reason: o.denied_reason === "Other" ? null : o.denied_reason, note: o.denied_note } : null,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
