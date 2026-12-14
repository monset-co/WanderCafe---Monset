// Landing-page photos: resources/place/*.jpg (the owner's originals, not deployed or committed) -> public/place/*.webp, resized and
// compressed for the web. Run `node scripts/place-photos.mjs` after adding or replacing a photo,
// then point src/data/place.js at the new file.
import { mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";

const SRC = "resources/place";
const OUT = "public/place";
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(SRC).filter((f) => /\.(jpe?g|png)$/i.test(f) && !f.startsWith("company-"))) {
  const name = f.replace(/\.\w+$/, "");
  const info = await sharp(`${SRC}/${f}`).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${OUT}/${name}.webp`);
  console.log(`${name}.webp ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`);
}
