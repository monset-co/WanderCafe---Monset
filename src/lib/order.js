import { DRINKS, FOOD, HOURS } from "../data/menu.js";
import { kmFrom, LOCATION } from "../data/place.js";
import { addDays, todayPH } from "./booking.js";

// Shared by the cart (to show prices) and api/checkout.js (to charge them).
// A cart line is { itemId, choices: [label per option group], qty }.
// Prices and availability come from the dashboard's Inventory (products, by POS code) once
// setLiveMenu() has them; menu.js prices are the fallback until then. The server always loads them first.

const ITEMS = new Map([...FOOD, ...DRINKS].flatMap((c) => c.items.map((i) => [i.id, i])));
export const findItem = (id) => ITEMS.get(id);

export const MAX_QTY = 20;

// Delivery: Moalboal only, to the guest's exact map pin, inside the delivery circle. The circle is shifted
// inland from the cafe (less sea): its top edge is the north tip of Basdaku/Saavedra and it just takes in Bugho.
// The fee goes by straight-line distance from the CAFE: the first tier the pin falls within. Each tier is a product in the
// dashboard's Inventory (DL01-DL03), so the fee is rung up with the order and its price can be changed
// there; `fee` is the fallback until the live prices load.
export const DELIVERY = {
  center: { lat: 9.964, lng: 123.391 },
  radiusKm: 3.7,
  tiers: [
    { upToKm: 1, code: "DL01", fee: 40, label: "up to 1 km" },
    { upToKm: 3, code: "DL02", fee: 55, label: "1–3 km" },
    { upToKm: 6, code: "DL03", fee: 80, label: "3 km and beyond" }, // the circle's farthest edge is about 5.8 km from the cafe
  ],
};
export const deliveryKm = (pin) => kmFrom(LOCATION, pin);
export const inDeliveryArea = (pin) =>
  Number.isFinite(pin?.lat) && Number.isFinite(pin?.lng) && kmFrom(DELIVERY.center, pin) <= DELIVERY.radiusKm;

// How the guest pays: GCash or bank transfer only (no cash). The owner checks each one by hand from the
// receipt screenshot the guest uploads.
export const PAYMENTS = {
  gcash: { label: "GCash", proof: true },
  bank_transfer: { label: "Bank transfer", proof: true },
};
export const MODES = { pickup: "Pickup", "dine-in": "Dine-in", delivery: "Delivery" };
const MAX_LINES = 30;

// ponytail: one module-level price list, replaced whole on each load (page fetch, or per checkout on the
// server). Pass it through as an argument if this ever runs requests that need different lists at once.
let live = null; // Map code -> { name, price, active }, or null = not loaded
export function setLiveMenu(rows) {
  live = new Map(rows.map((r) => [r.code, r]));
}
// a code is sellable if Inventory has it active; before anything loads, everything in menu.js is
const onMenu = (code) => !code || !live || live.get(code)?.active === true;
const priceOf = (code, fallback) => live?.get(code)?.price ?? fallback;

export const choiceOn = (c) => onMenu(c.code ?? c.extra);

// A tier's fee in pesos (live Inventory price once loaded).
export const tierFee = (t) => priceOf(t.code, t.fee);
// The delivery fee for a pin: { code, label, amount } (amount in pesos), or null outside the area.
export function deliveryFee(pin) {
  if (!inDeliveryArea(pin)) return null;
  const km = deliveryKm(pin);
  const t = DELIVERY.tiers.find((t) => km <= t.upToKm);
  return t && { code: t.code, label: `Delivery fee (${t.label})`, amount: tierFee(t) };
}

// The name the dashboard's Inventory gives the item's product (rename it there and the site follows),
// else menu.js's. Items whose choices are separate products (the Filipino plate's ulam, Crispy Pata's
// group meal) keep menu.js's name: their product's name describes one choice, not the dish.
export const nameOf = (item) =>
  (!item.options?.some((g) => g.choices.some((c) => c.code)) && live?.get(item.code)?.name) || item.name;
// The item's photo URL, or null. size "sm": a 256 px square (cards, cart); "lg": the full photo (item details).
// A photo uploaded in the dashboard (Inventory › Details) wins; else menu.js's built-in public/food/<img>.webp.
// Uploaded photos go through /api/photo (same domain, cached a year); their -sm file is the thumbnail.
export function photoOf(item, size = "sm") {
  const up = live?.get(item.code)?.img;
  if (up) return `/api/photo?f=${size === "sm" ? up.replace(/\.(webp|jpg)$/, "-sm.$1") : up}`;
  return item.img ? `/food/${size === "sm" ? "sm/" : ""}${item.img}.webp` : null;
}

// what a choice adds to the default: an add-on's own price, or the gap between products (ala carte -> group meal)
export const choicePrice = (item, c) =>
  c.extra ? priceOf(c.extra, c.price ?? 0) : c.code ? priceOf(c.code, item.price + (c.price ?? 0)) - priceOf(item.code, item.price) : 0;

export const lineKey = (itemId, choices) => [itemId, ...choices].join("|");
// first available choice per group (if Corned Beef is sold out, the plate opens on Tocino)
export const defaultChoices = (item) => (item.options ?? []).map((g) => (g.choices.find(choiceOn) ?? g.choices[0]).label);

// Price, receipt label and POS codes for one line, or null if it isn't on the menu (anymore).
// The line's product is the item's code, or a choice's own code; add-on choices add their codes as extras.
export function describeLine({ itemId, choices = [] }) {
  const item = ITEMS.get(itemId);
  const groups = item?.options ?? [];
  if (!item || choices.length !== groups.length) return null;
  let code = item.code;
  let base = item.price;
  const extras = [];
  const shown = [];
  for (const [i, g] of groups.entries()) {
    const c = g.choices.find((c) => c.label === choices[i]);
    if (!c) return null;
    if (c.code) [code, base] = [c.code, item.price + (c.price ?? 0)];
    else if (c.extra) extras.push(c);
    if (!c.label.startsWith("No ")) shown.push(c.label);
  }
  if (!onMenu(code) || !extras.every(choiceOn)) return null;
  const unit = priceOf(code, base) + extras.reduce((sum, c) => sum + priceOf(c.extra, c.price ?? 0), 0);
  return {
    item, code, unit,
    extras: extras.map((c) => c.extra),
    choices,
    label: shown.length ? `${nameOf(item)} (${shown.join(", ")})` : nameOf(item),
  };
}

// an item is shown if it can be ordered with its default choices; its card price is that line's price
export const itemLine = (item) => describeLine({ itemId: item.id, choices: defaultChoices(item) });

// Kitchen time the order needs: the usual lead, or longer if something is cooked to order (Crispy Pata).
// Takes cart lines ({ itemId }) or described lines ({ item }).
export const leadFor = (lines) =>
  Math.max(HOURS.leadMinutes, ...lines.map((l) => (l.item ?? ITEMS.get(l.itemId))?.leadMinutes ?? 0));

// minutes past midnight in Manila
const minutesPH = (now) => {
  const d = new Date(now + 8 * 36e5);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
const toMin = (hhmm) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3);
const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Pickup / dine-in / delivery times for a date ("YYYY-MM-DD", Manila), every 15 min while open. Today's
// start at least `lead` minutes from now so the kitchen has time; a past date has none. Any future date
// is open (pre-orders), with that weekday's closing time (Tuesdays close early).
export function timeSlots(date, now = Date.now(), lead = HOURS.leadMinutes) {
  const today = todayPH(now);
  if (!ISO_DATE.test(date) || date < today) return [];
  const earliest = date === today ? minutesPH(now) + lead : 0;
  const close = HOURS.closeOn[new Date(date + "T00:00:00Z").getUTCDay()] ?? HOURS.close;
  const out = [];
  for (let m = toMin(HOURS.open); m <= toMin(close) - HOURS.stepMinutes; m += HOURS.stepMinutes)
    if (m >= earliest) out.push(toHHMM(m));
  return out;
}
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// The date/time to actually use: the guest's pick while it's still offered, else the next open slot
// (tomorrow once today's last slot has passed, today if the date picked has gone by). Keeps a cart left
// open for a while from going stale.
export function liveSlot(date, time, now = Date.now(), lead = HOURS.leadMinutes) {
  const today = todayPH(now);
  if (!ISO_DATE.test(date) || date < today) date = today;
  if (date === today && !timeSlots(today, now, lead).length) date = addDays(today, 1);
  const slots = timeSlots(date, now, lead);
  return { date, time: slots.includes(time) ? time : slots[0], slots };
}

// a slot picked while filling in the form stays valid this much longer, so a guest who picked
// the earliest time isn't bounced for typing slowly (the kitchen still gets lead - grace minutes)
const GRACE_MS = 10 * 60e3;

export const fmtTime = (hhmm) => {
  const m = toMin(hhmm);
  const h = Math.floor(m / 60) % 12 || 12;
  return `${h}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
};

// Validates an order request. Returns { error } or { lines, order, total } (total in centavos, with
// the delivery fee; order.delivery.fee is { code, label, amount } for delivery).
export function checkOrder(input, now = Date.now()) {
  const o = input ?? {};
  if (!Array.isArray(o.lines) || o.lines.length === 0) return { error: "Your order is empty." };
  if (o.lines.length > MAX_LINES) return { error: "That's a big order! Please message us for catering." };

  const lines = [];
  for (const l of o.lines) {
    const d = describeLine({ itemId: l?.itemId, choices: Array.isArray(l?.choices) ? l.choices : [] });
    if (!d) return { error: "Part of your order isn't on the menu anymore. Please remove it and try again." };
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return { error: `Up to ${MAX_QTY} of each item.` };
    lines.push({ ...d, qty: l.qty });
  }

  if (!MODES[o.mode]) return { error: "Choose pickup, dine-in or delivery." };
  if (!ISO_DATE.test(o.date ?? "") || Number.isNaN(Date.parse(o.date))) return { error: "Choose a date." };
  if (o.date < todayPH(now)) return { error: "That date has passed. Please pick another." };
  if (!timeSlots(o.date, now - GRACE_MS, leadFor(lines)).includes(o.time)) return { error: "That time isn't available anymore. Please pick another." };

  let delivery = null;
  if (o.mode === "delivery") {
    const pin = { lat: Number(o.lat), lng: Number(o.lng) };
    if (o.lat == null || o.lng == null || !Number.isFinite(pin.lat) || !Number.isFinite(pin.lng))
      return { error: "Drop a pin on the map where we should deliver." };
    if (!inDeliveryArea(pin)) return { error: "Sorry, we only deliver around Moalboal, inside the circle on the map." };
    const address = String(o.address ?? "").trim();
    if (address.length < 5 || address.length > 200) return { error: "Tell the rider your house, street or a landmark." };
    delivery = { ...pin, address, fee: deliveryFee(pin) };
  }

  const name = String(o.name ?? "").trim();
  const email = String(o.email ?? "").trim();
  const phone = String(o.phone ?? "").trim();
  const notes = String(o.notes ?? "").trim();
  if (name.length < 2 || name.length > 80) return { error: "Please enter your name." };
  if (!/^[+\d][\d\s-]{6,18}$/.test(phone)) return { error: "Please enter a valid mobile number." };
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)) return { error: "Please enter a valid email, or leave it empty." };
  if (notes.length > 200) return { error: "Keep notes under 200 characters." };
  if (!PAYMENTS[o.payment]) return { error: "Choose how you'll pay." };

  // items, plus the delivery fee (kept out of `lines`: it isn't food for the kitchen's lead time)
  const total = (lines.reduce((sum, l) => sum + l.unit * l.qty, 0) + (delivery?.fee.amount ?? 0)) * 100;
  return { lines, order: { mode: o.mode, date: o.date, time: o.time, name, email, phone, notes, payment: o.payment, delivery }, total };
}
