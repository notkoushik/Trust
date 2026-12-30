// Builds the public pages as HTML. Used by the server for the first paint and
// by the browser as a fallback, so it must not touch the DOM.
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Globe,
  Mail,
  Phone,
  X,
} from "lucide";
import { posters } from "./content.js";
import { describe } from "./sizes.js";
import { network } from "./social.js";
import { escape, icon } from "./utils.js";

const link = (url, text, symbol = ArrowRight) =>
  `<a class="link" href="${url}">${text}${icon(symbol)}</a>`;
const heading = (s) => `<p class="label">${s.label}</p><h2>${s.title}</h2>`;

// Doorways from the outermost to the one around the sanctum. The number is the
// size of each opening relative to the sanctum.
const doors = [1.42, 1.3, 1.19, 1.09]
  .map((size) => `<i class="door" style="--r:${size}" data-size="${size}"></i>`)
  .join("");

// A muggulu is drawn at the threshold as one unbroken line looping around rows
// of dots. The line crosses between dots and turns back at each edge, and it
// closes into a single stroke when the row and column counts share no divisor.
function muggulu(rows, columns) {
  const w = columns * 2,
    h = rows * 2,
    at = (n) => Number(n.toFixed(2));
  const point = (x, y) =>
    `${at(x === 0 ? -0.22 : x === w ? w + 0.22 : x)} ${at(y === 0 ? -0.22 : y === h ? h + 0.22 : y)}`;
  let x = 0,
    y = 1,
    dx = 1,
    dy = 1,
    d = "M" + point(x, y);
  do {
    const flat = x === 0 || x === w;
    const upright = y === 0 || y === h;
    const nx = x + dx,
      ny = y + dy;
    const from = [flat ? 0 : dx, upright ? 0 : dy];
    if (nx === 0 || nx === w) dx = -dx;
    if (ny === 0 || ny === h) dy = -dy;
    const to = [
      nx === 0 || nx === w ? 0 : nx - x,
      ny === 0 || ny === h ? 0 : ny - y,
    ];
    const start = flat || upright ? 0.72 : 0.3,
      end = to[0] && to[1] ? 0.3 : 0.72;
    if (start === 0.3 && end === 0.3) d += "L" + point(nx, ny);
    else {
      const edge = (n, size) => (n === 0 ? -0.22 : n === size ? size + 0.22 : n);
      d += `C${at(edge(x, w) + from[0] * start)} ${at(edge(y, h) + from[1] * start)} ${at(edge(nx, w) - to[0] * end)} ${at(edge(ny, h) - to[1] * end)} ${point(nx, ny)}`;
    }
    x = nx;
    y = ny;
  } while (!(x === 0 && y === 1 && dx === 1 && dy === 1));
  let dots = "";
  for (let i = 1; i < w; i += 2)
    for (let j = 1; j < h; j += 2) dots += `M${i} ${j}h0`;
  return `<svg class="muggulu" viewBox="-.4 -.4 ${w + 0.8} ${h + 0.8}" aria-hidden="true"><path class="dots" d="${dots}"/><path class="line" pathLength="1" d="${d}Z"/></svg>`;
}
const threshold = muggulu(3, 20);

// The site's own paintings leave a calm side for the words. Any other picture
// gets a soft wash of light behind them.
const paintings = ["/devotion.webp", "/slide0.webp", "/slide1.webp"];
const wash = ({ image }) => (paintings.includes(image) ? "" : " wash");
// A focus point is stored as "71 50": percent across, then percent down
const point = (focus) => (focus || "50 50").split(" ").map(Number);

// `arriving` plays the opening of the sanctum doors, on a first visit only.
// `pictures` lists the copies the build made of the site's own pictures.
export function page(route, raw, arriving = false, pictures = {}) {
  const data = JSON.parse(JSON.stringify(raw), (k, v) =>
    typeof v === "string" ? escape(v) : v,
  );
  const {
    identity: id,
    navigation: n,
    homepage: h,
    shortcuts: q,
    founder: f,
    programmes: p,
    seva: s,
    trust: t,
    gallery: g,
    reviews: r,
    visit: v,
    contact: c,
    donations: d,
    social,
    sections,
  } = data;
  const on = (name) => sections[name] === "on";
  // The admin adds `at`, so a picture can be traced back to where it is edited
  const edit = (at, key) => (at ? ` data-edit="${at}.${key}"` : "");
  // `sizes` says how wide the picture is shown, so the browser picks a copy
  // and `focus` is the point, across and down, that stays in view when cropped
  const photo = (
    { image, alt, focus, at, key = "image" },
    sizes,
    load = 'loading="lazy" decoding="async"',
  ) => {
    const made = describe(image, pictures);
    const copies = made
      ? `srcset="${made.files.map(([path, w]) => `${path} ${w}w`).join(", ")}" sizes="${sizes}" width="${made.width}" height="${made.height}"`
      : "";
    const keep = focus ? `style="object-position:${point(focus).join("% ")}%"` : "";
    return `<img${edit(at, key)} ${copies} src="${image}" alt="${alt}" ${keep} ${load}>`;
  };
  const small = (image) => describe(image, pictures)?.files[0][0] ?? image;
  const shape = ({ image }) => {
    const { width, height } = describe(image, pictures) ?? { width: 1, height: 1 };
    return width / height;
  };
  // One or two posters beside the words of an entry, always shown whole. Their
  // own shapes decide the layout: `--r` is how wide they are together, for a
  // height of one, so two of them always end at the same line. Together wider
  // than two squares, they go below the words instead.
  const entry = (a, words) => {
    const shown = posters(a).map((key, i) => ({
      image: a[key],
      alt: (i ? "Second poster for " : "Poster for ") + a.title,
      at: a.at,
      key,
    }));
    if (!shown.length) return `<li>${words}</li>`;
    const shapes = shown.map(shape);
    const whole = shapes.reduce((sum, r) => sum + r);
    const wide = whole > 2.02;
    const list = shown
      .map((one, i) => {
        const part = shapes[i] / whole;
        const sizes = `(max-width: 640px) ${Math.round(wide ? 90 : 90 * part)}vw, min(${Math.round((wide ? 90 : 53) * part)}vw, ${Math.round((wide ? 640 : 560) * shapes[i])}px)`;
        return `<button class="poster" data-photo style="--s:${shapes[i].toFixed(4)}">${photo(one, sizes)}</button>`;
      })
      .join("");
    return `<li class="with-posters${wide ? " wide" : ""}" style="--r:${whole.toFixed(4)};--n:${shown.length}">${words}<div class="posters">${list}</div></li>`;
  };
  const tel = "tel:" + c.phone.replace(/[^+0-9]/g, "");
  const mail = "mailto:" + c.email;
  const donate = (text, style = "") =>
    `<button class="pill ${style}" data-give>${text}</button>`;
  const nav = [
    ["about", "/#about"],
    ["programmes", "/programmes"],
    ["seva", "/#seva"],
    ["trust", "/#trust"],
    ["gallery", "/gallery"],
    ["visit", "/visit"],
  ].filter(([key]) => sections[key] !== "off" || key === "gallery");

  const header = `<header class="top"><a class="brand" href="/" aria-label="${n.home}"><img${edit(id.at, "logo")} src="${small(id.logo)}" alt="" width="56" height="56"><span>${id.name}<small>${id.suffix}</small></span></a>
<nav id="menu" aria-label="Main">${nav.map(([key, path]) => `<a href="${path}"${key === route ? ' aria-current="page"' : ""}>${n[key]}</a>`).join("")}<span class="menu-foot" lang="te">${id.telugu}</span></nav>
${donate(n.donate)}<button class="toggle" aria-controls="menu" aria-expanded="false" aria-label="Menu"><i></i><i></i></button></header>`;

  const [slide, ...scenes] = h.slides;
  const [first, ...rest] = slide.title.split("\n");
  const scene = (item) =>
    item
      ? `<section class="scene${wash(item)}">${photo(item, "(max-width: 800px) 235vw, 108vw")}<div><h2>${item.title}</h2><p>${item.description}</p></div></section>`
      : "";
  const hero = `<section class="darshan${arriving ? " arriving" : ""}${wash(slide)}" id="home" style="--ratio:${Number(shape(slide).toFixed(4))};--focus:${point(slide.focus)[0] / 100}"><div class="view">
<div class="corridor" aria-hidden="true">${doors}</div>
<div class="sanctum">${photo(slide, "(max-aspect-ratio: 1) 122vh, max(100vw, 235vh)", 'fetchpriority="high"')}${arriving ? '<i class="leaf"></i><i class="leaf"></i>' : ""}</div>
<p class="mantra" lang="te">${id.mantra}</p>
<h1><span>${first}</span> <span>${rest.join("\n")}</span></h1>
<a class="enter" href="#welcome">${h.explore}${icon(ArrowDown)}</a>
<div class="welcome" id="welcome"><p class="telugu" lang="te">${id.telugu}</p><p class="lead">${slide.description}</p>
<div class="buttons"><a class="pill" href="/visit">${h.visit}</a>${donate(s.link, "ghost")}</div></div>
</div></section>`;

  const today = `<nav class="today" aria-label="Visitor information">${[
    ["/#contact", q.hours, `<span data-hours="${c.hours}">${c.hours}</span>`],
    ["/programmes", q.activities, q.activitiesText],
    on("seva") && ["/#seva", q.seva, q.sevaText],
    ["/visit", q.directions, q.location],
  ]
    .filter(Boolean)
    .map(
      ([url, title, text]) =>
        `<a href="${url}"><b>${title}</b><span>${text}</span></a>`,
    )
    .join("")}</nav>`;

  const words = f.quote.split(/\s+/);
  const about = `<section class="block about" id="about">
<blockquote style="--n:${words.length}">${words.map((word, i) => `<span style="--i:${i}">${word}</span>`).join(" ")}</blockquote>
<figure><div class="frame"><span>${photo(f, "(max-width: 800px) 86vw, 36vw")}</span></div><figcaption><b>${f.name}</b>${f.role}</figcaption></figure>
<div class="prose">${heading(f)}<p>${f.description}</p>${on("activities") ? link("#activities", f.link, ArrowDown) : link("/programmes", f.link)}</div></section>`;

  const activities = `<section class="block worship" id="activities">${heading(p)}
<ul class="rows">${p.activities.map((a) => entry(a, `<h3>${a.title}</h3>${a.description && `<p>${a.description}</p>`}`)).join("")}</ul>
${route ? link(tel, p.call, Phone) : link("/programmes", p.link)}</section>`;

  const festivals = p.festivals.length
    ? `<section class="block year${p.festivals.some((a) => posters(a).length) ? " full" : ""}"><div><h2>${p.festivalsTitle}</h2><p>${p.festivalsNote}</p></div>
<ul>${p.festivals.map((a) => entry(a, `<div>${a.telugu && `<span lang="te">${a.telugu}</span>`}<h3>${a.title}</h3>${a.season && `<b>${a.season}</b>`}${a.description && `<p>${a.description}</p>`}</div>`)).join("")}</ul></section>`
    : "";

  const seva = `<section class="seva" id="seva"><div class="block">
<div class="seva-head">${heading(s)}${donate(s.link, "gold")}</div>
<ul>${s.services.map((a) => `<li><h3>${a.title}</h3><p>${a.description}</p></li>`).join("")}</ul>
<div class="photos">${s.photos.map((a) => `<figure>${photo(a, "(max-width: 800px) 110vw, 42vw")}${a.alt && `<figcaption>${a.alt}</figcaption>`}</figure>`).join("")}</div></div></section>`;

  const trust = `<section class="trust" id="trust"><div class="block">
<div class="seal">${photo({ ...t, alt: "" }, "(max-width: 800px) 230px, 370px")}<p lang="te">${id.motto}</p></div>
<div>${heading(t)}<p>${t.description}</p>
<dl>${t.registrations.map((a) => `<div><dt>${a.title}</dt><dd>${a.description}</dd></div>`).join("")}</dl>${donate(t.link)}</div></div></section>`;

  const thumbs = g.photos
    .map((a, i) => {
      const wide = (height) => Math.round(height * shape(a)) + "px";
      const sizes = route
        ? "(max-width: 700px) 46vw, 31vw"
        : `(max-width: 900px) min(86vw, ${wide(270)}), ${wide(430)}`;
      return `<button class="thumb" data-photo>${photo({ ...a, alt: a.alt || `${g.title}, ${i + 1}` }, sizes)}</button>`;
    })
    .join("");
  const gallery = route
    ? `<section class="block"><div class="wall">${thumbs}</div></section>`
    : `<section class="gallery" id="gallery"><div class="block">${heading(g)}
<div class="strip-tools"><button data-strip="-1" aria-label="Previous photos">${icon(ArrowLeft)}</button><button data-strip="1" aria-label="More photos">${icon(ArrowRight)}</button></div></div>
<div class="strip" tabindex="0" role="group" aria-label="${g.title}">${thumbs}</div><div class="block">${link("/gallery", g.link)}</div></section>`;

  const reviews = r.reviews.length
    ? `<section class="voices" id="reviews"><div class="block"><h2>${r.title}</h2><ul>${r.reviews.map((a) => `<li><blockquote>${a.quote}</blockquote><b>${a.name}</b>${a.location && `<span>${a.location}</span>`}</li>`).join("")}</ul></div></section>`
    : "";

  // Each account is shown by the logo and name of its network
  const accounts = social.accounts.filter((a) => network(a.url).name);
  const follow = accounts.length
    ? `<div class="follow"><h3>${social.title}</h3><ul>${accounts
        .map((a) => {
          const { name, logo } = network(a.url);
          return `<li><a href="${a.url}" target="_blank" rel="noopener"${edit(a.at, "url")}>${logo ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${logo}"/></svg>` : icon(Globe)}${name}</a></li>`;
        })
        .join("")}</ul></div>`
    : "";

  const footer = `<footer id="contact"><div class="block">${threshold}<div class="visit">${heading(c)}<p class="hours">${c.hours}</p><p>${c.days}. ${c.note}</p></div>
<div><h3>${c.addressTitle}</h3><p>${c.address}</p>${link(c.mapUrl, c.directions, ArrowUpRight)}</div>
<div><h3>${c.contactTitle}</h3><p><a href="${tel}">${c.phone}</a>
<a href="${mail}">${c.email}</a></p>${link(mail + "?subject=Volunteering", c.volunteer, ArrowUpRight)}</div>
${follow}<p class="colophon" lang="te">${id.telugu}</p>
<p class="bottom"><span>© ${id.name} ${id.suffix}</span><a href="#top">${n.back}</a></p></div></footer>`;

  const close = `<button class="close" aria-label="Close">${icon(X)}</button>`;
  const dialogs = `<dialog id="give" aria-label="${d.title}">${close}<div class="sheet"><div class="words"><img src="${small(id.logo)}" alt=""><h2>${d.title}</h2><p>${d.description}</p></div>
<div class="qr"><h3>${d.scan}</h3>${photo({ ...d, alt: `QR code for giving to ${id.name} ${id.suffix} by UPI` }, "300px")}<a class="link" href="${d.image}" download="Ashram-donation-QR">${d.save}${icon(ArrowDown)}</a><p>${d.saveHint}</p></div>
<div class="ask"><a class="pill" href="${tel}">${icon(Phone)}${c.phone}</a>${link(mail + "?subject=Donation%20enquiry", d.emailLabel, Mail)}</div></div></dialog>
<dialog id="viewer" aria-label="${g.title}">${close}<img alt=""><div><button data-turn="-1" aria-label="Previous photo">${icon(ArrowLeft)}</button><span aria-live="polite"></span><button data-turn="1" aria-label="Next photo">${icon(ArrowRight)}</button></div></dialog>`;

  const banner = (title, item) =>
    `<section class="banner"><div><p class="label"><a href="/">${n.home}</a></p><h1>${title}</h1></div><div class="frame">${photo({ ...item, alt: "" }, "(max-width: 800px) 150vw, 80vw", "")}</div></section>`;

  const now = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const upcoming = p.events
    .filter((e) => e.date >= now)
    .sort((a, b) => a.date.localeCompare(b.date));
  const date = (value) =>
    new Date(value + "T12:00:00Z").toLocaleDateString("en-IN", {
      dateStyle: "long",
      timeZone: "Asia/Kolkata",
    });
  // The home page shows the next three, and nothing when there are none
  const next = route ? upcoming : upcoming.slice(0, 3);
  const event = (e) => {
    const place = [e.time, e.location].filter(Boolean).join(", ");
    const about = (place && `<b>${place}</b>`) + (e.description ?? "");
    return entry(
      e,
      `<div><time datetime="${e.date}">${date(e.date)}</time><h3>${e.title}</h3></div>${about && `<p>${about}</p>`}`,
    );
  };
  const events = `<section class="block events" id="events"><h2>${p.eventsTitle}</h2>${
    next.length
      ? `<ul class="rows">${next.map(event).join("")}</ul>${next.length < upcoming.length ? link("/programmes", p.link) : ""}`
      : `<p class="lead">${p.empty}</p>${link(tel, p.call, Phone)}`
  }</section>`;

  const guide = `<section class="block guide"><div class="prose"><h2>${c.addressTitle}</h2><p>${v.description}</p><p><b>${c.days}, ${c.hours}</b>\n${c.address}</p><a class="pill" href="${c.mapUrl}">${c.directions}${icon(ArrowUpRight)}</a></div>
<div><h2>${v.questionsTitle}</h2>${v.questions.map((a, i) => `<details${i ? "" : " open"}><summary>${a.title}</summary><p>${a.description}</p></details>`).join("")}</div></section>`;

  const main =
    {
      programmes: () =>
        banner(n.programmes, p) + events + activities + festivals,
      visit: () => banner(v.title, v) + guide,
      gallery: () => banner(g.title, g) + gallery,
    }[route]?.() ??
    [
      hero,
      on("hours") && today,
      on("events") && upcoming.length && events,
      on("about") && about,
      scene(scenes[0]),
      on("activities") && activities,
      on("festivals") && festivals,
      scene(scenes[1]),
      on("seva") && seva,
      on("trust") && trust,
      ...scenes.slice(2).map(scene),
      on("gallery") && gallery,
      on("reviews") && reviews,
    ]
      .filter(Boolean)
      .join("");

  return {
    title: (route ? raw.navigation[route] + " | " : "") + raw.identity.pageTitle,
    description: raw.identity.description,
    image: raw.homepage.slides[0].image,
    icon: small(raw.identity.logo),
    html: `<a class="skip" href="#main">Skip to content</a>${header}<main id="main">${main}</main>${footer}${dialogs}`,
  };
}
