import { useEffect, useRef, useState } from "react";
import { AddButton, CartDrawer, CartPill, ItemPicker } from "../components/Cart";
import { DRINKS, FOOD, HOURS } from "../data/menu";
import { pruneCart, useCart } from "../lib/cart";
import { fmtTime, itemLine, nameOf, photoOf, setLiveMenu } from "../lib/order";
import { useOneLine } from "../lib/oneLine";

// Drinks lead (coffee, signatures, non-coffee), then Halo Halo, then the rest of the food in menu order
const CATEGORIES = [...DRINKS, ...FOOD.filter((c) => c.id === "dessert"), ...FOOD.filter((c) => c.id !== "dessert")];
const isDrink = (c) => DRINKS.some((d) => d.id === c.id);

const STEPS = ["Pick from the menu", "Pickup, dine-in or delivery", "Pay by GCash or bank transfer"];

// /menu (and /order): the full menu with a cart. Tap a card for details, + to add; the bar at the bottom opens the cart.
export default function OrderPage() {
  const titleRef = useOneLine();
  const [picking, setPicking] = useState(null); // item whose details/options are open
  const [cartOpen, setCartOpen] = useState(false);
  // today's prices, sold-out items and photos from the dashboard's Inventory; menu.js prices show until then.
  // Photos wait for it (a fast, edge-cached call), so a card never loads its built-in photo and then an uploaded one.
  const [menuSettled, setMenuSettled] = useState(false);
  useEffect(() => {
    fetch("/api/menu")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((rows) => {
        setLiveMenu(rows);
        pruneCart();
      })
      .catch(() => {}) // checkout re-prices on the server anyway
      .finally(() => setMenuSettled(true));
  }, []);
  // what can be ordered right now, by category; empty categories drop out
  const shown = CATEGORIES.map((c) => ({ ...c, items: c.items.filter(itemLine) })).filter((c) => c.items.length);
  const active = useActiveSection(shown.map((c) => c.id).join(" "));

  // how many of each item are already in the cart, for the "2 in order" badges
  const inCart = {};
  for (const l of useCart()) inCart[l.itemId] = (inCart[l.itemId] ?? 0) + l.qty;

  return (
    <>
      <section className="px-4 pt-24 sm:px-8 md:pt-32">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-bold tracking-[0.3em] text-teal-deep uppercase">Menu &amp; order</p>
          <h1 ref={titleRef} className="mt-3 font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-tight font-semibold">
            Order ahead, <span className="brush">skip the wait.</span>
          </h1>
          <ol className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-tiffany text-xs font-bold text-espresso">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-espresso/70">
            Order for today, or pre-order for any date · Open {fmtTime(HOURS.open)} – {fmtTime(HOURS.close)} (Tue to {fmtTime(HOURS.closeOn[2])}) · Delivery around Moalboal
          </p>
        </div>
      </section>

      <CategoryMenu categories={shown} active={active} />

      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-10 pb-32 sm:px-8">
        {!shown.length && <p className="text-espresso/70">The kitchen has nothing on the online menu right now. Please check back soon.</p>}
        {shown.map((c, i) => (
          <section key={c.id} id={c.id} aria-labelledby={`h-${c.id}`} className="scroll-mt-32">
            {(i === 0 || isDrink(c) !== isDrink(shown[i - 1])) && <GroupBanner drinks={isDrink(c)} />}
            <CategoryTitle id={`h-${c.id}`}>{c.name}</CategoryTitle>
            {c.note && <p className="mt-2 text-espresso/70">{c.note}</p>}
            <ul className={`mt-6 grid gap-3 ${c.items.length > 1 ? "md:grid-cols-2" : "md:max-w-[calc(50%-0.375rem)]"} ${isDrink(c) ? "lg:grid-cols-3" : ""}`}>
              {c.items.map((it) => (
                <li key={it.id}>
                  <ItemCard item={it} count={inCart[it.id]} onPick={setPicking} ready={menuSettled} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <CartPill onOpen={() => setCartOpen(true)} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <ItemPicker item={picking} onClose={() => setPicking(null)} />
    </>
  );
}

// One menu item. The name is a button stretched over the card (details); + sits above it (quick add).
function ItemCard({ item, count, onPick, ready }) {
  // until the live menu settles, hold the built-in photo's place with a blank tile
  const src = ready ? photoOf(item) : null;
  return (
    <article className="relative flex h-full gap-4 rounded-2xl bg-white/60 p-4 ring-1 ring-espresso/10 transition-shadow duration-150 has-[h3_button:hover]:ring-teal has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-teal">
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-display text-lg leading-snug font-semibold">
          <button type="button" onClick={() => onPick(item)} className="text-left outline-none after:absolute after:inset-0 after:rounded-2xl">
            {nameOf(item)}
          </button>
        </h3>
        {item.desc && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-espresso/70">{item.desc}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
          <span className="font-bold text-teal-deep tabular-nums">₱{itemLine(item).unit}</span>
          {item.options && <span className="text-xs text-espresso/60">Options available</span>}
          {count > 0 && <span className="rounded-full bg-tiffany/60 px-2 py-0.5 text-xs font-bold text-espresso">{count} in order</span>}
        </div>
      </div>
      {src || (!ready && item.img) ? (
        <div className="pointer-events-none relative shrink-0 self-start">
          {src ? (
            <img src={src} alt="" width="112" height="112" loading="lazy" decoding="async" className="size-24 rounded-xl bg-espresso/5 object-cover sm:size-28" />
          ) : (
            <div className="size-24 rounded-xl bg-espresso/5 sm:size-28" />
          )}
          <AddButton item={item} onPick={onPick} className="pointer-events-auto absolute -right-2 -bottom-2 z-10" />
        </div>
      ) : (
        <AddButton item={item} onPick={onPick} className="relative z-10 self-end" />
      )}
    </article>
  );
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Sticky bar with one dropdown: it names the section you're reading, and picking a category jumps there.
// Categories are grouped under Drinks and Food. A jump replaces the URL hash instead of pushing history,
// so Back leaves the page, not the section. Keyboard: arrows move, Enter picks, Esc closes.
function CategoryMenu({ categories, active }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0); // highlighted option while open
  const wrap = useRef(null);
  const list = useRef(null);
  const current = categories.find((c) => c.id === active) ?? categories[0];
  const groups = [
    ["Drinks", categories.filter(isDrink)],
    ["Food", categories.filter((c) => !isDrink(c))],
  ].filter(([, cs]) => cs.length);
  const flat = groups.flatMap(([, cs]) => cs);

  // close on a tap outside
  useEffect(() => {
    if (!open) return;
    const away = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${hi}"]`)?.focus();
  }, [open, hi]);

  function openAt() {
    setHi(Math.max(0, flat.findIndex((c) => c.id === current?.id)));
    setOpen(true);
  }
  function go(c) {
    setOpen(false);
    document.getElementById(c.id)?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" });
    history.replaceState(null, "", `#${c.id}`);
  }
  function key(e) {
    if (e.key === "Escape") return (setOpen(false), wrap.current.querySelector("button").focus());
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setHi((h) => (h + step + flat.length) % flat.length);
    }
    if (e.key === "Home") setHi(0);
    if (e.key === "End") setHi(flat.length - 1);
  }

  if (!current) return null;
  return (
    <nav aria-label="Menu categories" className="sticky top-16 z-30 mt-8 border-y border-espresso/10 bg-cream/90 backdrop-blur">
      <div ref={wrap} className="relative mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-8" onKeyDown={open ? key : undefined}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openAt())}
          onKeyDown={(e) => !open && (e.key === "ArrowDown" || e.key === "ArrowUp") && (e.preventDefault(), openAt())}
          className="inline-flex min-w-[12rem] items-center justify-between gap-3 rounded-full bg-teal-deep py-2 pr-3 pl-5 font-semibold text-cream shadow-sm transition-transform duration-150 active:scale-[0.98]"
        >
          <span className="flex items-center gap-2.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase ${isDrink(current) ? "bg-tiffany text-espresso" : "bg-cream text-teal-deep"}`}>
              <GroupIcon drinks={isDrink(current)} className="size-3.5" />
              {isDrink(current) ? "Drinks" : "Food"}
            </span>
            {current.name}
          </span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className={`size-5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {open && (
          <div
            ref={list}
            role="listbox"
            aria-label="Jump to a category"
            className="absolute top-full left-4 mt-2 max-h-[min(72vh,34rem)] w-[min(21rem,calc(100vw-2rem))] origin-top space-y-2 overflow-y-auto rounded-2xl bg-cream p-2 shadow-2xl ring-1 ring-espresso/10 sm:left-8"
            style={{ animation: reduced() ? undefined : "menu-in 160ms cubic-bezier(0.23, 1, 0.32, 1)" }}
          >
            {groups.map(([name, cs]) => (
              <div
                key={name}
                role="group"
                aria-label={name}
                className={`overflow-hidden rounded-xl ring-1 ${name === "Drinks" ? "bg-tiffany/20 ring-tiffany/60" : "bg-parchment/60 ring-espresso/10"}`}
              >
                <p className={`flex items-center gap-2 px-3 py-2 font-display text-base font-semibold ${name === "Drinks" ? "bg-tiffany/70 text-espresso" : "bg-teal-deep text-cream"}`}>
                  <GroupIcon drinks={name === "Drinks"} className="size-4" />
                  {name}
                  <span className="ml-auto font-sans text-xs font-bold opacity-70 tabular-nums">{cs.reduce((n, c) => n + c.items.length, 0)} items</span>
                </p>
                <div className="p-1">
                {cs.map((c) => {
                  const i = flat.indexOf(c);
                  const on = c.id === current.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="option"
                      data-i={i}
                      tabIndex={i === hi ? 0 : -1}
                      aria-selected={on}
                      onClick={() => go(c)}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), go(c))}
                      onMouseEnter={() => setHi(i)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left outline-none transition-colors duration-100 ${i === hi ? "bg-white/80 ring-1 ring-teal/40" : ""}`}
                    >
                      <span className={`flex-1 ${on ? "font-bold text-teal-deep" : "font-semibold"}`}>{c.name}</span>
                      <span className="text-xs text-espresso/50 tabular-nums">{c.items.length}</span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true" className={`size-4 text-teal-deep ${on ? "" : "invisible"}`}>
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    </button>
                  );
                })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}

function CategoryTitle({ id, children }) {
  const ref = useOneLine();
  return (
    <h2 ref={ref} id={id} className="font-display text-[clamp(1.6rem,3vw,2.2rem)] leading-tight font-semibold">
      <span className="brush">{children}</span>
    </h2>
  );
}

// Where the drinks start and the food starts, so the two halves of the menu read as two
function GroupBanner({ drinks }) {
  return (
    <div className={`mb-8 flex items-center gap-3 rounded-2xl px-5 py-4 ${drinks ? "bg-tiffany/45 text-espresso" : "bg-teal-deep text-cream"}`}>
      <span className={`grid size-10 place-items-center rounded-full ${drinks ? "bg-cream text-teal-deep" : "bg-cream/15 text-cream"}`}>
        <GroupIcon drinks={drinks} className="size-5" />
      </span>
      <div>
        <p className="font-display text-2xl leading-none font-semibold">{drinks ? "Drinks" : "Food"}</p>
        <p className="mt-1 text-sm opacity-80">{drinks ? "Coffee, signatures and non-coffee" : "Breakfast, plates, pasta, bowls and sweets"}</p>
      </div>
    </div>
  );
}

// cup for drinks, fork and knife for food
function GroupIcon({ drinks, className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {drinks ? (
        <path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V8ZM17 10h1.5a2.5 2.5 0 0 1 0 5H17M7 2.5c0 1 1 1.5 1 2.5M11 2.5c0 1 1 1.5 1 2.5" />
      ) : (
        <path d="M6 2.5v7a2 2 0 0 0 2 2v10M10 2.5v7a2 2 0 0 1-2 2M8 2.5v6M17 21.5V2.5c-2 1-3 3.5-3 6.5v4h3" />
      )}
    </svg>
  );
}

// id of the category section currently under the sticky bar
// ids: the shown sections' ids, space-separated (a string, so the effect re-runs only when the list changes)
function useActiveSection(ids) {
  const [active, setActive] = useState(ids.split(" ")[0]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-130px 0px -65% 0px" } // a band just below the header + chip bar
    );
    for (const id of ids.split(" ")) {
      const el = id && document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [ids]);
  return active;
}
