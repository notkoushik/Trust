// Writes the public pages as plain files in static/, for hosts such as Vercel
// that cannot run server.js. The text comes from content.js and there is no
// admin.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defaults } from "./content.js";
import { render } from "./render.js";

const folder = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = folder("./static/");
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
for (const route of ["", "visit", "programmes", "gallery"])
  writeFileSync(
    out + (route || "index") + ".html",
    render(template, route, defaults, host ? "https://" + host : "", true),
  );
console.log("Static pages written to", out);
