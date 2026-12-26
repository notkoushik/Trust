// Writes the public pages as plain files in static/, for hosts such as Vercel
// that cannot run server.js. The text comes from content.js and there is no
// admin.
import { createHash } from "node:crypto";
import {
  cpSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { defaults } from "./content.js";
import { render } from "./render.js";

const folder = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = folder("./static/"),
  assets = out + "assets/";
rmSync(out, { recursive: true, force: true });
cpSync(folder("./dist/"), out, { recursive: true });

// Nothing here can see where a visitor came from, so the page checks for
// itself, before it is drawn, whether the sanctum doors have already opened
writeFileSync(
  out + "arrival.js",
  `if (document.referrer.startsWith(location.origin + "/"))
  document.documentElement.classList.add("inside");
`,
);
const template = readFileSync(out + "index.html", "utf8").replace(
  "</title>",
  '</title>\n    <script src="/arrival.js"></script>',
);
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const pictures = JSON.parse(readFileSync(out + "pictures.json", "utf8"));
const pages = ["", "visit", "programmes", "gallery"].map((route) => [
  out + (route || "index") + ".html",
  render(
    template,
    route,
    defaults,
    host ? "https://" + host : "",
    true,
    pictures,
  ),
]);

// The text is final here, so each typeface keeps only the letters in use. New
// contents get new names, because browsers keep these files for a year.
const names = readdirSync(assets);
const css = names.find((f) => /^index-.*\.css$/.test(f));
let styles = readFileSync(assets + css, "utf8");
const letters = ["\u00a0"].concat(
  Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)),
);
const used = [
  ...new Set(pages.map(([, html]) => html).join("") + styles + letters.join("")),
].join("");
const renamed = await Promise.all(
  names
    .filter((f) => f.endsWith(".woff2"))
    .map(async (name) => {
      const font = await subsetFont(readFileSync(assets + name), used, {
        targetFormat: "woff2",
      });
      return [name, save(name, font)];
    }),
);
// Writes a file under a name taken from its contents, and drops the original
function save(name, data) {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 8);
  const next = name.replace(/-[\w-]{8}(\.\w+)$/, `-${hash}$1`);
  rmSync(assets + name);
  writeFileSync(assets + next, data);
  return next;
}
for (const [from, to] of renamed) styles = styles.replaceAll(from, to);
renamed.push([css, save(css, styles)]);
for (const [path, html] of pages)
  writeFileSync(
    path,
    renamed.reduce((text, [from, to]) => text.replaceAll(from, to), html),
  );
console.log("Static pages written to", out);
