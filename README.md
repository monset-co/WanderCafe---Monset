# Wander Cafe + B&B: online ordering

Find your pause. A landing page for the cafe and B&B (`/`, with the loading screen) and a menu you can order from (`/menu`; `/order` still works): pickup, dine-in, or **delivery around Moalboal** to the guest's exact map pin.

**Payment is by hand for now, GCash or bank transfer only (no cash):** GCash by the WanderCafe QR (`public/gcash-qr.jpg`) or to 0977 817 0076 (Trisha Fleur O.), or bank transfer by the LANDBANK InstaPay QR (`public/landbank-qr.jpg`); both are shown in `src/components/Cart.jsx`. Every order needs a receipt screenshot and goes straight onto the dashboard's order board as *payment to verify*, with the guest's phone, notes and, for delivery, the rider's directions and a Google Maps link to the pin. Guests can order for today or pre-order for any future date (calendar in `src/components/DatePicker.jsx`). Delivery is inside a circle shifted inland from the cafe (`DELIVERY` in `src/lib/order.js`); its fees are the DL01-DL03 products, edited in the dashboard's Inventory › Delivery fees. PayMongo (`api/checkout.js`, `api/paymongo-webhook.js`) is kept but switched off.

Room booking (`src/pages/StayPage.jsx`, `src/components/BookingForm.jsx`) is kept in the repo but not shown.

Stack: Vite + React + Tailwind v4, a Cloudflare Worker (`worker/index.js`) serving the site and the `api/` routes, and the **dashboard's** Supabase project (WanderCafeDashboard-Monset).

## How it fits with the dashboard

Both apps use one Supabase project; the dashboard owns its schema.

- **Menu names, prices and availability come from the dashboard's Inventory.** (Names: except the Filipino plate and Crispy Pata, whose choices are separate products, so they keep menu.js's name.) Each item in `src/data/menu.js` has a POS `code` (CC01, FP02…). The page loads `/api/menu`, and checkout re-prices every order from Inventory on the server. To rename an item or change a price, change it in the dashboard (the site picks it up within a minute). To take something off the website, switch it off (inactive) in Inventory. An item whose code isn't in Inventory doesn't show.
- **`menu.js` still holds what Inventory doesn't:** photos, descriptions, choices (Spicy/Mild, ulam, add-ons) and categories. Its prices are only a fallback while the live menu loads.
- **An order becomes a POS sale on the dashboard's order board at once.** `api/order.js` saves it in `orders`, uploads the receipt to the private `payment-proofs` bucket, and calls the dashboard's `record_web_order(..., p_verified => false)` (its schema.sql section 12 and `supabase/migrations/20261207000000_manual_payments_delivery.sql`), which rings it up with the time, phone, notes, payment method and delivery details. `orders.status` is `to_verify` until the dashboard gets a verify button.
- **Receipt links** in the order note go to `/api/proof?t=<token>`, which redirects to a 2-minute signed link; the bucket itself stays private.

Adding a menu item: add a product in the dashboard's Inventory, then add the item to `menu.js` with the same `code` (and a photo in `public/food/`).

## Run it

```bash
npm install
cp .env.example .env.local   # the dashboard's Supabase URL + service key
npm run dev                  # site + api/ routes on Vite
npm run check                # money, validation and webhook-signature checks
```

## Where things live

- `src/data/menu.js`: the menu, POS codes, item options, opening hours (7 AM to 10 PM)
- `src/lib/order.js`: pricing (live Inventory prices), validation, time slots, payment methods, delivery (`DELIVERY`: up to 5 km in a straight line from the cafe; fee ₱40 up to 1 km, ₱55 up to 3 km, ₱80 up to 5 km / town proper, added to the order total and rung up as the dashboard's DL01–DL03 products, whose Inventory prices the site follows); shared by the page and the server
- `src/components/Cart.jsx`: the order sheet (items, how & when, details, payment); `PinPicker.jsx`: the delivery map (Leaflet + OpenStreetMap / Esri satellite, GPS)
- `api/menu.js`: today's prices and what's on, from Inventory
- `api/order.js`: re-prices the order, stores the receipt, puts it on the order board
- `api/proof.js`: receipt links for the order board
- `api/track.js` + `src/pages/TrackPage.jsx` (`/track`): the guest's order status (payment confirmed, out for delivery, completed), following the dashboard's Confirm payment / Out for delivery / Done buttons
- `api/checkout.js`, `api/paymongo-webhook.js`: PayMongo, switched off for now
- `worker/index.js`, `wrangler.jsonc`: the Cloudflare Worker

## Go live (Cloudflare)

1. **Inventory:** in the dashboard's Supabase › SQL Editor, run `supabase/dashboard-new-items.sql` once (the What's New items), and the dashboard's `supabase/migrations/20261209000000_delivery_fees.sql` (the delivery fee products DL01–DL03).
2. **Worker:** `npx wrangler login`, then `npm run deploy`. Or connect the GitHub repo in Cloudflare › Workers & Pages (build command `npm run build`, deploy command `npx wrangler deploy`).
3. **Secrets:** Cloudflare › Workers › wandercafe-monset › Settings › Variables and Secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (same as the dashboard Worker's), and `SITE_URL` once the domain is set (receipt links use it). PayMongo keys only once online payment is back.
4. **Domain:** Settings › Domains & Routes › add the custom domain.
5. **PayMongo webhook:** register `https://<your-domain>/api/paymongo-webhook` for `checkout_session.payment.paid`:
   ```bash
   curl https://api.paymongo.com/v1/webhooks -u sk_test_xxx: \
     -H "content-type: application/json" \
     -d '{"data":{"attributes":{"url":"https://<your-domain>/api/paymongo-webhook","events":["checkout_session.payment.paid"]}}}'
   ```
   Put the returned `secret_key` in `PAYMONGO_WEBHOOK_SECRET`. Test and live mode need separate webhooks.
6. **Order notifications:** in Supabase › Database › Webhooks, add an **Update** webhook on table `orders`, HTTP POST to `https://dashboard.wanderbyfleur.com/api/notify` with header `x-webhook-secret: <the dashboard's WEBHOOK_SECRET>`.
7. **Test:** order a coffee for today by GCash with a screenshot, then a pre-order for next week by bank transfer. Both should appear on the dashboard's order board as *Website*, with the payment note. Then a delivery: its sale should have the *Delivery fee* line and the same total as the website.
8. Before launch: the bank details in `Cart.jsx`, and the delivery distances and fees in `order.js` (`DELIVERY`).
