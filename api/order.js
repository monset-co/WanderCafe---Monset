import { randomBytes } from "node:crypto";
import { checkOrder, deliveryKm, fmtTime, MODES, PAYMENTS, setLiveMenu } from "../src/lib/order.js";
import { db, hasDb, json, loadMenu, upload } from "./_db.js";

// POST /api/order  (multipart form: `order` = the cart and form as JSON, `proof` = receipt screenshot)
// Orders paid by GCash QR, bank transfer or cash, checked by the owner by hand. No payment gateway.
// The order is priced and validated here with the same code the page uses (the browser's numbers are
// never trusted), the receipt goes to the private payment-proofs bucket, and the dashboard's
// record_web_order puts it straight on the order board with a "PAYMENT TO VERIFY" / "CASH ON ..." note.
const MAX_PROOF = 5 * 1024 * 1024;
const IMAGE = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

export async function POST(request) {
  if (!hasDb()) return json({ error: "Online ordering isn't set up yet. Please message us instead." }, 503);

  const form = await request.formData().catch(() => null);
  let input = null;
  try {
    input = JSON.parse(form?.get("order") ?? "null");
  } catch {}
  if (!input) return json({ error: "Something went wrong. Please try again." }, 400);

  // charge today's Inventory prices, never the page's (or menu.js's) numbers
  const menu = await loadMenu();
  if (!menu) return json({ error: "We couldn't load today's menu. Please try again in a moment." }, 503);
  setLiveMenu(menu);
  const result = checkOrder(input);
  if (result.error) return json({ error: result.error }, 400);
  const { lines, order: o, total } = result;

  const proof = form.get("proof");
  const hasProof = proof && typeof proof === "object" && proof.size > 0;
  if (PAYMENTS[o.payment].proof) {
    if (!hasProof) return json({ error: "Please upload a screenshot of your payment receipt." }, 400);
    if (!IMAGE[proof.type]) return json({ error: "The receipt must be a photo or screenshot (JPG, PNG, WebP or HEIC)." }, 400);
    if (proof.size > MAX_PROOF) return json({ error: "That image is over 5 MB. Please send a smaller screenshot." }, 400);
  }

  // unguessable, since /api/status answers by ref; the token guards the receipt link
  const ref = `WDO-${Date.now().toString(36)}${randomBytes(4).toString("hex")}`.toUpperCase();
  const token = PAYMENTS[o.payment].proof ? randomBytes(18).toString("base64url") : null;
  const proofPath = token && `${ref}.${IMAGE[proof.type]}`;
  if (proofPath && !(await upload("payment-proofs", proofPath, proof)))
    return json({ error: "We couldn't upload your receipt. Please try again." }, 502);

  const d = o.delivery;
  const saved = await db("orders", {
    method: "POST",
    body: {
      ref, total, mode: o.mode, ready_date: o.date, ready_time: o.time,
      name: o.name, email: o.email, phone: o.phone, notes: o.notes,
      payment_method: o.payment, proof_path: proofPath, proof_token: token,
      delivery_lat: d?.lat ?? null, delivery_lng: d?.lng ?? null, delivery_address: d?.address ?? null,
      // the dashboard's record_web_order turns these POS codes into a register sale on the order board
      // (the delivery fee is a product too, so the sale's total matches what the guest pays)
      items: [
        ...lines.map((l) => ({ code: l.code, label: l.label, unit: l.unit, qty: l.qty, extras: l.extras })),
        ...(d ? [{ code: d.fee.code, label: d.fee.label, unit: d.fee.amount, qty: 1, extras: [] }] : []),
      ],
    },
  });
  if (!saved.ok) return json({ error: "We couldn't save your order. Please try again." }, 500);

  // what the order board's note adds for the staff and rider
  const site = process.env.SITE_URL || new URL(request.url).origin;
  const extra = [
    token && `Receipt: ${site}/api/proof?t=${token}`,
    d && `DELIVER TO: ${d.address}`,
    d && `Fee ₱${d.fee.amount} (${deliveryKm(d).toFixed(1)} km)`,
    d && `Pin: https://maps.google.com/?q=${d.lat.toFixed(6)},${d.lng.toFixed(6)}`,
  ].filter(Boolean).join(" · ");
  const r = await db("rpc/record_web_order", {
    method: "POST",
    body: { p_ref: ref, p_payment_id: null, p_method: o.payment, p_verified: false, p_extra: extra },
  });
  if (!r.ok) {
    await db(`orders?ref=eq.${ref}`, { method: "PATCH", body: { status: "cancelled" } });
    return json({ error: "We couldn't send your order to the kitchen. Please try again or message us." }, 500);
  }
  return json({ ref, total, mode: o.mode, when: `${MODES[o.mode]} ${o.date} ${fmtTime(o.time)}` });
}
