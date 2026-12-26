import { page } from "./page.js";
import { escape } from "./utils.js";

// Puts a finished public page into the built index.html
export function render(
  template,
  route,
  content,
  base,
  arriving,
  pictures,
) {
  const { title, description, image, icon, html } = page(
    route,
    content,
    arriving,
    pictures,
  );
  const parts = {
    "<title>Sri Lalitha Maheshwari Ashram</title>": `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:image" content="${escape(base + image)}" />`,
    'href="/emblem.webp"': `href="${escape(icon)}"`,
    '<div id="root"></div>': `<div id="root">${html}</div>`,
  };
  for (const [find, value] of Object.entries(parts))
    template = template.replace(find, () => value);
  return template;
}
