import { useState } from "react";

// The order reference, big, with Copy (and Share where the phone offers it). Guests need it to track
// their order or message us, so it shouldn't be easy to lose.
export default function CopyRef({ value, copyValue = value, compact = false }) {
  const [copied, setCopied] = useState(false);
  const share = typeof navigator !== "undefined" && navigator.share;

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue);
    } catch {
      // older browsers / no permission: select-and-copy fallback
      const t = Object.assign(document.createElement("textarea"), { value: copyValue, readOnly: true });
      t.style.cssText = "position:fixed;opacity:0";
      document.body.append(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const btn = "inline-flex items-center justify-center gap-1.5 rounded-full font-bold transition-transform duration-150 active:scale-[0.96]";
  if (compact)
    return (
      <span className="inline-flex items-center gap-2">
        <span className="font-mono text-sm font-bold tracking-wider select-all">{value}</span>
        <button type="button" onClick={copy} className={`${btn} border-2 border-teal-deep/40 px-2.5 py-0.5 text-xs text-teal-deep hover:bg-tiffany/40`}>
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </span>
    );

  return (
    <div className="w-full rounded-2xl border-2 border-dashed border-teal-deep/60 bg-tiffany/20 p-4 text-center">
      <p className="text-xs font-bold tracking-[0.2em] text-teal-deep uppercase">Your order reference</p>
      <p className="mt-1 font-mono text-[clamp(1.15rem,5.5vw,1.6rem)] font-bold tracking-wider break-all text-espresso select-all">{value}</p>
      <div className="mt-3 flex justify-center gap-2">
        <button type="button" onClick={copy} className={`${btn} bg-teal-deep px-5 py-2.5 text-sm text-cream`} aria-live="polite">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
            {copied ? <path d="m5 12 5 5L20 7" /> : <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>}
          </svg>
          {copied ? "Copied!" : "Copy reference"}
        </button>
        {share && (
          <button
            type="button"
            onClick={() => navigator.share({ title: "My Wander order", text: `Wander order reference: ${value}`, url: `${location.origin}/track?ref=${value}` }).catch(() => {})}
            className={`${btn} border-2 border-teal-deep px-5 py-2 text-sm text-teal-deep`}
          >
            Share / save
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-espresso/70">
        Copy it or take a screenshot of this screen. You'll need it on the <strong>Track order</strong> page or if you message us.
      </p>
    </div>
  );
}
