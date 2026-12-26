// Runs after `vite build`: resizes the pictures in public/ and lists the copies
// in dist/pictures.json for page.js
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "node:path";
import { resize } from "./pictures.js";

const dist = fileURLToPath(new URL("./dist/", import.meta.url));
const names = readdirSync(dist).filter((f) => /\.(jpe?g|png|webp)$/.test(f));
const pictures = await Promise.all(
  names.map(async (name) => [
    "/" + name,
    await resize(readFileSync(dist + name), (width, copy) => {
      const hash = createHash("sha256").update(copy).digest("hex").slice(0, 8);
      const path = `assets/${parse(name).name}-${width}-${hash}.webp`;
      writeFileSync(dist + path, copy);
      return "/" + path;
    }),
  ]),
);
writeFileSync(
  dist + "pictures.json",
  JSON.stringify(Object.fromEntries(pictures)),
);
console.log("Resized", pictures.length, "pictures");
