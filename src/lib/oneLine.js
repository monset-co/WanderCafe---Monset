import { useLayoutEffect, useRef } from "react";

// Big headings stay on one line on phones: below 640 px the heading doesn't wrap, and its font shrinks
// just enough to fit the width it has. Tablets and desktops keep the heading's own size and wrapping.
// const ref = useOneLine(); <h1 ref={ref} ...>
const PHONE = "(max-width: 639.98px)";

export function useOneLine() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const mq = matchMedia(PHONE);
    let lastWidth = -1;

    const fit = () => {
      el.style.fontSize = "";
      el.style.whiteSpace = "";
      if (!mq.matches) return;
      // the room is measured while the heading still wraps: a grid or flex parent would otherwise
      // grow to fit the unwrapped line and there'd be nothing to shrink to
      const cs = getComputedStyle(box);
      const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.whiteSpace = "nowrap";
      const over = el.scrollWidth / room;
      if (over > 1) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) / over) * 0.97}px`;
    };

    fit();
    // refit when the width changes (rotation, resize), not when our own refit changes the height
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w !== lastWidth) (lastWidth = w), fit();
    });
    ro.observe(box);
    document.fonts?.ready.then(fit); // the display font loads after first paint and is wider than the fallback
    mq.addEventListener("change", fit);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", fit);
    };
  }, []);
  return ref;
}
