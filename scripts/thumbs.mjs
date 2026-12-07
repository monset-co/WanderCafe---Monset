// Square 256 px thumbnails of public/food/*.webp into public/food/sm/, for menu cards and the cart
// (the full photos are for the item details). Run after adding a built-in photo: node scripts/thumbs.mjs
// Photos uploaded from the dashboard get their thumbnail there instead (WanderCafeDashboard-Monset/src/lib/photo.js).
import { mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";
const dir = "public/food/";
mkdirSync(dir + "sm", { recursive: true });
for (const f of readdirSync(dir).filter((f) => f.endsWith(".webp")))
  await sharp(dir + f).resize(256, 256, { fit: "cover" }).webp({ quality: 72 }).toFile(dir + "sm/" + f);
