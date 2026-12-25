import {
  createIcons,
  Heart,
  Menu,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  ArrowUpRight,
  MapPin,
  Clock3,
  HandHeart,
  MapPinned,
  Flame,
  Sunrise,
  Phone,
  Mail,
  X,
  Pause,
  Play,
} from "lucide";
import { escape, $, $$ } from "./utils";
import { startMotion } from "./slides";
const icons = {
  Heart,
  Menu,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  ArrowUpRight,
  MapPin,
  Clock3,
  HandHeart,
  MapPinned,
  Flame,
  Sunrise,
  Phone,
  Mail,
  X,
  Pause,
  Play,
};
const icon = (name) => `<i data-lucide="${name}"></i>`;
const close = `<button class="close" aria-label="Close">${icon("x")}</button>`;
const link = (url, text, symbol = "arrow-right") =>
  `<a class="link" href="${url}">${text} ${icon(symbol)}</a>`;
const heading = (s) => `<div class="label">${s.label}</div><h2>${s.title}</h2>`;
const details = (items) =>
  items
    .map(
      (s, i) =>
        `<details ${i ? "" : "open"}><summary>${s.title}</summary><p>${s.description}</p></details>`,
    )
    .join("");
const controls = (count) =>
  count < 2
    ? ""
    : `<div class="controls">
<button aria-label="Previous slide" data-step="-1">${icon("arrow-left")}</button>
<div class="dots">${Array.from({ length: count }, (_, i) => `<button aria-label="Go to slide ${i + 1}" data-go="${i}"></button>`).join("")}</div>
<button aria-label="Next slide" data-step="1">${icon("arrow-right")}</button>
<button class="autoplay" aria-label="Pause slides">${icon("pause")}${icon("play")}</button></div>`;
const carousel = (name, items, template) =>
  `<div class="carousel ${name}" data-carousel><div class="stage">${items.map((item, i) => `<div class="slide ${i ? "" : "current"}">${template(item, i)}</div>`).join("")}</div>${controls(items.length)}</div>`;
const photo = ({ image, alt }) =>
  `<img src="${image}" alt="${alt}" loading="lazy">`;
export function render(root, route, raw) {
  document.title =
    (route ? raw.navigation[route] + " | " : "") + raw.identity.pageTitle;
  $('meta[name="description"]').content = raw.identity.description;
  $('link[rel="icon"]').href = raw.identity.logo;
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
    gallery: g,
    reviews: r,
    visit: v,
    contact: c,
    donations: d,
  } = data;
  const tel = "tel:" + c.phone.replace(/[^+0-9]/g, ""),
    mail = "mailto:" + c.email;
  const lotus = `<img src="${id.logo}" alt="">`;
  const donate = (text) =>
    `<button class="pill" data-give>${icon("heart")}${text}</button>`;
  const nav = [
    ["home", "/#home"],
    ["about", "/#about"],
    ["programmes", "/programmes"],
    ["seva", "/#seva"],
    ["gallery", "/gallery"],
    ["visit", "/visit"],
  ];
  const header = `<header><div class="bar"><a class="brand" href="/#home">${lotus}<span>${id.name}<small>${id.suffix}</small></span></a>
 <nav id="menu" aria-label="Main">${nav.map(([key, path]) => `<a href="${path}" data-page="${key}">${n[key]}</a>`).join("")}</nav>
 ${donate(n.donate)}
 <button class="toggle" aria-label="Toggle navigation" aria-controls="menu" aria-expanded="false">${icon("menu")}</button></div></header>`;
  const hero = `<section class="hero" data-carousel aria-label="Ashram highlights">
 <div class="stage">${h.slides.map((item, i) => `<div class="slide ${i ? "" : "current"}"><img src="${item.image}" fetchpriority="${i ? "low" : "high"}" alt="${item.alt}"></div>`).join("")}</div>
 <div class="intro"><div class="mantra ornament" lang="sa">${id.mantra}</div>
 <h1>${h.slides[0].title}</h1><div class="ornament flower">${lotus}</div><p>${h.slides[0].description}</p>
 <div class="buttons"><a class="pill" href="#about">${h.explore} ${icon("arrow-right")}</a><a class="pill outline" href="/visit">${icon("map-pin")}${h.visit}</a></div></div>
 ${controls(h.slides.length)}</section>
 <div class="quick">${[
   ["#contact", icon("clock-3"), q.hours, c.days + ", " + c.hours],
   ["/programmes", lotus, q.activities, q.activitiesText],
   ["#seva", icon("hand-heart"), q.seva, q.sevaText],
   ["/visit", icon("map-pinned"), q.directions, q.location],
 ]
   .map(
     ([url, symbol, title, subtitle]) =>
       `<a href="${url}">${symbol}<span>${title}<small>${subtitle}</small></span></a>`,
   )
   .join("")}</div>`;
  const founder = `<section class="block split" id="about">
 <figure>${photo(f)}<figcaption>${f.name}<small>${f.role}</small></figcaption></figure>
 <div>${heading(f)}<p>${f.description}</p>${link("#activities", f.link, "arrow-down")}</div></section>`;
  const activities = `<div class="tint"><section class="block" id="activities">${heading(p)}
 <div class="columns">${p.activities.map((a, i) => `<article>${[icon("flame"), lotus, icon("sunrise")][i % 3]}<h3>${a.title}</h3><p>${a.description}</p></article>`).join("")}</div>
 ${route ? link(tel, p.call, "phone") : link("/programmes", p.link)}</section></div>`;
  const seva = `<section class="block split" id="seva"><div>${heading(s)}${details(s.services)}${donate(s.link)}</div>
 ${carousel("service", s.photos, photo)}</section>`;
  const photos = g.photos.map(
    (a, i) =>
      `<button class="thumbnail" data-photo="${i}">${photo(a)}</button>`,
  );
  const gallery = `<section class="block" id="gallery">${heading(g)}
 ${
   route
     ? `<div class="grid">${photos.join("")}</div>`
     : `<div data-carousel class="ribbon"><div class="track">${photos.join("")}</div>${controls(photos.length)}</div>
 <a class="pill outline" href="/gallery">${g.link} ${icon("arrow-right")}</a>`
 }</section>`;
  const reviews = r.reviews.length
    ? `<div class="tint"><section class="block centered" id="reviews">${heading(r)}
 ${carousel("quotes", r.reviews, (item) => `<blockquote>“${item.quote}”</blockquote><strong>${item.name}</strong><small>${item.location}</small>`)}</section></div>`
    : "";
  const footer = `<footer id="contact"><div class="block">${heading(c)}
 <div class="columns">
 <div><h3>${c.addressTitle}</h3><p>${c.address}</p>${link(c.mapUrl, c.directions, "arrow-up-right")}</div>
 <div><h3>${c.hoursTitle}</h3><p>${c.days}<br>${c.hours}</p>${c.note}</div>
 <div><h3>${c.contactTitle}</h3><p><a href="${tel}">${c.phone}</a><br><a href="${mail}">${c.email}</a></p>${link(mail + "?subject=Volunteering", c.volunteer, "arrow-up-right")}</div></div>
 <div class="bottom">© ${id.name} ${id.suffix} <a href="#home">${n.back} ↑</a></div></div></footer>`;
  const dialogs = `<dialog id="give" aria-label="${d.title}">${close}${lotus}<h2>${d.title}</h2><p>${d.description}</p><a class="pill" href="${tel}">${icon("phone")}${c.phone}</a><br>${link(mail + "?subject=Donation%20enquiry", d.emailLabel, "mail")}</dialog>
 <dialog id="viewer" aria-label="Gallery photo">${close}<img alt=""><div><button aria-label="Previous photo">${icon("arrow-left")}</button><span aria-live="polite"></span><button aria-label="Next photo">${icon("arrow-right")}</button></div></dialog>`;
  const banner = (title, image) =>
    `<section class="banner"><img src="${image}" alt=""><div><a href="/">${n.home}</a> / ${n[route]}<h1>${title}</h1></div></section>`;
  const visit = `${banner(v.title, v.image)}<section class="block split guide"><div><div class="label">${v.label}</div><h2>${c.addressTitle}</h2><p>${v.description}</p><p><b>${c.days} · ${c.hours}</b><br>${c.address}</p>
 <a class="pill" href="${c.mapUrl}">${icon("map-pin")}${c.directions}</a></div><div><h2>${v.questionsTitle}</h2>${details(v.questions)}</div></section>`;
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const upcoming = p.events
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const programmes = `${banner(n.programmes, p.image)}<section class="block centered events"><div class="label">${p.label}</div><h2>${p.eventsTitle}</h2>
 ${upcoming.map((e) => `<article><time>${new Date(e.date + "T12:00:00").toLocaleDateString("en-IN", { dateStyle: "medium" })}</time><div><h3>${e.title}</h3><b>${e.time} · ${e.location}</b><p>${e.description}</p></div></article>`).join("") || `<p>${p.empty}</p>`}
 ${link(tel, p.call, "phone")}</section>${activities}`;
  root.innerHTML =
    header +
    "<main>" +
    ({ gallery, visit, programmes }[route] ||
      hero + founder + activities + seva + gallery + reviews) +
    "</main>" +
    footer +
    dialogs;
  createIcons({ icons });
  function menu(open) {
    $("#menu").classList.toggle("open", open);
    $(".toggle").setAttribute("aria-expanded", String(open));
  }
  document.addEventListener("click", (e) =>
    menu(
      !!e.target.closest(".toggle") && !$("#menu").classList.contains("open"),
    ),
  );
  const links = $$("nav a");
  function highlight() {
    let key = route || "home";
    if (!route) {
      for (const section of $$("#about,#activities,#seva,#gallery,#contact")) {
        if (section.getBoundingClientRect().top < innerHeight * 0.4)
          key =
            { activities: "programmes", contact: "visit" }[section.id] ||
            section.id;
      }
    }
    links.forEach((a) => a.classList.toggle("active", a.dataset.page === key));
  }
  addEventListener("scroll", highlight);
  highlight();
  $$("[data-give]").forEach((b) => (b.onclick = () => $("#give").showModal()));
  $$("dialog").forEach((dialog) => {
    dialog.querySelector(".close").onclick = () => dialog.close();
    dialog.onclick = (e) => {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    };
  });
  const viewer = $("#viewer");
  let active = 0;
  function show(i) {
    active = (i + photos.length) % photos.length;
    const item = raw.gallery.photos[active];
    $("#viewer img").src = item.image;
    $("#viewer img").alt = item.alt;
    $("#viewer span").textContent =
      item.alt + " · " + (active + 1) + " / " + photos.length;
    if (!viewer.open) viewer.showModal();
  }
  $$("[data-photo]").forEach(
    (b) => (b.onclick = () => show(Number(b.dataset.photo))),
  );
  $("#viewer div button").onclick = () => show(active - 1);
  $("#viewer div button:last-child").onclick = () => show(active + 1);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") menu(false);
    if (viewer.open && ["ArrowLeft", "ArrowRight"].includes(e.key))
      show(active + (e.key === "ArrowLeft" ? -1 : 1));
  });
  startMotion(raw);
  if (/^#(about|activities|seva|gallery|contact)$/.test(location.hash)) {
    document.fonts.ready.then(() =>
      $(location.hash)?.scrollIntoView({ behavior: "instant" }),
    );
  }
}
