import { useEffect, useRef, useState } from "react";
import { addDays, todayPH } from "../lib/booking";

// The order's date: Today / Tomorrow chips for the usual case, and a calendar for pre-orders (any future date).
// The calendar opens inline under the chips, so it scrolls with the cart drawer instead of floating over it.
// value: "YYYY-MM-DD" (Manila); onChange(date). todayOpen: false once today's last slot has passed.
export default function DatePicker({ value, onChange, todayOpen = true }) {
  const today = todayPH();
  const tomorrow = addDays(today, 1);
  const [open, setOpen] = useState(false);
  const later = value !== today && value !== tomorrow;

  const chip =
    "rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors duration-150 border-espresso/15 bg-white hover:border-teal aria-pressed:border-teal-deep aria-pressed:bg-teal-deep aria-pressed:text-cream";

  return (
    <div>
      <div role="group" aria-label="Day" className="flex flex-wrap gap-2">
        {todayOpen && (
          <button type="button" aria-pressed={value === today} onClick={() => (onChange(today), setOpen(false))} className={chip}>
            Today
          </button>
        )}
        <button type="button" aria-pressed={value === tomorrow} onClick={() => (onChange(tomorrow), setOpen(false))} className={chip}>
          Tomorrow
        </button>
        <button type="button" aria-pressed={later} aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${chip} inline-flex items-center gap-2`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-4">
            <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          {later ? longDate(value) : "Pre-order"}
        </button>
      </div>
      {open && (
        <Calendar
          value={value}
          min={todayOpen ? today : tomorrow}
          onPick={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const weekday = (date) => new Date(date + "T00:00:00Z").getUTCDay();
export const longDate = (date) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-PH", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

// Month grid. Days before `min` are disabled; there is no last day. Arrow keys move a day/week, Enter picks.
function Calendar({ value, min, onPick }) {
  const start = value >= min ? value : min;
  const [view, setView] = useState({ y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 });
  const [focus, setFocus] = useState(start);
  const grid = useRef(null);
  const moved = useRef(false); // only take focus after the guest uses the keyboard in the grid

  useEffect(() => {
    if (moved.current) grid.current?.querySelector(`[data-date="${focus}"]`)?.focus();
  }, [focus, view]);

  const first = iso(view.y, view.m, 1);
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells = [...Array(weekday(first)).fill(null), ...Array.from({ length: days }, (_, i) => iso(view.y, view.m, i + 1))];
  const atMin = first <= min.slice(0, 8) + "01";
  const shift = (n) => setView(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));

  function key(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(focus, step);
    if (next < min) return;
    moved.current = true;
    setFocus(next);
    if (next.slice(0, 7) !== first.slice(0, 7)) setView({ y: +next.slice(0, 4), m: +next.slice(5, 7) - 1 });
  }

  return (
    <div className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-espresso/10">
      <div className="flex items-center justify-between px-1">
        <button type="button" onClick={() => shift(-1)} disabled={atMin} aria-label="Previous month" className="grid size-9 place-items-center rounded-full text-teal-deep hover:bg-tiffany/30 disabled:opacity-30 disabled:hover:bg-transparent">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="size-5"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        <p aria-live="polite" className="font-display text-lg font-semibold">{MONTHS[view.m]} {view.y}</p>
        <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid size-9 place-items-center rounded-full text-teal-deep hover:bg-tiffany/30">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="size-5"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>
      <div ref={grid} role="grid" aria-label={`${MONTHS[view.m]} ${view.y}`} onKeyDown={key} className="mt-2 grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w) => (
          <span key={w} role="columnheader" className="pb-1 text-[11px] font-bold tracking-wider text-espresso/50 uppercase">{w}</span>
        ))}
        {cells.map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              data-date={d}
              disabled={d < min}
              tabIndex={d === focus ? 0 : -1}
              aria-pressed={d === value}
              aria-label={longDate(d)}
              onClick={() => onPick(d)}
              className={`aspect-square rounded-full text-sm font-semibold tabular-nums transition-colors duration-150 outline-none hover:bg-tiffany/40 focus-visible:ring-2 focus-visible:ring-teal disabled:text-espresso/25 disabled:hover:bg-transparent aria-pressed:bg-teal-deep aria-pressed:text-cream ${d === todayPH() ? "ring-1 ring-teal-deep/40" : ""}`}
            >
              {+d.slice(8)}
            </button>
          ) : (
            <span key={`x${i}`} />
          )
        )}
      </div>
      <p className="mt-2 px-1 text-xs text-espresso/60">Pre-order for any date. Tuesdays we close at 3 PM.</p>
    </div>
  );
}
