import "./admin.css";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  DoorOpen,
  Eye,
  EyeOff,
  Globe,
  Heart,
  HeartHandshake,
  History,
  House,
  Image,
  Images,
  Link,
  LogOut,
  MapPin,
  Menu,
  MessagesSquare,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide";
import { blank, complete, optional, template, validate } from "./content";
import { describe } from "./sizes";
import { escape, icon, $, $$ } from "./utils";

/* What each part is called, where it shows, and what to know before editing */

const areas = {
  overview: ["Home", House],
  programmes: [
    "Events & programmes",
    CalendarDays,
    "/programmes",
    "Upcoming events, spiritual activities and the festival year. An event leaves the website by itself once its date has passed.",
  ],
  gallery: [
    "Gallery",
    Images,
    "/#gallery",
    "The photos on the home page and on the gallery page, in this order.",
  ],
  reviews: [
    "Reviews",
    MessagesSquare,
    "/#reviews",
    "What devotees say about the Ashram. Please publish only words you have permission to use.",
  ],
  contact: [
    "Contact & timings",
    Phone,
    "/#contact",
    "The address, phone, email and opening hours used across the website.",
  ],
  homepage: [
    "Main pictures",
    DoorOpen,
    "/",
    "The large pictures on the home page. The first one is seen through the temple doorway. Wide pictures of at least 2000 pixels look best.",
  ],
  founder: ["Founder", UserRound, "/#about", "The founder’s portrait, name and introduction. The website prints the portrait in one warm colour, so upload a normal photo."],
  seva: ["Seva", HeartHandshake, "/#seva", "The kinds of seva and the photos beside them."],
  trust: [
    "Trust & registrations",
    ShieldCheck,
    "/#trust",
    "Legal details that donors rely on. Please check every number before publishing.",
  ],
  visit: ["Visitor guide", MapPin, "/visit", "The page for people planning to come."],
  donations: [
    "Donations",
    Heart,
    "/",
    "The window that opens from every Donate button. It uses the phone and email from Contact & timings.",
  ],
  identity: [
    "Name & logo",
    Globe,
    "/",
    "The Ashram’s name, logo and mantra, and what search engines show.",
  ],
  navigation: ["Menu words", Type, "/", "The words in the menu and on small links."],
  shortcuts: [
    "Quick links",
    Link,
    "/",
    "The dark strip of four links under the main picture.",
  ],
  sections: [
    "Show or hide",
    Eye,
    "/",
    "Switch parts of the home page off without losing what is in them.",
  ],
  library: ["Photo library", Image],
  history: ["Earlier versions", History],
  people: ["People & password", Users],
};
const menu = {
  "": ["overview"],
  "Update often": ["programmes", "gallery", "reviews", "contact"],
  Pages: ["homepage", "founder", "seva", "trust", "visit", "donations"],
  "Whole website": ["identity", "navigation", "shortcuts", "sections"],
  Manage: ["library", "history", "people"],
};
const labels = {
  image: "Photo",
  alt: "Describe the photo",
  mapUrl: "Google Maps link",
  link: "Words on the link",
  empty: "Shown when there are no upcoming events",
  pageTitle: "Title in search results",
  telugu: "Name in Telugu",
  season: "Time of year",
  festivalsNote: "Note about the festival dates",
  label: "Small heading",
  suffix: "Second part of the name",
  "identity.description": "Description in search results",
  "identity.telugu": "Full name in Telugu",
  "homepage.explore": "Link under the doorway",
  "homepage.visit": "First button",
  "contact.days": "Days open",
  "contact.hours": "Opening hours",
  "contact.volunteer": "Volunteer link",
  "contact.directions": "Directions link",
  "founder.quote": "Large quote",
  "programmes.call": "Words on the call link",
  "programmes.image": "Picture at the top of the page",
  "visit.image": "Picture at the top of the page",
  "gallery.image": "Picture at the top of the page",
  "trust.image": "Seal",
  "sections.hours": "Quick links strip",
  "sections.about": "About the trust and the founder",
  "sections.activities": "Spiritual activities",
  "sections.festivals": "Festival year",
  "sections.seva": "Seva",
  "sections.trust": "Trust & registrations",
  "sections.gallery": "Photo gallery",
  "sections.reviews": "Reviews",
  "trust.registrations.title": "Number or name",
};
const hints = {
  alt: "Read aloud to people who cannot see the photo, and used as its caption.",
  "contact.hours": "Write it like 5 AM – 9 PM, so the website can show “Open now”.",
  "homepage.slides.title": "Press Enter where the line should break.",
  "identity.description": "One or two sentences.",
  "contact.mapUrl": "In Google Maps choose Share, then Copy link.",
};
const lists = {
  activities: "activity",
  slides: "picture",
  services: "seva",
  photos: "photo",
  reviews: "review",
  questions: "question",
  events: "event",
  festivals: "festival",
  registrations: "registration",
};
const places = [
  "In the temple doorway",
  "Above Spiritual Activities",
  "Above Seva",
];
const words = (key) =>
  key[0].toUpperCase() +
  key.slice(1).replace(/[A-Z]/g, (m) => " " + m.toLowerCase());
// The most exact name wins: programmes.events.title, then programmes.title
const named = (table, group, list, key) =>
  table[[group, list, key].filter(Boolean).join(".")] ??
  table[group + "." + key] ??
  table[key];
const label = (group, list, key) =>
  named(labels, group, list, key) ?? words(key);

/* Talking to the server */

async function request(path, body, method = body ? "POST" : "GET") {
  const file = body instanceof Blob;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "X-Ashram": "admin",
      ...(body
        ? { "Content-Type": file ? body.type : "application/json" }
        : {}),
    },
    body: file ? body : JSON.stringify(body),
  }).catch(() => {
    throw Error("No connection. Check the internet and try again.");
  });
  if (!res.ok)
    throw Object.assign(Error(await res.text()), { status: res.status });
  if (res.status !== 204) return res.json();
}

// Camera photos are far larger than any screen. Making them smaller here keeps
// uploads quick on a phone and inside what the host accepts.
async function shrink(file) {
  if (file.size < 1500000) return file;
  const picture = await createImageBitmap(file).catch(() => {
    throw Error("This photo could not be opened. Choose a JPEG or PNG.");
  });
  const scale = Math.min(1, 2560 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  const as = (type) => new Promise((done) => canvas.toBlob(done, type, 0.9));
  const webp = await as("image/webp");
  // Safari cannot write WebP and answers with a PNG
  return webp?.type === "image/webp" ? webp : as("image/jpeg");
}
const upload = async (file) =>
  (await request("images", await shrink(file))).path;

/* Signed out */

const brand =
  '<span class="studio-brand"><img src="/emblem.webp" width="40" height="40" alt="">Ashram Studio</span>';
const secret = (name, text, auto) =>
  `<label class="field"><span>${text}</span><span class="secret"><input type="password" name="${name}" required maxlength="256" autocomplete="${auto}"><button type="button" data-reveal aria-label="Show password">${icon(Eye)}</button></span></label>`;
function reveal(e) {
  const button = e.target.closest("[data-reveal]");
  if (!button) return;
  const input = button.previousElementSibling,
    shown = input.type === "text";
  input.type = shown ? "password" : "text";
  button.innerHTML = icon(shown ? Eye : EyeOff);
  button.setAttribute("aria-label", shown ? "Show password" : "Hide password");
}

function signIn(root) {
  root.innerHTML = `<main class="gate"><form>${brand}<h1>Welcome back</h1><p>Sign in to update the Ashram website.</p>
<label class="field"><span>Email</span><input type="email" name="email" required autocomplete="username" autocapitalize="none"></label>
${secret("password", "Password", "current-password")}
<div class="problem" role="alert"></div><button class="pill">Sign in</button><a href="/">Back to the website</a></form></main>`;
  root.onclick = reveal;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const button = $(".gate .pill");
    button.disabled = true;
    try {
      await request("login", Object.fromEntries(new FormData(e.target)));
      location.reload();
    } catch (error) {
      $(".problem").textContent = error.message;
      button.disabled = false;
    }
  };
}

function notReady(root, missing) {
  const steps = {
    storage:
      "In Vercel, open this project and choose Storage, Create, Blob. Set access to Private and connect it to this project.",
    email:
      "In Settings, Environment Variables, add ADMIN_EMAIL with the email you will sign in with.",
    password:
      "In the same place, add ADMIN_PASSWORD with a password of at least 12 characters.",
  };
  root.innerHTML = `<main class="gate"><form>${brand}<h1>Almost ready</h1><p>The website is live. The admin needs this first:</p>
<ol>${missing.map((key) => `<li>${steps[key]}</li>`).join("")}<li>Redeploy the project, then refresh this page.</li></ol><a href="/">Back to the website</a></form></main>`;
}

/* Signed in */

const saved = "ashram-draft";
export async function admin(root) {
  document.title = "Ashram Studio";
  document.body.classList.add("studio");
  const session = await request("session");
  if (session.missing.length) return notReady(root, session.missing);
  if (!session.email) return signIn(root);

  let { version, content: live, pictures } = await request("site");
  let content = structuredClone(live);
  let area = "overview",
    busy = false;
  // Which entries are unfolded. Kept by entry, so they stay so when reordered.
  const unfolded = new WeakSet();
  const dirty = () => JSON.stringify(content) !== JSON.stringify(live);

  root.innerHTML = `<a class="skip" href="#editor">Skip to content</a>
<header class="bar"><button class="burger" aria-label="Menu" aria-expanded="false" aria-controls="side">${icon(Menu)}</button>${brand}
<div class="actions"><span id="status" role="status"></span><button class="quiet" id="discard">Discard</button><button class="quiet" id="look">${icon(Eye)}<span>Preview</span></button><button class="pill" id="publish">Publish</button></div></header>
<nav id="side" aria-label="Parts of the website">${Object.entries(menu)
    .map(
      ([heading, keys]) =>
        `<div>${heading && `<h2>${heading}</h2>`}${keys.map((key) => `<button data-area="${key}">${icon(areas[key][1])}${areas[key][0]}</button>`).join("")}</div>`,
    )
    .join("")}
<div><a href="/" target="_blank" rel="noopener">${icon(Globe)}Open the website</a><button id="leave">${icon(LogOut)}Sign out</button></div></nav>
<main id="editor" tabindex="-1"></main>
<div id="toast" role="status"></div>
<dialog id="library" aria-label="Choose a photo"><header><h2>Choose a photo</h2><button class="round" data-close aria-label="Close">${icon(X)}</button></header><div class="grid"></div></dialog>
<dialog id="preview" aria-label="Preview"><header><div class="devices" role="group" aria-label="Screen size"><button data-width="390">Phone</button><button data-width="820">Tablet</button><button data-width="1440">Computer</button></div><button class="round" data-close aria-label="Close">${icon(X)}</button></header><div class="stage"></div></dialog>`;
  const editor = $("#editor");

  let fade;
  function toast(text, bad = false) {
    const box = $("#toast");
    box.textContent = text;
    box.className = bad ? "shown bad" : "shown";
    clearTimeout(fade);
    fade = setTimeout(() => (box.className = ""), bad ? 9000 : 4500);
  }
  function refresh() {
    const changed = dirty();
    $("#status").textContent = busy
      ? "Working…"
      : changed
        ? "Not published"
        : "All published";
    $("#publish").disabled = busy || !changed;
    $("#discard").hidden = !changed;
    editor.inert = busy;
    document.body.classList.toggle("changed", changed);
  }
  // Unpublished work is kept on this device, in case the page is closed
  let keeping;
  function changed() {
    refresh();
    clearTimeout(keeping);
    keeping = setTimeout(() => {
      try {
        if (dirty())
          localStorage.setItem(saved, JSON.stringify({ version, content }));
        else localStorage.removeItem(saved);
      } catch {
        // Private browsing can refuse this. Publishing still works.
      }
    }, 400);
  }
  function forget() {
    clearTimeout(keeping);
    localStorage.removeItem(saved);
  }
  // Runs one request at a time and reports anything that goes wrong
  async function work(job) {
    if (busy) return;
    busy = true;
    refresh();
    try {
      return await job();
    } catch (error) {
      toast(error.message, true);
      if (error.status === 401) toast("Please sign in again. Your changes are kept on this device.", true);
      return false;
    } finally {
      busy = false;
      refresh();
    }
  }
  // "photos.2.alt" inside the open part of the website
  function reach(path) {
    const keys = path.split("."),
      last = keys.pop();
    return [keys.reduce((item, key) => item[key], content[area]), last];
  }
  function set(path, value) {
    const [item, key] = reach(path);
    item[key] = value;
    changed();
  }

  /* Editing one part of the website */

  const thumb = (path) =>
    describe(path, pictures)?.files.find(([, w]) => w >= 224)?.[0] ?? path;
  function photo(path, key, item) {
    const cropped =
      key === "image" &&
      !["trust", "founder"].includes(area) &&
      !(area === "gallery" && path !== key);
    const [x, y] = (item.focus || "50 50").split(" ");
    const file = `<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-upload="${path}">`;
    const src = describe(item[key], pictures)?.files.find(
      ([, w]) => w >= 800,
    )?.[0];
    return `<div class="photo" data-photo="${path}">
<button type="button" class="aim" ${cropped ? `data-aim="${path}" aria-label="Choose the part of the photo that always stays in view"` : "disabled"}><img src="${escape(src ?? item[key])}" alt="">${cropped ? `<i style="left:${x}%;top:${y}%"></i>` : ""}</button>
<div><b>${label(area, "", key)}</b>${cropped ? "<p>Tap the most important spot, such as a face. It stays in view when the photo is cropped to fit a screen.</p>" : ""}
<div class="choices"><label class="quiet">${icon(Upload)}Upload new${file}</label><button type="button" class="quiet" data-choose="${path}">${icon(Images)}Choose from library</button></div></div></div>`;
  }
  function field(path, key, item, list = "") {
    if (key === "focus") return "";
    if (key === "image" || key === "logo") return photo(path, key, item);
    const value = item[key] ?? "";
    if (area === "sections")
      return `<label class="switch"><span>${label(area, "", key)}</span><input type="checkbox" role="switch" name="${path}" ${value === "on" ? "checked" : ""}></label>`;
    const long =
      ["description", "quote", "address", "note", "empty", "festivalsNote"].includes(key) ||
      (list === "slides" && key === "title");
    const type =
      { date: "date", email: "email", phone: "tel", mapUrl: "url" }[key] ??
      "text";
    const hint = named(hints, area, list, key);
    const id = "f-" + path.replaceAll(".", "-");
    const shared = `id="${id}" name="${path}" ${hint ? `aria-describedby="${id}-hint"` : ""}`;
    return `<div class="field"><label for="${id}">${label(area, list, key)}${blank(area, key) ? " <small>optional</small>" : ""}</label>${
      long
        ? `<textarea ${shared} rows="${key === "description" ? 4 : 2}">${escape(value)}</textarea>`
        : `<input type="${type}" ${shared} value="${escape(value)}">`
    }${hint ? `<small id="${id}-hint">${hint}</small>` : ""}</div>`;
  }
  function entry(key, item, i, items) {
    const open = unfolded.has(item);
    const heading =
      (item.title ?? item.name ?? item.alt ?? "").replace(/\s+/g, " ") ||
      `New ${lists[key]}`;
    const detail =
      key === "slides"
        ? (places[i] ?? "Before the gallery")
        : key === "events" && item.date
          ? new Date(item.date + "T12:00").toLocaleDateString("en-IN", {
              dateStyle: "long",
            })
          : (item.season ?? item.location ?? "");
    const act = (name, symbol, text, off) =>
      `<button type="button" class="round" data-act="${name}" aria-label="${text}" title="${text}" ${off ? "disabled" : ""}>${icon(symbol)}</button>`;
    return `<li data-list="${key}" data-index="${i}" class="${open ? "open" : ""}"><div class="entry">
<button type="button" class="unfold" aria-expanded="${open}">${item.image ? `<img src="${escape(thumb(item.image))}" alt="" loading="lazy">` : ""}<span><b>${escape(heading)}</b>${detail && `<small>${escape(detail)}</small>`}</span>${icon(ChevronDown)}</button>
<div class="tools">${act("up", ArrowUp, "Move up", !i)}${act("down", ArrowDown, "Move down", i === items.length - 1)}${act("remove", Trash2, "Remove", items.length === 1 && !optional(key))}</div></div>
${
  open
    ? `<div class="fields">${Object.keys(template(area, key))
        .map((k) => field(`${key}.${i}.${k}`, k, item, key))
        .join("")}</div>`
    : ""
}</li>`;
  }
  function collection(key, items) {
    const one = lists[key];
    const add =
      key === "photos"
        ? `<label class="pill">${icon(Upload)}Add photos<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" data-add-photos="${key}"></label><button type="button" class="quiet" data-add-existing="${key}">${icon(Images)}Add from library</button>`
        : `<button type="button" class="pill" data-add="${key}">${icon(Plus)}Add ${/^[aeiou]/.test(one) ? "an" : "a"} ${one}</button>`;
    const none = {
      events: "No upcoming events. Add one and it appears on the Programmes page.",
      reviews: "No reviews, so this part of the home page is hidden.",
      festivals: "No festivals, so this part of the website is hidden.",
    }[key];
    return `<section class="collection"><header><h2>${key === "slides" ? "Pictures" : words(key)} <small>${items.length}</small></h2><div class="choices">${add}</div></header>
${items.length ? `<ul>${items.map((item, i) => entry(key, item, i, items)).join("")}</ul>` : `<p class="empty">${none}</p>`}</section>`;
  }
  function edit() {
    const [title, , , about] = areas[area];
    const values = Object.entries(content[area]);
    const single = values.filter(([, v]) => !Array.isArray(v)),
      many = values.filter(([, v]) => Array.isArray(v));
    // Lists come first where they are what people come to change
    const card = `<section class="card">${single.map(([key]) => field(key, key, content[area])).join("")}</section>`;
    const rows = many.map(([key, items]) => collection(key, items));
    if (area === "programmes") rows.unshift(rows.pop());
    editor.innerHTML = `<h1>${title}</h1><p class="about">${about}</p>${
      rows.length
        ? rows.join("") +
          `<h2 class="other">Words${single.some(([k]) => k === "image") ? " and picture" : ""} on this part</h2>` +
          card
        : card
    }`;
  }

  /* The other screens */

  const jump = (key, text, symbol) =>
    `<button data-area="${key}" class="tile">${icon(symbol)}<b>${text}</b></button>`;
  function overview() {
    const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: "Asia/Kolkata",
    });
    const next = content.programmes.events
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    editor.innerHTML = `<h1>What would you like to change?</h1><p class="about">Nothing on the website changes until you press Publish.</p>
<div class="tiles">${jump("programmes", "Add an event", CalendarDays)}${jump("gallery", "Add photos", Images)}${jump("reviews", "Add a review", MessagesSquare)}${jump("contact", "Change timings or phone", Phone)}${jump("homepage", "Change the main pictures", DoorOpen)}${jump("sections", "Show or hide a section", Eye)}</div>
<section class="card facts"><p><b>Next event</b>${next ? `${escape(next.title || "Untitled")}, ${escape(next.date)}` : "None planned"}</p><p><b>Opening hours</b>${escape(content.contact.days)}, ${escape(content.contact.hours)}</p><p><b>Gallery</b>${content.gallery.photos.length} photos</p><p><b>Reviews</b>${content.reviews.reviews.length}</p></section>`;
  }
  const inUse = (path) => JSON.stringify(content).includes(`"${path}"`);
  async function photos() {
    editor.innerHTML = `<h1>Photo library</h1><p class="about">Every photo you can use on the website. Anyone can open an uploaded photo, so add only photos that may be public.</p><div class="choices"><label class="pill">${icon(Upload)}Upload photos<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" data-add-photos=""></label></div><div class="grid"></div>`;
    const paths = await work(() => request("images"));
    if (area !== "library" || !paths) return;
    editor.querySelector(".grid").innerHTML = paths
      .map(
        (path) =>
          `<figure><img src="${thumb(path)}" alt="" loading="lazy"><figcaption>${inUse(path) ? "On the website" : path.startsWith("/uploads/") ? `<button class="quiet" data-erase="${path}">${icon(Trash2)}Delete</button>` : "Not used"}</figcaption></figure>`,
      )
      .join("");
  }
  async function history() {
    editor.innerHTML = `<h1>Earlier versions</h1><p class="about">Each time someone publishes, the website is kept here. Bring one back, check it in Preview, then publish it.</p><section class="card"><ul class="plain"></ul></section>`;
    const versions = await work(() => request("history"));
    if (area !== "history" || !versions) return;
    const row = (v, text) =>
      `<li><span>${text}</span>${v === version ? "<small>On the website now</small>" : `<button class="quiet" data-restore="${v}">Bring back</button>`}</li>`;
    editor.querySelector(".plain").innerHTML =
      versions
        .map(({ version: v, date }) =>
          row(
            v,
            new Date(date).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          ),
        )
        .join("") + row(1, "The website as it was first made");
  }
  async function team() {
    editor.innerHTML = `<h1>People & password</h1><p class="about">Everyone listed here can change the whole website.</p>
<section class="card"><h2>Who has access</h2><ul class="plain"></ul></section>
<form class="card" id="invite"><h2>Give someone access</h2><label class="field"><span>Email</span><input type="email" name="email" required autocomplete="off" autocapitalize="none"></label>${secret("password", "Password for them, at least 12 characters", "new-password")}<button class="pill">Give access</button></form>
<form class="card" id="change"><h2>Change your password</h2><input type="email" autocomplete="username" value="${escape(session.email)}" hidden>${secret("current", "Current password", "current-password")}${secret("password", "New password, at least 12 characters", "new-password")}<button class="pill">Change password</button></form>`;
    const list = await work(() => request("people"));
    if (area !== "people" || !list) return;
    editor.querySelector(".plain").innerHTML = list
      .map(
        ({ email, fixed }) =>
          `<li><span>${escape(email)}</span>${email === session.email ? "<small>You</small>" : fixed ? "<small>Set by the website’s host</small>" : `<button class="quiet" data-revoke="${escape(email)}">Remove</button>`}</li>`,
      )
      .join("");
  }
  const screens = { overview, library: photos, history, people: team };
  const draw = () => (screens[area] ?? edit)();
  function go(key) {
    area = key;
    $("#toast").className = "";
    $$("#side [data-area]").forEach((b) => {
      if (b.dataset.area === key) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    side(false);
    draw();
    scrollTo({ top: 0, behavior: "instant" });
  }
  function side(open) {
    document.body.classList.toggle("side", open);
    $(".burger").setAttribute("aria-expanded", String(open));
  }

  /* Photos */

  // Uploads one after another, so a slow connection still makes progress
  async function uploadAll(files, each) {
    let done = 0;
    await work(async () => {
      for (const file of files) {
        toast(
          files.length > 1
            ? `Uploading ${done + 1} of ${files.length}…`
            : "Uploading…",
        );
        each(await upload(file));
        done++;
      }
    });
    if (done === files.length)
      toast(
        area === "library"
          ? "Added to the library."
          : "Added. Press Publish to show it on the website.",
      );
    return done;
  }
  function place(path, src) {
    const [item, key] = reach(path);
    item[key] = src;
    if ("focus" in item) item.focus = "";
    changed();
    draw();
  }
  function choose(done) {
    work(() => request("images")).then((paths) => {
      if (!paths) return;
      const box = $("#library");
      box.querySelector(".grid").innerHTML = paths
        .map(
          (path, i) =>
            `<button data-path="${path}" aria-label="Photo ${i + 1}"><img src="${thumb(path)}" alt="" loading="lazy"></button>`,
        )
        .join("");
      box.querySelector(".grid").onclick = (e) => {
        const path = e.target.closest("[data-path]")?.dataset.path;
        if (!path) return;
        box.close();
        done(path);
      };
      box.showModal();
    });
  }
  function addPhoto(key, path) {
    const item = { image: path, alt: "" };
    content[area][key].push(item);
    return item;
  }

  /* Everything that can be pressed or typed in the editor */

  editor.oninput = ({ target }) => {
    if (!target.name || target.closest("form") || target.type === "file") return;
    set(
      target.name,
      target.type === "checkbox"
        ? target.checked
          ? "on"
          : "off"
        : target.value,
    );
    target.closest(".field")?.classList.remove("wrong");
    // Keep the folded heading in step with what is typed
    const row = target.closest("[data-list]");
    if (/\.(title|name|alt)$/.test(target.name) && row) {
      const item = content[area][row.dataset.list][row.dataset.index];
      const text = item.title ?? item.name ?? item.alt;
      row.querySelector(".unfold b").textContent =
        text || `New ${lists[row.dataset.list]}`;
    }
  };
  editor.onchange = async ({ target }) => {
    const files = [...(target.files ?? [])];
    if (!files.length) return;
    if (target.dataset.upload)
      return uploadAll(files, (src) => place(target.dataset.upload, src));
    const key = target.dataset.addPhotos;
    let first;
    await uploadAll(files, (src) => {
      if (!key) return;
      const item = addPhoto(key, src);
      first ??= item;
      changed();
    });
    draw();
    if (first)
      editor
        .querySelector(
          `[data-list="${key}"][data-index="${content[area][key].indexOf(first)}"]`,
        )
        ?.scrollIntoView({ block: "center" });
  };
  function aim(button, x, y) {
    const within = (n) => Math.round(Math.min(100, Math.max(0, n)));
    const [item] = reach(button.dataset.aim);
    item.focus = `${within(x)} ${within(y)}`;
    Object.assign(button.querySelector("i").style, {
      left: within(x) + "%",
      top: within(y) + "%",
    });
    changed();
  }
  editor.onkeydown = (e) => {
    const button = e.target.closest("[data-aim]");
    const step = {
      ArrowLeft: [-5, 0],
      ArrowRight: [5, 0],
      ArrowUp: [0, -5],
      ArrowDown: [0, 5],
    }[e.key];
    if (!button || !step) return;
    e.preventDefault();
    const [item] = reach(button.dataset.aim);
    const [x, y] = (item.focus || "50 50").split(" ").map(Number);
    aim(button, x + step[0], y + step[1]);
  };
  editor.onclick = async (e) => {
    reveal(e);
    const b = e.target.closest("button");
    if (!b) return;
    const { dataset: d } = b;
    if (d.area) return go(d.area);
    if (d.aim) {
      // Keyboard presses carry no position. The arrow keys move the point.
      if (!e.detail) return;
      const r = b.getBoundingClientRect();
      return aim(
        b,
        ((e.clientX - r.left) / r.width) * 100,
        ((e.clientY - r.top) / r.height) * 100,
      );
    }
    if (d.choose) return choose((src) => place(d.choose, src));
    if (d.addExisting)
      return choose((src) => {
        unfolded.add(addPhoto(d.addExisting, src));
        changed();
        draw();
        editor
          .querySelector(`[data-list="${d.addExisting}"]:last-child`)
          .scrollIntoView({ block: "center" });
      });
    if (d.add) {
      const item = Object.fromEntries(
        Object.entries(template(area, d.add)).map(([key, value]) => [
          key,
          key === "image" ? value : "",
        ]),
      );
      content[area][d.add].push(item);
      unfolded.add(item);
      changed();
      draw();
      const row = editor.querySelector(`[data-list="${d.add}"]:last-child`);
      row.scrollIntoView({ block: "center" });
      row.querySelector("[name]")?.focus({ preventScroll: true });
      return;
    }
    if (d.erase) {
      if (!confirm("Delete this photo for good? This cannot be undone.")) return;
      const done = await work(async () => {
        await request("images", { path: d.erase }, "DELETE");
        return true;
      });
      if (done) b.closest("figure").remove();
      return;
    }
    if (d.restore) {
      const old = await work(() => request("history/" + d.restore));
      if (!old) return;
      content = old;
      changed();
      go("overview");
      return toast("Brought back. Check it in Preview, then press Publish.");
    }
    if (d.revoke) {
      if (!confirm(`Remove access for ${d.revoke}?`)) return;
      await work(() => request("people", { email: d.revoke }, "DELETE"));
      return draw();
    }
    const row = b.closest("[data-list]");
    if (!row) return;
    const key = row.dataset.list,
      i = Number(row.dataset.index),
      items = content[area][key],
      item = items[i];
    if (b.matches(".unfold")) {
      if (unfolded.has(item)) unfolded.delete(item);
      else unfolded.add(item);
      draw();
      return editor
        .querySelector(`[data-list="${key}"][data-index="${i}"] .unfold`)
        .focus({ preventScroll: true });
    }
    if (d.act === "remove") {
      if (!confirm("Remove this from the website when you publish?")) return;
      items.splice(i, 1);
      changed();
      return draw();
    }
    const to = i + (d.act === "up" ? -1 : 1);
    [items[i], items[to]] = [items[to], items[i]];
    changed();
    draw();
    const moved = editor.querySelector(
      `[data-list="${key}"][data-index="${to}"]`,
    );
    moved.scrollIntoView({ block: "nearest" });
    moved
      .querySelector(`[data-act="${d.act}"]:not(:disabled), .unfold`)
      .focus({ preventScroll: true });
  };
  editor.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      values = Object.fromEntries(new FormData(form));
    const invite = form.id === "invite";
    const done = await work(async () => {
      await request(invite ? "people" : "password", values);
      return true;
    });
    if (!done) return;
    toast(
      invite
        ? "Added. Share the sign-in with them privately."
        : "Password changed. Other devices have been signed out.",
    );
    draw();
  };

  /* Preview and publishing */

  const box = $("#preview"),
    stage = box.querySelector(".stage");
  let wide = innerWidth < 700 ? 390 : 1440;
  function fit() {
    const frame = stage.firstElementChild;
    if (!frame) return;
    const room = stage.getBoundingClientRect();
    const scale = Math.min(1, room.width / wide);
    // Phones and tablets keep a natural height; everything else fills the room
    const height = Math.min(
      room.height / scale,
      { 390: 844, 820: 1180 }[wide] ?? Infinity,
    );
    Object.assign(frame.style, {
      width: wide + "px",
      height: height + "px",
      transform: `translateX(-50%) scale(${scale})`,
    });
    box
      .querySelectorAll("[data-width]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(Number(b.dataset.width) === wide)),
      );
  }
  function show(path) {
    // Read by the page inside the frame
    window.preview = { content, pictures, path };
    const frame = document.createElement("iframe");
    frame.title = "The website with your changes";
    frame.src = "/preview" + (path.includes("#") ? path.slice(path.indexOf("#")) : "");
    frame.onload = () => {
      const inside = frame.contentDocument;
      inside.addEventListener(
        "click",
        (e) => {
          const link = e.target.closest("a[href]");
          const to = link?.getAttribute("href");
          if (!to || to.startsWith("#")) return;
          e.preventDefault();
          if (to.startsWith("/")) show(to);
        },
        true,
      );
    };
    stage.replaceChildren(frame);
    if (!box.open) box.showModal();
    fit();
  }
  $("#look").onclick = () => show(areas[area][2] ?? "/");
  box.onclick = (e) => {
    const chosen = e.target.closest("[data-width]");
    if (!chosen) return;
    wide = Number(chosen.dataset.width);
    fit();
  };
  box.onclose = () => stage.replaceChildren();
  addEventListener("resize", fit);
  $$("[data-close]").forEach(
    (b) => (b.onclick = () => b.closest("dialog").close()),
  );

  // Opens the field that stops the website from being published
  function point([group, key, i, name]) {
    if (i !== undefined) unfolded.add(content[group][key][i]);
    go(group);
    const path = [key, i, name].filter((k) => k !== undefined).join(".");
    const input = editor.querySelector(`[name="${path}"]`);
    input?.closest(".field").classList.add("wrong");
    input?.scrollIntoView({ block: "center" });
    input?.focus({ preventScroll: true });
    const list = i === undefined ? "" : key;
    toast(
      `Please check “${label(group, list, name ?? key)}”. It is empty or not written in the right way.`,
      true,
    );
  }
  $("#publish").onclick = async () => {
    try {
      validate(content);
    } catch (error) {
      if (error.at) return point(error.at);
      throw error;
    }
    const sent = structuredClone(content);
    const done = await work(async () => {
      const result = await request("site", { version, content: sent }, "PUT");
      version = result.version;
      return true;
    });
    if (!done) return;
    live = sent;
    forget();
    refresh();
    toast("Published. The website is up to date.");
    // Asks for each page once, so the next visitor finds it ready
    for (const path of ["/", "/visit", "/programmes", "/gallery"])
      fetch(path).catch(() => {});
    if (area === "history") draw();
  };
  $("#discard").onclick = async () => {
    if (!confirm("Discard every change since the last publish?")) return;
    const now = await work(() => request("site"));
    if (!now) return;
    ({ version, content: live } = now);
    content = structuredClone(live);
    forget();
    refresh();
    draw();
  };
  $("#leave").onclick = async () => {
    if (dirty() && !confirm("Sign out and discard your unpublished changes?"))
      return;
    if ((await work(async () => (await request("logout", {}), true))) === false)
      return;
    forget();
    live = content;
    location.reload();
  };
  $(".burger").onclick = () => side(!document.body.classList.contains("side"));
  $("#side").onclick = (e) => {
    const key = e.target.closest("[data-area]")?.dataset.area;
    if (key) go(key);
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#side, .burger")) side(false);
  });
  addEventListener("keydown", (e) => e.key === "Escape" && side(false));
  addEventListener("beforeunload", (e) => {
    if (dirty()) e.preventDefault();
  });

  let draft;
  try {
    draft = JSON.parse(localStorage.getItem(saved));
  } catch {
    // Nothing usable was kept
  }
  if (draft?.version === version) {
    // Fills in anything the website has gained since
    content = complete({ content: draft.content });
    toast("Your unpublished changes from last time are here.");
  } else if (draft) {
    localStorage.removeItem(saved);
    toast("Someone published since your last visit, so your old unpublished changes were cleared.", true);
  }
  refresh();
  go("overview");
}
