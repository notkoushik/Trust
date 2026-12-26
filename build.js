// Runs after `vite build`. Resizes the pictures in public/, trims the typefaces,
// and writes built.json, which is what the server needs to put pages together.
// Everything left in dist/ is served as it is.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parse } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { defaults } from "./content.js";
import { page } from "./page.js";
import { resize } from "./pictures.js";

const dist = fileURLToPath(new URL("./dist/", import.meta.url));
// Browsers keep these files for a year, so each is named after its contents
function save(name, extension, data) {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 8);
  const path = `/assets/${name}-${hash}.${extension}`;
  writeFileSync(dist + path, data);
  return path;
}

const names = readdirSync(dist).filter((f) => /\.(jpe?g|png|webp)$/.test(f));
const pictures = Object.fromEntries(
  await Promise.all(
    names.map(async (name) => [
      "/" + name,
      await resize(readFileSync(dist + name), (width, copy) =>
        save(`${parse(name).name}-${width}`, "webp", copy),
      ),
    ]),
  ),
);

// The typefaces move from the stylesheet into each page, where the server can
// choose between the trimmed and the complete files
let template = readFileSync(dist + "index.html", "utf8");
const [sheet] = template.match(/\/assets\/index-[\w-]+\.css/);
const styles = readFileSync(dist + sheet, "utf8");
const faces = /@font-face\s*\{[^}]*\}/g;
const text = ["", "visit", "programmes", "gallery"]
  .map((route) => page(route, defaults, true, pictures).html)
  .join("");
const keyboard = Array.from({ length: 95 }, (_, i) =>
  String.fromCharCode(32 + i),
).join("");
const letters = [
  ...new Set(text + styles + keyboard + "\u00a0‘’“”–—…•·©®°½₹"),
].join("");
const fonts = await Promise.all(
  styles.match(faces).map(async (css) => {
    const [full] = css.match(/\/assets\/[^)]+\.woff2/);
    const small = save(
      parse(full).name.replace(/-[\w-]{8}$/, ""),
      "woff2",
      await subsetFont(readFileSync(dist + full), letters, {
        targetFormat: "woff2",
      }),
    );
    const ranges = [
      ...css.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi),
    ].map(([, from, to = from]) => [parseInt(from, 16), parseInt(to, 16)]);
    return { css, ranges, small, full };
  }),
);
rmSync(dist + sheet);
template = template.replaceAll(
  sheet,
  save("index", "css", styles.replace(faces, "")),
);
rmSync(dist + "index.html");
writeFileSync(
  new URL("./built.json", import.meta.url),
  JSON.stringify({ template, pictures, fonts, letters }),
);
console.log("Prepared", names.length, "pictures and", fonts.length, "typefaces");
