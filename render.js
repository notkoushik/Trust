import { readFileSync } from "node:fs";
import { page } from "./page.js";
import { escape } from "./utils.js";

const { template, pictures, fonts, letters } = JSON.parse(
  readFileSync(new URL("./built.json", import.meta.url), "utf8"),
);
const trimmed = new Set(letters);

// Each typeface comes trimmed to the letters the site shipped with. Where newly
// written text needs a letter outside that, its complete file is used instead.
function typefaces(html) {
  const extra = [...new Set(html)]
    .filter((letter) => !trimmed.has(letter))
    .map((letter) => letter.codePointAt(0));
  const rules = fonts.map(({ css, ranges, small, full }) => {
    const needed = extra.some((code) =>
      ranges.some(([from, to]) => code >= from && code <= to),
    );
    return css.replace(full, needed ? full : small);
  });
  return `<style>${rules.join("")}</style>`;
}
const complete = `<style>${fonts.map(({ css }) => css).join("")}</style>`;

// The bare page, filled in by the browser for the admin and its preview
export const shell = () => template.replace("</title>", "</title>" + complete);

// A finished public page
export function render(route, content, base) {
  const { title, description, image, icon, html } = page(
    route,
    content,
    true,
    pictures,
  );
  const parts = {
    "<title>Sri Lalitha Maheshwari Ashram</title>": `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:image" content="${escape(base + image)}" />
    ${typefaces(title + html)}`,
    'href="/emblem.webp"': `href="${escape(icon)}"`,
    '<div id="root"></div>': `<div id="root">${html}</div>`,
  };
  return Object.entries(parts).reduce(
    (text, [find, value]) => text.replace(find, () => value),
    template,
  );
}
