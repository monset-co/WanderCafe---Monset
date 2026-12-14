import { useEffect, useRef, useState } from "react";
import { addToCart, cartSummary, clearCart, setQty, useCart } from "../lib/cart";
import { peso } from "../lib/booking";
import { checkOrder, choiceOn, choicePrice, defaultChoices, DELIVERY, deliveryFee, describeLine, fmtTime, inDeliveryArea, itemLine, leadFor, liveSlot, MAX_QTY, MODES, nameOf, PAYMENTS, photoOf, tierFee, timeSlots } from "../lib/order";
import { HOURS } from "../data/menu";
import PayButton, { field, label, placeOrder, Req, useSending } from "./PayButton";
import PinPicker from "./PinPicker";
import CopyRef from "./CopyRef";
import { Plane } from "./Logo";
import { rememberOrder } from "../lib/recent";
import { Link } from "../lib/router";

// ---- adding things --------------------------------------------------------------------------

// "+" on a menu card. Items with options open the picker; plain items go straight in.
export function AddButton({ item, onPick, className = "" }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        if (item.options) return onPick(item);
        addToCart(item.id, []);
        flyToCart(e.currentTarget);
      }}
      aria-label={item.options ? `Choose options for ${nameOf(item)}` : `Add ${nameOf(item)} to order`}
      className={`grid size-10 shrink-0 place-items-center rounded-full bg-teal-deep text-2xl leading-none text-cream shadow-md transition-transform duration-150 ease-out hover:scale-105 active:scale-95 ${className}`}
    >
      +
    </button>
  );
}

// Close a native <dialog> when its backdrop (the dialog element itself, outside the panel) is clicked
const backdropClose = (e) => e.target === e.currentTarget && e.currentTarget.close();

// Item details: photo, options and quantity, then add. A native <dialog>: Esc, focus and the backdrop come free.
export function ItemPicker({ item, onClose }) {
  const ref = useRef(null);
  const [choices, setChoices] = useState([]);
  const [qty, setQ] = useState(1);

  useEffect(() => {
    if (!item) return;
    setChoices(defaultChoices(item));
    setQ(1);
    ref.current.showModal();
  }, [item]);

  const groups = item?.options ?? [];
  const line = item && choices.length === groups.length ? describeLine({ itemId: item.id, choices }) : null;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={backdropClose}
      aria-label={item && nameOf(item)}
      className="pop m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-[2rem] bg-cream p-0 text-espresso shadow-2xl backdrop:bg-espresso/40"
    >
      {item && (
        <form
          method="dialog"
          onSubmit={() => {
            if (!line) return;
            addToCart(item.id, choices, qty);
            // fly from the dialog's button once the dialog has closed
            const from = ref.current.querySelector("[data-add]").getBoundingClientRect();
            requestAnimationFrame(() => flyToCart(from));
          }}
        >
          {photoOf(item, "lg") && <img src={photoOf(item, "lg")} alt="" decoding="async" className="aspect-[16/10] w-full bg-espresso/5 object-cover" />}
          <div className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4 pr-8">
              <h2 className="font-display text-2xl leading-tight font-semibold">{nameOf(item)}</h2>
              <span className="font-display text-xl font-semibold text-teal-deep tabular-nums">₱{itemLine(item)?.unit}</span>
            </div>
            {item.desc && <p className="mt-2 text-sm leading-relaxed text-espresso/75">{item.desc}</p>}
            {groups.map((g, gi) => (
              <fieldset key={g.name} className="mt-5">
                <legend className={label}>{g.name}</legend>
                <div className="flex flex-wrap gap-2">
                  {g.choices.map((c) => {
                    const on = choiceOn(c); // switched off in the dashboard's Inventory: shown, not pickable
                    const extra = on && choicePrice(item, c);
                    return (
                    <label
                      key={c.label}
                      className="cursor-pointer rounded-full has-disabled:cursor-not-allowed has-disabled:opacity-45 border-2 border-espresso/15 px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:border-teal has-checked:border-teal-deep has-checked:bg-teal-deep has-checked:text-cream has-focus-visible:ring-2 has-focus-visible:ring-teal"
                    >
                      <input
                        type="radio"
                        name={g.name}
                        className="sr-only"
                        checked={choices[gi] === c.label}
                        disabled={!on}
                        onChange={() => setChoices((cs) => cs.map((x, i) => (i === gi ? c.label : x)))}
                      />
                      {c.label}
                      {extra ? <span className="opacity-75"> +₱{extra}</span> : null}
                      {!on && <span className="font-normal"> · sold out</span>}
                    </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <div className="mt-7 flex items-center gap-4">
              <Stepper value={qty} onChange={setQ} name={nameOf(item)} min={1} />
              <button
                data-add
                className="flex-1 rounded-full bg-teal-deep px-5 py-3.5 font-bold text-cream transition-transform duration-150 ease-out active:scale-[0.97]"
              >
                Add to order · <span className="tabular-nums">{line ? peso(line.unit * qty * 100) : ""}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => ref.current.close()}
            aria-label="Close"
            className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-cream/90 text-2xl leading-none text-espresso/70 shadow hover:text-espresso"
          >
            ×
          </button>
        </form>
      )}
    </dialog>
  );
}

// − n +. With min 0 (the cart), the − at 1 becomes a bin so it's clear it removes the line.
function Stepper({ value, onChange, name, min = 0 }) {
  const btn = "grid size-9 place-items-center rounded-full border-2 border-espresso/15 text-lg leading-none transition-colors duration-150 hover:border-teal disabled:opacity-40";
  const removes = min === 0 && value === 1;
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={removes ? `Remove ${name}` : `One less ${name}`}>
        {removes ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-4">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        ) : (
          "−"
        )}
      </button>
      <span className="w-6 text-center font-bold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= MAX_QTY} aria-label={`One more ${name}`}>+</button>
    </div>
  );
}

// A little paper plane flies from what you tapped to the cart pill, then the pill gives a nod.
// Native Web Animations along a sampled curve; skipped for reduced motion.
function flyToCart(from) {
  const to = document.getElementById("cart-pill");
  if (!to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect ? from.getBoundingClientRect() : from;
  const b = to.getBoundingClientRect();
  const p0 = [a.left + a.width / 2, a.top + a.height / 2];
  const p2 = [b.left + b.width / 2, b.top + b.height / 2];
  const p1 = [(p0[0] + p2[0]) / 2 + 80, Math.min(p0[1], p2[1]) - 140]; // arc up and over
  const at = (t, i) => (1 - t) ** 2 * p0[i] + 2 * (1 - t) * t * p1[i] + t * t * p2[i];
  const dir = (t, i) => 2 * (1 - t) * (p1[i] - p0[i]) + 2 * t * (p2[i] - p1[i]);

  const el = document.createElement("div");
  el.style.cssText = "position:fixed;left:0;top:0;width:28px;height:24px;margin:-12px 0 0 -14px;z-index:70;pointer-events:none;color:var(--color-teal)";
  el.innerHTML = '<svg viewBox="-22 -10 24 20" fill="currentColor" width="28" height="24"><path d="M0 0L-20-8-13 1Z"/><path d="M0 0-13 1-16 9Z" opacity=".55"/></svg>';
  document.body.append(el);

  const frames = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12;
    const angle = (Math.atan2(dir(t, 1), dir(t, 0)) * 180) / Math.PI;
    return {
      transform: `translate(${at(t, 0)}px, ${at(t, 1)}px) rotate(${angle}deg) scale(${1 - 0.4 * t})`,
      opacity: t === 0 ? 0 : t === 1 ? 0 : 1,
    };
  });
  el.animate(frames, { duration: 750, easing: "cubic-bezier(0.45, 0, 0.25, 1)" }).finished.then(() => {
    el.remove();
    to.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  });
}

// ---- the cart ---------------------------------------------------------------------------------

// Floating bar at the bottom of /order; opens the drawer. Hidden while the cart is empty.
export function CartPill({ onOpen }) {
  const lines = useCart();
  const { total, count } = cartSummary(lines);
  return (
    <button
      id="cart-pill"
      type="button"
      onClick={onOpen}
      tabIndex={count ? 0 : -1}
      aria-hidden={!count}
      aria-label={`View order: ${count} item${count === 1 ? "" : "s"}, ${peso(total)}`}
      className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(26rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-3 rounded-full bg-espresso py-3 pr-3 pl-5 text-cream shadow-2xl transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${count ? "" : "pointer-events-none translate-y-6 opacity-0"}`}
    >
      <span className="grid size-7 place-items-center rounded-full bg-tiffany text-sm font-bold text-espresso tabular-nums">{count}</span>
      <span className="flex-1 text-left font-semibold">View order</span>
      <span className="rounded-full bg-cream px-4 py-1.5 font-bold text-espresso tabular-nums">{peso(total)}</span>
    </button>
  );
}

// Step heading; after a failed send, steps still missing something get a red "Needs info" tag
const Step = ({ n, children, missing }) => (
  <h3 className="mb-4 flex items-center gap-2.5 font-display text-xl font-semibold">
    <span className="grid size-7 place-items-center rounded-full bg-teal-deep font-sans text-sm font-bold text-cream">{n}</span>
    {children}
    {missing && <span className="ml-auto rounded-full bg-[#fdf3f0] px-2.5 py-0.5 font-sans text-xs font-bold text-[#a3402a] ring-1 ring-[#a3402a]/30">Needs info</span>}
  </h3>
);

const CASH = { pickup: "Cash on pickup", "dine-in": "Cash at the table", delivery: "Cash on delivery" };
const EMPTY = { mode: "pickup", day: 0, time: "", name: "", email: "", phone: "", notes: "", address: "", payment: "" };

// Right-hand sheet in four steps: your items, how & when, your details, payment. Then place the order.
export function CartDrawer({ open, onClose }) {
  const ref = useRef(null);
  const lines = useCart();
  const { total, count } = cartSummary(lines);

  const [form, setForm] = useState(EMPTY);
  const [pin, setPin] = useState(null); // delivery: { lat, lng, acc? }
  const [proof, setProof] = useState(null); // receipt screenshot (File)
  const [tried, setTried] = useState(false); // a send was attempted: show what's missing
  const [placed, setPlaced] = useState(null); // the server's answer once the order is in
  const [error, setError] = useState("");
  const [sending, setSending] = useSending();
  const set = (patch) => (setError(""), setForm((f) => ({ ...f, ...patch })));

  // the guest's pick, rolled forward if it has passed while the page sat open
  // (later when something cooked to order, like Crispy Pata, is in the cart)
  const lead = leadFor(lines);
  const slot = liveSlot(form.day, form.time, Date.now(), lead);
  const todayOpen = timeSlots(0, Date.now(), lead).length > 0;
  const slow = lines.map((l) => describeLine(l)?.item).find((i) => i?.leadMinutes);
  const delivery = form.mode === "delivery";
  const needsProof = !!PAYMENTS[form.payment]?.proof;
  // delivery: the fee for the pin (null until there's a pin in the area); what the guest pays in all
  const fee = delivery ? deliveryFee(pin) : null;
  const grand = total + (fee?.amount ?? 0) * 100;

  const whenText = slot.time && `${slot.day === 0 ? "today" : "tomorrow"} at ${fmtTime(slot.time)}`;

  useEffect(() => {
    if (open) ref.current.showModal();
    else ref.current.close();
  }, [open]);

  // what's still missing, per step (shown after a failed send)
  const missing = {
    how: delivery && (!pin || !inDeliveryArea(pin) || form.address.trim().length < 5),
    details: form.name.trim().length < 2 || !/^[+\d][\d\s-]{6,18}$/.test(form.phone.trim()),
    pay: !form.payment || (needsProof && !proof),
  };

  async function submit(e) {
    e.preventDefault();
    setTried(true);
    // the pin isn't a form field, so check it first and bring the map into view
    if (delivery && (!pin || !inDeliveryArea(pin))) {
      setError(pin ? `We only deliver within ${DELIVERY.radiusKm} km of the cafe. Move the pin or choose pickup.` : "Drop a pin on the map where we should deliver.");
      document.getElementById("pin-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    // then the browser's own checks (required, phone pattern, payment, receipt): it points at the field
    if (!e.currentTarget.reportValidity()) return;
    const payload = {
      lines: lines.map(({ itemId, choices, qty }) => ({ itemId, choices, qty })),
      ...form, day: slot.day, time: slot.time,
      ...(delivery ? { lat: pin.lat, lng: pin.lng } : { address: "" }),
    };
    const check = checkOrder(payload); // same rules the server uses
    if (check.error) return setError(check.error);
    setSending(true);
    try {
      const res = await placeOrder(payload, needsProof ? proof : null);
      setPlaced({ ...res, payment: form.payment, when: whenText, mode: form.mode, address: form.address });
      rememberOrder(res.ref, `${MODES[form.mode]} ${whenText}`);
      clearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  // after the confirmation: a clean form for next time (name and phone kept)
  function finish() {
    setPlaced(null);
    setTried(false);
    setProof(null);
    setForm((f) => ({ ...EMPTY, name: f.name, phone: f.phone, email: f.email }));
    onClose();
  }

  return (
    <dialog
      ref={ref}
      onClose={placed ? finish : onClose}
      onClick={backdropClose}
      aria-label="Your order"
      className="sheet m-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-cream p-0 text-espresso shadow-2xl backdrop:bg-espresso/40"
    >
      <form onSubmit={submit} className="flex min-h-full flex-col">
        <header className="sticky top-0 z-[600] flex items-center justify-between border-b border-espresso/10 bg-cream px-6 py-4">
          <h2 className="font-display text-2xl font-semibold">{placed ? "Order received" : "Your order"}</h2>
          <button type="button" onClick={placed ? finish : onClose} aria-label="Close cart" className="grid size-9 place-items-center rounded-full text-2xl leading-none text-espresso/60 hover:bg-espresso/5 hover:text-espresso">×</button>
        </header>

        {placed ? (
          <Placed placed={placed} onDone={finish} />
        ) : !count ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <svg viewBox="-22 -10 24 20" aria-hidden="true" fill="currentColor" className="size-10 text-tiffany"><Plane /></svg>
            <p className="font-display text-xl font-semibold">Your order is empty</p>
            <p className="text-sm text-espresso/70">Tap + on anything on the menu to add it here.</p>
            <button type="button" onClick={onClose} className="rounded-full bg-teal-deep px-6 py-3 font-bold text-cream">Browse the menu</button>
          </div>
        ) : (
          <>
            <section className="px-6 pt-6">
              <Step n={1}>Your items</Step>
              <ul className="divide-y divide-dashed divide-espresso/20">
                {lines.map((l) => {
                  const d = describeLine(l);
                  if (!d) return null; // taken off the menu; pruneCart() drops it
                  return (
                    <li key={l.key} className="flex items-center gap-3 py-3">
                      {photoOf(d.item) ? (
                        <img src={photoOf(d.item)} alt="" width="48" height="48" decoding="async" className="size-12 shrink-0 rounded-xl bg-espresso/5 object-cover" />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="leading-snug font-semibold">{d.label}</p>
                        <p className="text-sm text-espresso/60 tabular-nums">{peso(d.unit * 100)} each</p>
                      </div>
                      <Stepper value={l.qty} onChange={(q) => setQty(l.key, q)} name={nameOf(d.item)} />
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={onClose} className="mt-1 text-sm font-bold text-teal-deep underline-offset-4 hover:underline">
                + Add more items
              </button>
            </section>

            <section className="mt-6 border-t border-espresso/10 px-6 pt-6">
              <Step n={2} missing={tried && missing.how}>How &amp; when</Step>
              <div role="group" aria-label="Pickup, dine-in or delivery" className="grid grid-cols-3 gap-1 rounded-full bg-espresso/5 p-1">
                {Object.entries(MODES).map(([v, t]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={form.mode === v}
                    onClick={() => set({ mode: v })}
                    className="rounded-full py-2.5 text-sm font-bold transition-colors duration-150 aria-pressed:bg-teal-deep aria-pressed:text-cream"
                  >
                    {t}
                  </button>
                ))}
              </div>

              {delivery && (
                <div id="pin-picker" className="scroll-mt-20">
                  <p className="mt-4 text-sm text-espresso/80">
                    <strong>Delivery around Moalboal only</strong> (within {DELIVERY.radiusKm} km of the cafe). Put the pin on your exact spot so the rider finds you.
                    <span className="mt-1 block text-espresso/70">
                      Delivery fee: {DELIVERY.tiers.map((t) => `${peso(tierFee(t) * 100)} ${t.label}`).join(" · ")}.
                    </span>
                  </p>
                  <PinPicker value={pin} onChange={(p) => (setError(""), setPin(p))} />
                  <div className="mt-4">
                    <label htmlFor="o-address" className={label}>
                      <Req hint="Resort or house name, gate colour, nearest landmark">Directions for the rider</Req>
                    </label>
                    <textarea
                      id="o-address" rows={2} required minLength={5} maxLength={200}
                      placeholder="e.g. Blue gate beside Mhera's Store, 2nd floor"
                      className={`${field} resize-none`} value={form.address} onChange={(e) => set({ address: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="day" className={label}>Day</label>
                  <select id="day" className={field} value={slot.day} onChange={(e) => set({ day: Number(e.target.value) })}>
                    {todayOpen && <option value={0}>Today</option>}
                    <option value={1}>Tomorrow</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="time" className={label}>{{ pickup: "Ready at", "dine-in": "Table at", delivery: "Deliver at" }[form.mode]}</label>
                  <select id="time" className={field} value={slot.time} onChange={(e) => set({ time: e.target.value })}>
                    {slot.slots.map((s) => <option key={s} value={s}>{fmtTime(s)}</option>)}
                  </select>
                </div>
              </div>
              <p className="mt-2 text-sm text-espresso/70">
                {{ pickup: "We'll have it packed and waiting ", "dine-in": "Your food will be on the table ", delivery: "Our rider will bring it around " }[form.mode]}
                <strong className="text-espresso">{whenText}</strong>.
                {slow && ` ${nameOf(slow)} is cooked to order (up to ${lead} min), so earlier times aren't offered.`}
                {!todayOpen && ` We take orders for ${fmtTime(HOURS.open)} to ${fmtTime(HOURS.close)} (Tuesdays to ${fmtTime(HOURS.closeOn[2])}).`}
              </p>
            </section>

            <section className="mt-6 space-y-4 border-t border-espresso/10 px-6 pt-6">
              <Step n={3} missing={tried && missing.details}>Your details</Step>
              <p className="-mt-2 text-xs text-espresso/65"><span className="text-[#a3402a]">*</span> required</p>
              <div>
                <label htmlFor="o-name" className={label}><Req>Name</Req></label>
                <input id="o-name" autoComplete="name" placeholder="Your name" className={field} value={form.name} onChange={(e) => set({ name: e.target.value })} required minLength={2} maxLength={80} />
              </div>
              <div>
                <label htmlFor="o-phone" className={label}><Req hint="We'll text or call you if anything comes up">Mobile number</Req></label>
                <input
                  id="o-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0917 123 4567" className={field}
                  value={form.phone} onChange={(e) => set({ phone: e.target.value })}
                  required pattern="[+0-9][0-9 \-]{6,18}" title="A mobile number, like 0917 123 4567"
                />
              </div>
              <div>
                <label htmlFor="o-email" className={label}><Req optional>Email</Req></label>
                <input id="o-email" type="email" autoComplete="email" placeholder="you@example.com" className={field} value={form.email} onChange={(e) => set({ email: e.target.value })} maxLength={120} />
              </div>
              <div>
                <label htmlFor="o-notes" className={label}><Req optional>Notes for the kitchen</Req></label>
                <textarea id="o-notes" rows={2} maxLength={200} placeholder="Less ice, no onions…" className={`${field} resize-none`} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
              </div>
            </section>

            <section className="mt-6 border-t border-espresso/10 px-6 py-6">
              <Step n={4} missing={tried && missing.pay}>Payment</Step>
              <div className="rounded-2xl bg-white p-4 text-center ring-1 ring-espresso/10">
                <p className="text-xs font-bold tracking-wider text-espresso/60 uppercase">Amount to pay</p>
                <p className="mt-1 font-display text-4xl font-semibold text-teal-deep tabular-nums">{peso(grand)}</p>
                {delivery && (
                  <p className="mt-1 text-xs text-espresso/60">
                    {fee ? `Includes ${peso(fee.amount * 100)} ${fee.label.toLowerCase()}.` : "Plus the delivery fee, once your pin is on the map."}
                  </p>
                )}
              </div>
              <fieldset className="mt-4">
                <legend className={label}><Req>How will you pay?</Req></legend>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(PAYMENTS).map(([v, p]) => (
                    <label
                      key={v}
                      className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-espresso/20 bg-white px-2 py-3 text-center text-sm font-bold transition-colors duration-150 hover:border-teal has-checked:border-teal-deep has-checked:bg-teal-deep has-checked:text-cream has-focus-visible:ring-4 has-focus-visible:ring-tiffany/60"
                    >
                      <input type="radio" name="payment" value={v} required className="sr-only" checked={form.payment === v} onChange={() => set({ payment: v })} />
                      <PayIcon kind={v} />
                      {v === "cash" ? <span>Cash<span className="block text-[11px] font-semibold opacity-75">{CASH[form.mode].replace("Cash ", "")}</span></span> : p.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              {form.payment === "gcash" && (
                <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-espresso/10">
                  <p className="text-center text-sm">
                    Send exactly <strong className="text-lg text-teal-deep tabular-nums">{peso(grand)}</strong> by GCash to
                  </p>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
                    <dt className="text-espresso/60">GCash number</dt>
                    <dd><CopyRef compact value="0976 123 0012" copyValue="09761230012" /></dd>
                    <dt className="text-espresso/60">Account name</dt>
                    <dd className="font-semibold">Chona Anciano</dd>
                  </dl>
                  <p className="mt-3 text-center text-xs text-espresso/65">In GCash, tap Send › Express Send and enter the number above.</p>
                </div>
              )}
              {form.payment === "bank_transfer" && (
                <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-espresso/10">
                  <p className="text-center text-sm">
                    Send exactly <strong className="text-lg text-teal-deep tabular-nums">{peso(grand)}</strong> by scanning this QR
                  </p>
                  <img
                    src="/landbank-qr.jpg"
                    alt="LANDBANK InstaPay QR code for Trisha Fleur Orejas, account ending 5327"
                    width="1013"
                    height="1389"
                    className="mx-auto mt-3 w-full max-w-[240px] rounded-xl ring-1 ring-espresso/10"
                  />
                  <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
                    <dt className="text-espresso/60">Bank</dt><dd className="font-semibold">LANDBANK (InstaPay)</dd>
                    <dt className="text-espresso/60">Account name</dt><dd className="font-semibold">Trisha Fleur Orejas</dd>
                    <dt className="text-espresso/60">Account no.</dt><dd className="font-semibold tabular-nums">Ending in 5327</dd>
                  </dl>
                  <p className="mt-3 text-center text-xs text-espresso/65">
                    On your phone?{" "}
                    <a href="/landbank-qr.jpg" download="wander-cafe-landbank-qr.jpg" className="font-bold text-teal-deep underline">
                      Save the QR
                    </a>{" "}
                    and upload it in your bank app's InstaPay › Scan QR. Transfer fees may apply.
                  </p>
                </div>
              )}
              {form.payment === "cash" && (
                <p className="mt-4 rounded-2xl bg-white p-4 text-sm ring-1 ring-espresso/10">
                  Pay <strong className="tabular-nums">{peso(grand)}</strong> in cash{" "}
                  {{ pickup: "when you pick up your order", "dine-in": "at the table", delivery: "to the rider" }[form.mode]}.
                  {delivery && " Exact change helps!"}
                </p>
              )}
              {needsProof && <ProofUpload file={proof} onChange={(f) => (setError(""), setProof(f))} />}
              {needsProof && (
                <p className="mt-2 text-xs text-espresso/65">We check every payment by hand and start your order once it's confirmed.</p>
              )}
            </section>

            <footer className="sticky bottom-0 z-[600] mt-auto border-t border-espresso/10 bg-cream px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="mb-2 flex justify-between text-lg font-bold text-teal-deep">
                <span>Total · {count} item{count === 1 ? "" : "s"}{fee ? " + delivery" : ""}</span>
                <span className="tabular-nums">{peso(grand)}</span>
              </div>
              <p role="alert" className="mb-2 min-h-5 text-sm font-semibold text-[#a3402a]">{error}</p>
              <PayButton sending={sending} note={form.payment ? `${form.payment === "cash" ? CASH[form.mode] : PAYMENTS[form.payment].label} · ${MODES[form.mode]} ${whenText}` : "Choose how you'll pay in step 4"}>
                Place order · {peso(grand)}
              </PayButton>
            </footer>
          </>
        )}
      </form>
    </dialog>
  );
}

// Receipt screenshot: a big dashed drop zone; shows a thumbnail once picked
function ProofUpload({ file, onChange }) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="mt-4">
      <p className={label}><Req hint="After paying, take a screenshot of the confirmation and upload it here">Receipt screenshot</Req></p>
      <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-teal-deep/50 bg-tiffany/15 p-4 transition-colors duration-150 hover:border-teal-deep hover:bg-tiffany/30 has-focus-visible:ring-4 has-focus-visible:ring-tiffany/60 has-user-invalid:border-[#a3402a] has-user-invalid:bg-[#fdf3f0]">
        <input
          type="file" accept="image/*" required className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            if (f && f.size > 5 * 1024 * 1024) {
              e.target.value = "";
              alert("That image is over 5 MB. Please choose a smaller screenshot.");
              return onChange(null);
            }
            onChange(f);
          }}
        />
        {preview ? (
          <img src={preview} alt="Your receipt" className="size-16 shrink-0 rounded-lg object-cover ring-1 ring-espresso/15" />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-white text-teal-deep ring-1 ring-espresso/10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-7">
              <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
            </svg>
          </span>
        )}
        <span className="min-w-0 text-sm">
          <span className="block font-bold text-teal-deep">{file ? "Receipt added ✓" : "Tap to upload your receipt"}</span>
          <span className="block truncate text-espresso/65">{file ? `${file.name} · tap to change` : "Screenshot or photo, up to 5 MB"}</span>
        </span>
      </label>
    </div>
  );
}

// After the order is in: the ref, what happens next
function Placed({ placed, onDone }) {
  const check = PAYMENTS[placed.payment]?.proof;
  return (
    <div className="flex flex-1 flex-col items-center px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-tiffany/60 text-3xl text-teal-deep">✓</span>
      <p className="mt-5 font-display text-2xl font-semibold">Thank you! We've got your order.</p>
      <div className="mt-5 w-full">
        <CopyRef value={placed.ref} />
      </div>
      <div className="mt-5 w-full space-y-2 rounded-2xl bg-white p-4 text-left text-sm ring-1 ring-espresso/10">
        <p><span className="text-espresso/60">Total:</span> <strong className="tabular-nums">{peso(placed.total)}</strong> · {placed.payment === "cash" ? CASH[placed.mode] : PAYMENTS[placed.payment].label}</p>
        <p><span className="text-espresso/60">{MODES[placed.mode]}:</span> <strong>{placed.when}</strong></p>
        {placed.mode === "delivery" && <p><span className="text-espresso/60">Deliver to:</span> {placed.address}</p>}
      </div>
      <p className="mt-5 text-sm text-espresso/80">
        {check
          ? "We'll check your payment and start preparing as soon as it's confirmed. We'll call or text you if anything's off."
          : "Please have your cash ready. We'll call or text you if anything comes up."}
      </p>
      <p className="mt-2 text-xs text-espresso/60">We've also saved it on this phone under Track order › Your recent orders.</p>
      <Link to={`/track?ref=${placed.ref}`} onClick={onDone} className="mt-8 rounded-full bg-teal-deep px-8 py-3.5 font-bold text-cream">
        Track this order
      </Link>
      <button type="button" onClick={onDone} className="mt-3 text-sm font-bold text-teal-deep underline underline-offset-4">Back to the menu</button>
    </div>
  );
}

function PayIcon({ kind }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "size-6" };
  if (kind === "gcash")
    return <svg {...common}><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" /></svg>;
  if (kind === "cash")
    return <svg {...common}><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5v5M18 9.5v5" /></svg>;
  return <svg {...common}><path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>;
}
