// Supabase, spoken to directly over its REST API (PostgREST) with the service key: no SDK needed.
// It's the DASHBOARD's project (WanderCafeDashboard-Monset/supabase/schema.sql owns the schema): the website
// reads Inventory prices and writes pre-orders there. RLS keeps visitors out; only this server key gets in.

// (SUPABASE_SERVICE_KEY is accepted too: an older name some .env files use)
const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
export const hasDb = () => !!(process.env.SUPABASE_URL && serviceKey());

// db("orders?ref=eq.X", { method: "PATCH", body: {...} }) -> { ok, status, data, code }
export async function db(path, { method = "GET", body } = {}) {
  const key = serviceKey();
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      prefer: "return=representation",
    },
    body: body && JSON.stringify(body),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) console.error("supabase", method, path.split("?")[0], r.status, data?.code, data?.message);
  return { ok: r.ok, status: r.status, data, code: data?.code };
}

export const json = (data, status = 200) => Response.json(data, { status });

// Everything sellable in the dashboard's Inventory, for setLiveMenu(): [{ code, name, price, active, img }], or
// null if the database can't be reached. Supplies (beans, cups) are never on the menu. img: the photo uploaded in
// the dashboard (menu-photos bucket, served by /api/photo), or null.
export async function loadMenu() {
  if (!hasDb()) return null;
  let r = await db("products?select=code,name,selling_price,is_active,image_path&kind=neq.supply");
  // a project without the photo column yet (dashboard migration 20261207040000_menu_photos.sql): menu without photos
  if (!r.ok && ["42703", "PGRST204"].includes(r.code)) r = await db("products?select=code,name,selling_price,is_active&kind=neq.supply");
  return r.ok
    ? r.data.map((p) => ({ code: p.code, name: p.name, price: Number(p.selling_price), active: p.is_active, img: p.image_path ?? null }))
    : null;
}

// how long an unpaid booking holds its dates while the guest is on the payment page
export const HOLD_MINUTES = 30;
export const holdCutoff = () => new Date(Date.now() - HOLD_MINUTES * 60e3).toISOString();

// Supabase Storage with the service key (private buckets: the guest never gets a key).
//   upload(bucket, path, file)  -> true | false
//   signedUrl(bucket, path, s)  -> a link that works for `s` seconds, or null
export async function upload(bucket, path, file) {
  const key = serviceKey();
  const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": file.type, "x-upsert": "false" },
    body: await file.arrayBuffer(),
  });
  if (!r.ok) console.error("storage upload", bucket, r.status, await r.text().catch(() => ""));
  return r.ok;
}

export async function signedUrl(bucket, path, seconds = 120) {
  const key = serviceKey();
  const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ expiresIn: seconds }),
  });
  const data = await r.json().catch(() => null);
  return r.ok && data?.signedURL ? `${process.env.SUPABASE_URL}/storage/v1${data.signedURL}` : null;
}
