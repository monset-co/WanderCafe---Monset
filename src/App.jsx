import { useCallback, useState } from "react";
import { MotionConfig } from "motion/react";
import Loader from "./components/Loader";
import { Mark, Plane, Wordmark } from "./components/Logo";
import PaymentResult from "./components/PaymentResult";
import { HOURS } from "./data/menu";
import { cartSummary, useCart } from "./lib/cart";
import { fmtTime } from "./lib/order";
import { Link, usePath } from "./lib/router";
import Home from "./pages/Home";
import OrderPage from "./pages/OrderPage";
import TrackPage from "./pages/TrackPage";

// "/" is the landing page (the place: cafe, B&B, amenities, location); "/menu" is the menu and ordering.
// "/order" stays as an alias for old links; "/track" follows an order (payment, delivery, done). Room booking (pages/StayPage, components/BookingForm) is kept
// in the repo but not routed until the B&B goes online; the staff screen is the dashboard's order board.
const PAGES = { "/": Home, "/menu": OrderPage, "/order": OrderPage, "/track": TrackPage };
const isMenu = (path) => PAGES[path] === OrderPage;

export default function App() {
  const path = usePath();
  const Page = PAGES[path] ?? Home;

  // the loader only greets visitors who arrive on the landing page
  const [loading, setLoading] = useState(() => (PAGES[location.pathname] ?? Home) === Home);
  const [ready, setReady] = useState(!loading); // true once the loader starts lifting
  const lift = useCallback(() => setReady(true), []);
  const done = useCallback(() => setLoading(false), []);

  return (
    <MotionConfig reducedMotion="user">
      {loading && <Loader onLift={lift} onDone={done} />}
      <Nav path={path} />
      {/* view-transition-name "page" (index.css): this is the part that fades between pages */}
      <div className="vt-page">
        <main key={isMenu(path) ? "/menu" : path}>
          <Page ready={ready} />
        </main>
        <Footer />
      </div>
      <PaymentResult />
      {/* only rendered into the "new" snapshot of a page change, where it flies across (index.css) */}
      <svg className="vt-plane" viewBox="-22 -10 24 20" aria-hidden="true" fill="currentColor">
        <Plane />
      </svg>
    </MotionConfig>
  );
}

const tab = "whitespace-nowrap transition-colors duration-150 hover:text-teal aria-[current=page]:text-teal";

function Nav({ path }) {
  const { count } = cartSummary(useCart());
  const menu = isMenu(path);
  return (
    <header className="vt-header fixed inset-x-0 top-0 z-40 border-b border-espresso/10 bg-cream/85 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link to="/" aria-label="Wander, home" className="h-8 shrink-0 text-teal-deep sm:h-10">
          <Wordmark tagline={false} className="h-full text-base" />
        </Link>
        <div className="flex items-center gap-4 text-sm font-semibold sm:gap-6">
          <p className="hidden text-espresso/70 lg:block">Open {fmtTime(HOURS.open)} – {fmtTime(HOURS.close)}, Tue to {fmtTime(HOURS.closeOn[2])}</p>
          <Link to="/" className={`${tab} hidden sm:block`}>Home</Link>
          <Link to="/track" className={tab}>
            <span className="sm:hidden">Track</span>
            <span className="hidden sm:inline">Track order</span>
          </Link>
          <Link to="/#location" className={`${tab} hidden sm:block`}>Visit us</Link>
          <Link
            to="/menu"
            aria-current={menu ? "page" : undefined}
            className="flex items-center rounded-full bg-teal-deep px-4 py-2 whitespace-nowrap text-cream transition-[transform,background-color] duration-150 active:scale-[0.97] aria-[current=page]:bg-teal-deep/85 aria-[current=page]:ring-2 aria-[current=page]:ring-tiffany"
          >
            Order now
            {count > 0 && (
              <span aria-label={`${count} in your order`} className="ml-2 inline-grid min-w-5 place-items-center rounded-full bg-tiffany px-1.5 text-xs text-espresso tabular-nums">{count}</span>
            )}
          </Link>
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bg-espresso px-4 py-16 text-cream sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <div className="h-24 text-tiffany">
          <Wordmark className="h-full text-2xl" />
        </div>
        <div className="space-y-4 text-sm text-cream/75 md:text-right">
          <div className="flex gap-5 font-semibold text-cream md:justify-end">
            <Link to="/menu" className="hover:text-tiffany">Menu &amp; order</Link>
            <Link to="/track" className="hover:text-tiffany">Track order</Link>
            <Link to="/#location" className="hover:text-tiffany">Find us</Link>
          </div>
          <p>Open daily, {fmtTime(HOURS.open)} to {fmtTime(HOURS.close)}; Tuesdays to {fmtTime(HOURS.closeOn[2])}</p>
          <p className="font-display text-lg text-cream">Good food. Slow moments. Better together.</p>
          <p className="tracking-[0.2em] uppercase">Made with care · Served with heart · Made for you</p>
        </div>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl items-center gap-3 border-t border-cream/15 pt-6 text-xs text-cream/50">
        <Mark className="size-5" title="" />© {new Date().getFullYear()} Wander Cafe + B&amp;B
      </div>
    </footer>
  );
}
