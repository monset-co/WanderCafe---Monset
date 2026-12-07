import { useEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

// A tiny router on the History API: three pages don't need a routing library.
// Every page change runs inside a View Transition (see index.css), so the old page fades out,
// the new one rises in, and a paper plane crosses the screen. Browsers without View Transitions
// (or reduced motion) just swap instantly.

const listeners = new Set();
const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach((fn) => fn());

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);

function transition(update) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) return update();
  const html = document.documentElement;
  const vt = document.startViewTransition(() => {
    html.classList.add("vt-flying"); // the plane exists only in the "new" snapshot, so it flies in
    flushSync(update); // React must render the new page before the browser takes its snapshot
  });
  vt.finished.finally(() => html.classList.remove("vt-flying"));
}

export function navigate(to) {
  const url = new URL(to, location.href);
  if (url.pathname === location.pathname) {
    // same page: just glide to the section, no page transition
    if (url.hash) document.querySelector(url.hash)?.scrollIntoView({ behavior: "smooth" });
    else scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  transition(() => {
    current = url.pathname;
    history.pushState(null, "", url);
    emit();
    // A section on another page (/#location from /menu): the new page may not be in the DOM yet, so the
    // page scrolls itself there once mounted (useHashScroll). Without a hash, start at the top.
    const target = url.hash && document.querySelector(url.hash);
    if (target) target.scrollIntoView();
    else if (!url.hash) scrollTo(0, 0);
  });
}

// Back/Forward between pages animates; a hash-only step (same page, e.g. #rooms) doesn't fly the plane
let current = location.pathname;
addEventListener("popstate", () => {
  if (location.pathname === current) return;
  current = location.pathname;
  transition(emit);
});

// For pages with sections: on mount, scroll to the section in the URL's hash (e.g. /#location),
// which navigate() can't do when it arrives from another page before this one has rendered.
export function useHashScroll() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id) return;
    const go = () => document.getElementById(id)?.scrollIntoView();
    go();
    const t = setTimeout(go, 400); // again once photos and fonts have settled the layout
    return () => clearTimeout(t);
  }, []);
}

// <a> that navigates in-app; modified clicks (new tab etc.) still behave like normal links
export function Link({ to, onClick, ...props }) {
  return (
    <a
      href={to}
      aria-current={to === location.pathname ? "page" : undefined}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}
