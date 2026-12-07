// Orders placed in this browser, newest first, for one-tap tracking. [{ ref, when, at }]
const KEY = "wander-orders";
const MAX = 5;

export function recentOrders() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

export function rememberOrder(ref, when) {
  try {
    const next = [{ ref, when, at: Date.now() }, ...recentOrders().filter((o) => o.ref !== ref)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode: the confirmation still shows the ref
  }
}
