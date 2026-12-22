import { useEffect, useState } from "react";
import { Plane } from "./Logo";

// useState(false) for "sending the order", reset when the page comes back from the back-forward cache
// with the button still disabled.
export function useSending() {
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const reset = (e) => e.persisted && setSending(false);
    addEventListener("pageshow", reset);
    return () => removeEventListener("pageshow", reset);
  }, []);
  return [sending, setSending];
}

// Full-width submit button; its paper plane takes off while the order is sent.
export default function PayButton({ sending, children, note }) {
  return (
    <>
      <button
        type="submit"
        disabled={sending}
        className="relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-teal-deep px-6 py-4 font-bold text-cream transition-transform duration-150 ease-out active:scale-[0.98] disabled:cursor-wait"
      >
        {sending ? "Sending your order…" : children}
        <svg
          viewBox="-22 -10 24 20"
          aria-hidden="true"
          fill="currentColor"
          className={`size-5 transition-[translate,opacity] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] ${sending ? "translate-x-40 -translate-y-8 opacity-0" : ""}`}
        >
          <Plane />
        </svg>
      </button>
      {note && <p className="mt-3 text-center text-xs text-espresso/70">{note}</p>}
    </>
  );
}

// Shared form styles (cart, booking form). Fields are white with a solid border so they read as
// "fill me in" on the cream page; after the guest has touched one (or tried to send), a field that's
// still empty or wrong turns red (:user-invalid).
export const field =
  "w-full rounded-xl border-2 border-espresso/30 bg-white px-4 py-3 text-base text-espresso shadow-[inset_0_1px_2px_rgb(74_52_40/0.06)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-espresso/40 hover:border-espresso/45 focus:border-teal-deep focus:ring-4 focus:ring-tiffany/50 user-invalid:border-[#a3402a] user-invalid:bg-[#fdf3f0] user-invalid:ring-[#a3402a]/20";
export const label = "mb-1.5 block text-sm font-bold text-espresso";

// Label text with a required star or an "(optional)" hint
export function Req({ children, optional, hint }) {
  return (
    <>
      {children}
      {optional ? (
        <span className="ml-1 font-normal text-espresso/60">(optional)</span>
      ) : (
        <span className="ml-0.5 text-[#a3402a]" aria-hidden="true">*</span>
      )}
      {hint && <span className="mt-0.5 block text-xs font-normal text-espresso/65">{hint}</span>}
    </>
  );
}

// POST the order (and receipt screenshot) to /api/order. Resolves with { ref, ... }; throws with a message
// the guest can read.
export async function placeOrder(payload, proof) {
  const body = new FormData();
  body.set("order", JSON.stringify(payload));
  if (proof) body.set("proof", proof);
  // a dropped connection makes fetch throw "Failed to fetch": say what that means instead
  const r = await fetch("/api/order", { method: "POST", body }).catch(() => {
    throw new Error("We couldn't reach the cafe. Check your connection and try again.");
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ref) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

// PayMongo checkout (POST /api/checkout, then off to the hosted page). Only the room-booking form uses it,
// and that stays offline until the B&B goes online; the route is off in worker/index.js.
export async function startCheckout(payload) {
  const r = await fetch("/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.url) throw new Error(data.error || "Something went wrong. Please try again.");
  window.location.assign(data.url);
}
