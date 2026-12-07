// Cloudflare Worker: serves the built site from dist/ (wrangler.jsonc › assets) and runs the api/ routes.
// The handlers are Web-standard (Request in, Response out) and read process.env, so this copies the
// Worker's variables and secrets there. Set them in Cloudflare › Settings › Variables and Secrets:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   the dashboard's Supabase project (same as the dashboard Worker)
//   SITE_URL (optional: the public URL in receipt links on the order board)
//   PAYMONGO_SECRET_KEY, PAYMONGO_WEBHOOK_SECRET  only once online payment (api/checkout.js) is back
import process from "node:process";
import * as menu from "../api/menu.js";
import * as order from "../api/order.js";
import * as photo from "../api/photo.js";
import * as proof from "../api/proof.js";
import * as status from "../api/status.js";
import * as track from "../api/track.js";
import * as webhook from "../api/paymongo-webhook.js";

// Orders are paid by GCash QR, bank transfer or cash and checked by hand (api/order.js). PayMongo checkout
// (api/checkout.js) and room booking (api/availability.js) stay off; the webhook stays for old sessions.
const ROUTES = { "/api/order": order, "/api/proof": proof, "/api/menu": menu, "/api/photo": photo, "/api/status": status, "/api/track": track, "/api/paymongo-webhook": webhook };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const route = ROUTES[pathname];
    if (!route) return pathname.startsWith("/api/") ? Response.json({ error: "Not found" }, { status: 404 }) : env.ASSETS.fetch(request);
    const handler = route[request.method];
    if (!handler) return Response.json({ error: "Method not allowed" }, { status: 405 });

    for (const [k, v] of Object.entries(env)) if (typeof v === "string") process.env[k] = v;
    try {
      return await handler(request);
    } catch (e) {
      console.error(pathname, e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  },
};
