import { useCallback, useEffect, useState } from "react";
import CopyRef from "../components/CopyRef";
import { field, label } from "../components/PayButton";
import { fmtTime } from "../lib/order";
import { recentOrders } from "../lib/recent";
import { Link } from "../lib/router";
import { useOneLine } from "../lib/oneLine";

const METHOD = { gcash: "GCash", bank_transfer: "bank transfer", online: "online payment" };
const DONE = { pickup: "Picked up", "dine-in": "Served", delivery: "Delivered" };
const POLL_MS = 15000;

const clock = (iso) => iso && new Date(iso).toLocaleTimeString("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
const dayLabel = (date) => {
  const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 32 * 36e5).toISOString().slice(0, 10);
  return date === today ? "today" : date === tomorrow ? "tomorrow" : new Date(date + "T00:00:00").toLocaleDateString("en-PH", { month: "short", day: "numeric" });
};

// /track: is my payment confirmed, is it on the way, is it done? Follows what staff tap on the dashboard's
// order board (Confirm payment, Out for delivery, Done). Checks again every 15 s while the tab is open.
export default function TrackPage() {
  const titleRef = useOneLine();
  const [input, setInput] = useState(() => new URLSearchParams(location.search).get("ref") ?? "");
  const [ref, setRef] = useState(input.trim().toUpperCase());
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState(null);
  const recent = recentOrders();

  const load = useCallback(async (r, quiet) => {
    if (!r) return;
    if (!quiet) setLoading(true);
    try {
      const res = await fetch(`/api/track?ref=${encodeURIComponent(r)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't check your order. Please try again.");
      setOrder(data);
      setError("");
      setCheckedAt(Date.now());
    } catch (e) {
      if (!quiet) (setOrder(null), setError(e.message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ref) return;
    load(ref);
    const timer = setInterval(() => document.visibilityState === "visible" && load(ref, true), POLL_MS);
    const wake = () => document.visibilityState === "visible" && load(ref, true);
    document.addEventListener("visibilitychange", wake);
    return () => (clearInterval(timer), document.removeEventListener("visibilitychange", wake));
  }, [ref, load]);

  const track = (r) => {
    const clean = r.trim().toUpperCase();
    setInput(clean);
    setRef(clean);
    history.replaceState(null, "", clean ? `/track?ref=${clean}` : "/track");
  };

  return (
    <section className="px-4 pt-24 pb-24 sm:px-8 md:pt-32">
      <div className="mx-auto max-w-xl">
        <p className="text-xs font-bold tracking-[0.3em] text-teal-deep uppercase">Track order</p>
        <h1 ref={titleRef} className="mt-3 font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-tight font-semibold">
          Where's <span className="brush">my order?</span>
        </h1>

        <form
          className="mt-8 flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            track(input);
          }}
        >
          <div className="flex-1">
            <label htmlFor="t-ref" className={label}>Order reference</label>
            <input
              id="t-ref" className={`${field} font-mono uppercase`} placeholder="WDO-…" autoComplete="off" spellCheck={false}
              value={input} onChange={(e) => setInput(e.target.value)} required
            />
          </div>
          <button className="h-[3.25rem] rounded-xl bg-teal-deep px-5 font-bold text-cream transition-transform duration-150 active:scale-[0.97]">Track</button>
        </form>

        {recent.length > 0 && (
          <div className="mt-4">
            <p className="text-sm text-espresso/70">Your recent orders on this phone:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {recent.map((o) => (
                <button
                  key={o.ref}
                  type="button"
                  onClick={() => track(o.ref)}
                  aria-pressed={o.ref === ref}
                  className="rounded-full border-2 border-teal-deep/30 px-3 py-1.5 text-left text-xs font-semibold text-teal-deep transition-colors hover:bg-tiffany/40 aria-pressed:border-teal-deep aria-pressed:bg-teal-deep aria-pressed:text-cream"
                >
                  <span className="font-mono">{o.ref}</span>
                  {o.when && <span className="ml-1.5 font-normal opacity-80">{o.when}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p role="alert" className="mt-6 rounded-2xl bg-[#fdf3f0] p-4 text-sm font-semibold text-[#a3402a] ring-1 ring-[#a3402a]/25">{error}</p>}
        {loading && !order && <p className="mt-8 text-espresso/70">Checking your order…</p>}
        {order && <Progress order={order} />}
        {order && (
          <div className="mt-4 flex items-center justify-between text-xs text-espresso/60">
            <span aria-live="polite">Updated {clock(new Date(checkedAt).toISOString())} · refreshes on its own</span>
            <button type="button" onClick={() => load(ref)} className="font-bold text-teal-deep underline underline-offset-4">Refresh</button>
          </div>
        )}
        {!ref && !recent.length && (
          <p className="mt-8 text-sm text-espresso/70">
            Your reference is on the confirmation after you order. No order yet? <Link to="/menu" className="font-bold text-teal-deep underline underline-offset-4">See the menu</Link>
          </p>
        )}
      </div>
    </section>
  );
}

function Progress({ order: o }) {
  const delivery = o.mode === "delivery";
  const paid = o.payment === "confirmed";
  const steps = [
    { key: "received", title: "Order received", note: `${{ pickup: "Pickup", "dine-in": "Dine-in", delivery: "Delivery" }[o.mode]} ${dayLabel(o.date)} at ${fmtTime(o.time)}`, done: true, at: o.placedAt },
    {
      key: "pay",
      title: paid ? "Payment confirmed" : "Confirming your payment",
      note: paid ? `Your ${METHOD[o.method] ?? "payment"} has been checked. Thank you!` : `We're checking your ${METHOD[o.method] ?? "payment"} receipt. This usually takes a few minutes.`,
      done: paid,
      at: o.paidAt,
    },
    delivery && {
      key: "out",
      title: "Out for delivery",
      note: o.dispatched ? "Our rider is on the way to your pin." : "The rider leaves once your food is ready.",
      done: o.dispatched || o.completed,
      at: o.dispatchedAt,
    },
    { key: "done", title: DONE[o.mode] ?? "Completed", note: o.completed ? "Enjoy, and thank you for ordering from Wander!" : "", done: o.completed, at: o.completedAt },
  ].filter(Boolean);
  const current = steps.findIndex((s) => !s.done);

  if (o.denied)
    return (
      <div className="mt-8 rounded-3xl bg-white p-6 ring-1 ring-espresso/10">
        <CopyRef value={o.ref} compact />
        <p className="mt-3 font-display text-2xl font-semibold text-[#a3402a]">We couldn't accept this order</p>
        <div className="mt-4 rounded-2xl bg-[#fdf3f0] p-4 ring-1 ring-[#a3402a]/25">
          <p className="text-xs font-bold tracking-wider text-[#a3402a] uppercase">Reason</p>
          {o.denied.reason && <p className="mt-1 font-semibold">{o.denied.reason}</p>}
          {o.denied.note && <p className="mt-1 text-sm break-words whitespace-pre-line text-espresso/80">{o.denied.note}</p>}
        </div>
        <p className="mt-4 text-sm text-espresso/75">If you already paid, please message us with your reference.</p>
        <Link to="/menu" className="mt-5 inline-block rounded-full bg-teal-deep px-6 py-3 font-bold text-cream">Order again</Link>
      </div>
    );

  if (o.cancelled)
    return (
      <div className="mt-8 rounded-3xl bg-white p-6 ring-1 ring-espresso/10">
        <CopyRef value={o.ref} compact />
        <p className="mt-3 font-display text-2xl font-semibold text-[#a3402a]">This order was cancelled</p>
        <p className="mt-2 text-sm text-espresso/75">If you think that's a mistake or you already paid, please message us with your reference.</p>
      </div>
    );

  return (
    <div className="mt-8 rounded-3xl bg-white p-6 ring-1 ring-espresso/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CopyRef value={o.ref} compact />
        <p className={`rounded-full px-3 py-1 text-xs font-bold ${o.completed ? "bg-tiffany/60 text-espresso" : "bg-teal-deep text-cream"}`}>
          {o.completed ? "Completed" : steps[current]?.title ?? "In progress"}
        </p>
      </div>
      <ol className="mt-6">
        {steps.map((s, i) => {
          const state = s.done ? "done" : i === current ? "now" : "later";
          return (
            <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden="true" className={`absolute top-8 bottom-0 left-[0.9rem] w-0.5 ${s.done ? "bg-teal-deep" : "bg-espresso/15"}`} />}
              <span
                aria-hidden="true"
                className={`relative grid size-7.5 shrink-0 place-items-center rounded-full text-sm font-bold ${
                  state === "done" ? "bg-teal-deep text-cream" : state === "now" ? "bg-tiffany text-espresso ring-4 ring-tiffany/40 motion-safe:animate-pulse" : "bg-espresso/10 text-espresso/50"
                }`}
              >
                {state === "done" ? "✓" : i + 1}
              </span>
              <div className="pt-0.5">
                <p className={`font-semibold ${state === "later" ? "text-espresso/50" : ""}`}>
                  {s.title}
                  <span className="sr-only">{state === "done" ? " (done)" : state === "now" ? " (in progress)" : " (not yet)"}</span>
                  {s.done && s.at && !s.info && <span className="ml-2 text-xs font-normal text-espresso/60">{clock(s.at)}</span>}
                </p>
                {s.note && <p className={`mt-0.5 text-sm ${state === "later" ? "text-espresso/45" : "text-espresso/70"}`}>{s.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
