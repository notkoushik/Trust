import "./admin.css";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  ChevronDown,
  Expand,
  Eye,
  EyeOff,
  Globe,
  Images,
  LogOut,
  Maximize2,
  Menu,
  Monitor,
  MousePointerClick,
  PencilLine,
  Plus,
  Smartphone,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide";
import {
  areas,
  day,
  hint,
  kinds,
  label,
  menu,
  pages,
  summary,
  switches,
  unused,
} from "./areas";
import { compare, differ, places, trace } from "./changes";
import {
  blank,
  complete,
  optional,
  pictured,
  posters,
  template,
  validate,
} from "./content";
import { page } from "./page";
import { describe } from "./sizes";
import { tidyLink } from "./social";
import { escape, icon, $, $$ } from "./utils";
import { createView } from "./view";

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
    database:
      "Add DATABASE_URL with the address of the Postgres database, from Supabase.",
    email: "Add ADMIN_EMAIL with the email you will sign in with.",
    password: "Add ADMIN_PASSWORD with a password of at least 12 characters.",
  };
  root.innerHTML = `<main class="gate"><form>${brand}<h1>Almost ready</h1><p>The website works. The admin needs these settings first. In Vercel they are under Settings, Environment Variables. On your own computer they are in the .env file.</p>
<ol>${missing.map((key) => `<li>${steps[key]}</li>`).join("")}<li>Redeploy or restart the website, then refresh this page.</li></ol><a href="/">Back to the website</a></form></main>`;
}

/* Signed in */

const saved = "ashram-draft";
const formats = "image/jpeg,image/png,image/webp,image/avif";
const quote = (text) => (text ? `“${escape(text)}”` : "<i>empty</i>");
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const a = (word) => (/^[aeiou]/.test(word) ? "an " : "a ") + word;
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });

export async function admin(root) {
  document.title = "Ashram Studio";
  document.body.classList.add("studio");
  const session = await request("session");
  if (session.missing.length) return notReady(root, session.missing);
  if (!session.email) return signIn(root);

  let { version, content: live, pictures } = await request("site");
  let content = structuredClone(live);
  // Which published entry each entry here came from
  let origin = trace(live, content);
  let changes = [];
  let area = "overview",
    opened, // the one entry that is unfolded
    busy = false,
    comparing = false;
  const spread = new Set(); // parts whose smaller words are unfolded

  root.innerHTML = `<a class="skip" href="#editor">Skip to content</a>
<header class="bar"><button class="burger" aria-label="All parts of the website" aria-expanded="false" aria-controls="side">${icon(Menu)}</button>${brand}
<div class="actions"><span id="status" role="status"></span><button class="pill" id="publish"><span>Check &amp; publish</span><b></b></button></div></header>
<nav id="side" aria-label="Parts of the website">${Object.entries(menu)
    .map(
      ([heading, keys]) =>
        `<div>${heading && `<h2>${heading}</h2>`}${keys.map((key) => `<button data-area="${key}">${icon(areas[key].symbol)}<span>${areas[key].name}</span><i hidden></i></button>`).join("")}</div>`,
    )
    .join("")}
<div><a href="/" target="_blank" rel="noopener">${icon(Globe)}Open the website</a><button id="leave">${icon(LogOut)}Sign out</button></div></nav>
<section id="view" aria-label="Your website">
<header><select id="route" aria-label="Page to show">${Object.entries(pages)
    .map(([key, name]) => `<option value="${key}">${name}</option>`)
    .join("")}</select>
<button id="compare" aria-pressed="false" hidden>Compare</button>
<div class="devices" role="group" aria-label="Screen size"><button data-device="phone" aria-label="Phone" title="Phone">${icon(Smartphone)}</button><button data-device="computer" aria-label="Computer" title="Computer">${icon(Monitor)}</button></div>
<button class="round" id="taller" aria-label="Make the website larger" aria-expanded="false">${icon(Maximize2)}</button>
<button class="round" id="look" aria-label="Try the website as a visitor" title="Try the website as a visitor">${icon(Expand)}</button></header>
<div class="stage"></div><p id="note" role="status" hidden></p></section>
<main id="editor" tabindex="-1"></main>
<div id="toast" role="status"><span></span><button hidden></button></div>
<dialog id="library" aria-label="Choose a photo"><header><h2>Choose a photo</h2><button class="round" data-close aria-label="Close">${icon(X)}</button></header><div class="grid"></div></dialog>
<dialog id="review" aria-labelledby="review-title"><header><h2 id="review-title"></h2><button class="round" data-close aria-label="Close">${icon(X)}</button></header><ul></ul><div class="finish"><button class="quiet" id="discard">Undo everything</button><button class="pill" id="confirm"></button></div></dialog>
<dialog id="preview" aria-label="Try the website"><header><div class="devices" role="group" aria-label="Screen size"><button data-width="390">Phone</button><button data-width="820">Tablet</button><button data-width="1440">Computer</button></div><button class="round" data-close aria-label="Close">${icon(X)}</button></header><div class="stage"></div></dialog>`;
  const editor = $("#editor");

  /* Telling the person what is going on */

  let fade;
  function toast(text, { bad = false, action, run } = {}) {
    const box = $("#toast"),
      button = box.querySelector("button");
    box.querySelector("span").textContent = text;
    button.hidden = !action;
    button.textContent = action ?? "";
    button.onclick = () => {
      box.className = "";
      run();
    };
    box.className = bad ? "shown bad" : "shown";
    clearTimeout(fade);
    fade = setTimeout(() => (box.className = ""), bad || action ? 9000 : 4500);
  }
  function refresh() {
    const n = changes.length;
    $("#status").textContent = busy
      ? "Working…"
      : n
        ? "Only you can see this until you publish"
        : "Everything is published";
    $("#publish").disabled = busy || !n;
    $("#publish b").textContent = n || "";
    $("#publish b").hidden = !n;
    $("#publish").setAttribute(
      "aria-label",
      n ? `Check & publish ${plural(n, "change")}` : "Check & publish",
    );
    for (const id of ["#confirm", "#discard"]) $(id).disabled = busy;
    editor.inert = busy;
    document.body.classList.toggle("changed", n > 0);
    document.body.classList.toggle("comparing", comparing);
    $("#compare").hidden = !n;
    $("#compare").setAttribute("aria-pressed", String(comparing));
    $$("#side [data-area]").forEach((b) => {
      const here = changes.filter(({ group }) => group === b.dataset.area).length;
      const mark = b.querySelector("i");
      mark.hidden = !here;
      mark.textContent = here;
      mark.title = plural(here, "change");
    });
  }
  // Marks what is different, right where it was changed
  function annotate() {
    editor.querySelectorAll("[data-path]").forEach((box) => {
      const { path } = box.dataset,
        [group, key, i, name] = path.split(".");
      const item = name ? content[group][key][i] : content[group];
      if (!item) return; // just removed, and about to be redrawn
      const from = name ? origin.get(item) : live[group];
      const field = name ?? key;
      const value = item[field] ?? "",
        old = from?.[field] ?? "";
      const photo = pictured(field);
      const moved =
        field === "image" && from && (item.focus ?? "") !== (from.focus ?? "");
      const edited = Boolean(from) && (value !== old || moved);
      box.classList.toggle("edited", edited);
      const was = box.querySelector(".was");
      if (!was) return;
      was.hidden = !edited;
      if (edited)
        was.innerHTML = `<span>${
          photo
            ? value === old
              ? "You moved the part in view."
              : old
                ? `<img src="${escape(thumb(old))}" alt=""> is on the website now`
                : "The website has no poster here now."
            : `On the website now: ${quote(old)}`
        }</span><button type="button" data-back="${path}">${icon(Undo2)}Undo</button>`;
    });
    editor.querySelectorAll("[data-list]").forEach((row) => {
      const [group, key] = row.dataset.list.split(".");
      const item = content[group][key][row.dataset.index];
      if (!item) return;
      const tag = row.querySelector(".tag");
      const fresh = !origin.get(item);
      const edited = changes.some((c) => c.item === item && c.kind === "edited");
      tag.hidden = !fresh && !edited;
      tag.textContent = fresh ? "New" : "Changed";
    });
    const snippet = editor.querySelector(".snippet");
    if (snippet) {
      snippet.querySelector("b").textContent = content.identity.pageTitle;
      snippet.querySelector("p").textContent = content.identity.description;
    }
  }

  // Unpublished work is kept on this device, in case the page is closed
  let keeping;
  function changed() {
    changes = compare(live, content, origin);
    comparing = false;
    refresh();
    annotate();
    view.show(content);
    tell();
    clearTimeout(keeping);
    keeping = setTimeout(() => {
      try {
        if (changes.length)
          localStorage.setItem(
            saved,
            JSON.stringify({
              version,
              content,
              from: places(live, content, origin),
            }),
          );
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
      toast(
        error.status === 401
          ? "Please sign in again. Your changes are kept on this device."
          : error.message,
        { bad: true },
      );
      return false;
    } finally {
      busy = false;
      refresh();
    }
  }
  // "gallery.photos.2.alt" becomes the photo and "alt"
  function reach(path) {
    const keys = path.split("."),
      last = keys.pop();
    return [keys.reduce((item, key) => item[key], content), last];
  }

  /* The website beside the editor */

  const view = createView($("#view .stage"), {
    pictures,
    hold: label,
    name: (path) => {
      const [group, key, i, name] = path.split(".");
      return name || (key && i === undefined && !kinds[key])
        ? label(path)
        : key
          ? kinds[key][i === undefined ? 1 : 0].replace(/^./, (c) => c.toUpperCase())
          : areas[group].name;
    },
    moved: (route) => ($("#route").value = route),
    pick(path, leads) {
      const [group] = path.split(".");
      if (comparing) {
        // Entries may stand elsewhere in the unpublished version
        return go(group);
      }
      // Back to the small view, where it has to be brought into sight again
      const tall = document.body.classList.contains("tall");
      if (tall) taller(false);
      go(group, path, !tall);
      if (leads) lead(leads);
    },
  });
  const hiddenEvent = (path) => {
    const [group, key, i] = path.split(".");
    const item = group === "programmes" && key === "events" && content[group][key][i];
    if (!item || item.date >= today()) return;
    return item.date
      ? "This date has passed, so visitors do not see this event."
      : "Choose a date, and this event will show on the website.";
  };
  const inSearch = (path) =>
    ["identity.pageTitle", "identity.description"].includes(path);
  // The switched-off part of the home page that this belongs to, if any
  const hiddenPart = (path) =>
    Object.keys(switches).find(
      (key) =>
        content.sections[key] === "off" &&
        (path === "sections." + key ||
          (path + ".").startsWith(switches[key] + ".")),
    );
  // Where to look for a field: itself, then what it belongs to
  function spots(path) {
    const [group, key, i, name] = path.split(".");
    const off = hiddenPart(path);
    // Photos and programmes still have their own pages
    const elsewhere = ["gallery", "events", "activities", "festivals"].includes(off);
    if (inSearch(path) || path === "sections") return [];
    if (off && (group === "sections" || !elsewhere)) return [];
    if (group === "sections")
      return key === "events"
        ? [switches[key], "programmes.eventsTitle"]
        : [switches[key]];
    if (!key && areas[group].start) return [areas[group].start];
    if (hiddenEvent(path)) return ["programmes.eventsTitle"];
    const list = [path];
    if (["alt", "focus"].includes(name ?? key))
      list.push(path.replace(/\w+$/, "image"));
    if (name) list.push(`${group}.${key}.${i}`);
    if (i) list.push(`${group}.${key}`);
    if (key) list.push(group);
    return list;
  }
  let current = "";
  function look(path, first) {
    current = path;
    tell();
    if (!document.body.classList.contains("solo"))
      view.locate(spots(path), first);
  }
  // A line under the website when something cannot be seen, and why
  function tell(text, action, run) {
    const box = $("#note");
    if (comparing) {
      text = "This is what visitors see now.";
      action = "Back to my changes";
      run = () => compareWith(false);
    } else if (!text && current) {
      const off = hiddenPart(current);
      if (
        current === "sections.events" &&
        !content.programmes.events.some(({ date }) => date >= today())
      )
        text =
          "The home page shows this part once there is an event with a date to come.";
      else if (inSearch(current))
        text = "Google shows this in its results. It is not on the page itself.";
      else if (hiddenEvent(current)) text = hiddenEvent(current);
      else if (off) {
        text = `“${label("sections." + off)}” is hidden, so visitors do not see it on the home page.`;
        action = "Show it";
        run = () => {
          content.sections[off] = "on";
          changed();
          draw();
          look(current);
        };
      }
    }
    box.hidden = !text;
    box.innerHTML = text
      ? `<span>${escape(text)}</span>${action ? `<button>${action}</button>` : ""}`
      : "";
    if (action) box.querySelector("button").onclick = run;
  }
  // Links are picked, not followed, so offer where they lead
  function lead(to) {
    if (to === "give")
      return tell("This button opens the Donate window.", "Show it", () =>
        go("donations"),
      );
    tell(`This leads to the ${pages[to]}.`, "Open it", () => {
      current = "";
      tell();
      view.open(to);
    });
  }
  function compareWith(on) {
    comparing = on;
    refresh();
    tell();
    view.show(on ? live : content);
  }
  $("#compare").onclick = () => compareWith(!comparing);
  $("#route").onchange = (e) => {
    current = "";
    tell();
    view.open(e.target.value);
  };
  function device(name) {
    view.device = name;
    document.body.classList.toggle("computer", name === "computer");
    $$("[data-device]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.device === name)),
    );
  }
  $$("[data-device]").forEach(
    (b) => (b.onclick = () => device(b.dataset.device)),
  );
  // Wide screens have room for the computer version beside the editor
  device(innerWidth >= 1700 ? "computer" : "phone");
  function taller(on) {
    document.body.classList.toggle("tall", on);
    $("#taller").setAttribute("aria-expanded", String(on));
    view.fit();
  }
  $("#taller").onclick = () => {
    taller(!document.body.classList.contains("tall"));
    scrollTo({ top: 0, behavior: "instant" });
  };

  /* Editing one part of the website */

  const thumb = (path) =>
    describe(path, pictures)?.files.find(([, w]) => w >= 224)?.[0] ?? path;
  const larger = (path) =>
    describe(path, pictures)?.files.find(([, w]) => w >= 800)?.[0] ?? path;
  const was = '<p class="was" hidden></p>';
  function photo(path, key, item) {
    // Pictures shown whole have no part to choose
    const cropped =
      key === "image" &&
      !/^(trust|founder|donations)\.|^gallery\.photos\./.test(path);
    const [x, y] = (item.focus || "50 50").split(" ");
    return `<div class="photo" data-path="${path}">
<button type="button" class="aim" ${cropped ? `data-aim="${path}" aria-label="Choose the part of the photo that always stays in view"` : "disabled"}><img src="${escape(larger(item[key]))}" alt="">${cropped ? `<i style="left:${x}%;top:${y}%"></i>` : ""}</button>
<div><b>${label(path)}</b>
<div class="choices"><label class="pill">${icon(Upload)}Replace photo<input type="file" accept="${formats}" data-upload="${path}"></label><button type="button" class="quiet" data-choose="${path}">${icon(Images)}Use one from the library</button></div>${cropped ? "<p>Tap the most important spot, such as a face. It stays in view when a screen crops the photo.</p>" : ""}${hint(path) ? `<p>${hint(path)}</p>` : ""}${was}</div></div>`;
  }
  // Up to two posters, shown whole here as they are on the website
  function posterSlots(path, item) {
    const own = posters(item);
    const slot = (key, i) => {
      const at = `${path}.${key}`,
        name = i ? "Second poster" : "Poster";
      if (!item[key] && i && !own.length) return "";
      return `<div class="slot" data-path="${at}">${
        item[key]
          ? `<img src="${escape(larger(item[key]))}" alt="${name}"><div class="choices"><label class="quiet">${icon(Upload)}Replace<input type="file" accept="${formats}" data-upload="${at}" aria-label="Replace ${name.toLowerCase()}"></label><button type="button" class="quiet" data-clear="${at}" aria-label="Remove ${name.toLowerCase()}">${icon(Trash2)}Remove</button></div>`
          : `<label class="drop">${icon(Upload)}<b>${own.length ? "Add a second poster" : "Add a poster"}</b><small>${own.length ? "It stands beside the first" : "You can choose two at once"}</small><input type="file" multiple accept="${formats}" data-add-posters="${path}"></label><button type="button" class="quiet" data-choose="${at}">${icon(Images)}Library</button>`
      }${was}</div>`;
    };
    return `<div class="posters-field"><b>Posters <small>optional</small></b><p>Shown whole, never cut off. Any shape fits, and visitors can tap one to see it large.</p>
<div class="slots">${["poster", "poster2"].map(slot).join("")}</div>${own.length > 1 ? `<button type="button" class="quiet" data-swap="${path}">${icon(ArrowLeftRight)}Swap the two posters</button>` : ""}</div>`;
  }
  const toggle = (key, text) =>
    `<label class="switch" data-path="sections.${key}"><span>${text}</span><input type="checkbox" role="switch" name="sections.${key}" ${content.sections[key] === "on" ? "checked" : ""}></label>`;
  function field(path, item) {
    const key = path.split(".").at(-1);
    if (key === "focus" || key === "poster2") return "";
    if (key === "poster")
      return posterSlots(path.replace(/\.poster$/, ""), item);
    if (key === "image" || key === "logo") return photo(path, key, item);
    const value = item[key] ?? "";
    const long =
      ["description", "quote", "address", "note", "empty", "festivalsNote"].includes(key) ||
      /^homepage\.slides\.\d+\.title$/.test(path);
    const type =
      { date: "date", email: "email", phone: "tel", mapUrl: "url", url: "url" }[key] ??
      "text";
    const help = hint(path);
    const id = "f-" + path.replaceAll(".", "-");
    const shared = `id="${id}" name="${path}" ${help ? `aria-describedby="${id}-hint"` : ""}`;
    return `<div class="field" data-path="${path}"><label for="${id}">${label(path)}${blank(path.split(".")[0], key) ? " <small>optional</small>" : ""}</label>${
      long
        ? `<textarea ${shared} rows="${key === "description" || key === "quote" ? 3 : 2}">${escape(value)}</textarea>`
        : `<input type="${type}" ${shared} value="${escape(value)}">`
    }${help ? `<small id="${id}-hint">${help}</small>` : ""}${was}</div>`;
  }
  function entry(key, item, i, items) {
    const path = `${area}.${key}.${i}`,
      open = opened === item,
      one = kinds[key][0];
    const [title, detail] = summary(key, item, i);
    const face = item.image || item[posters(item)[0]];
    const act = (name, symbol, text, off) =>
      `<button type="button" class="quiet" data-act="${name}" ${off ? "disabled" : ""}>${icon(symbol)}${text}</button>`;
    return `<li data-list="${area}.${key}" data-index="${i}" class="${open ? "open" : ""}">
<button type="button" class="unfold" aria-expanded="${open}">${face ? `<img src="${escape(thumb(face))}" alt="" loading="lazy">` : ""}<span><b>${escape(title)}</b>${detail && `<small>${escape(detail)}</small>`}</span><em class="tag" hidden></em>${icon(open ? ChevronDown : PencilLine)}</button>
${
  open
    ? `<div class="fields">${Object.keys(template(area, key))
        .map((name) => field(`${path}.${name}`, item))
        .join(
          "",
        )}<div class="tools">${act("up", ArrowUp, "Move up", !i)}${act("down", ArrowDown, "Move down", i === items.length - 1)}${act("remove", Trash2, "Remove " + one, items.length === 1 && !optional(key))}</div></div>`
    : ""
}</li>`;
  }
  function collection(key, items) {
    const [one, many] = kinds[key];
    const add =
      key === "photos"
        ? `<label class="pill">${icon(Upload)}Add photos<input type="file" multiple accept="${formats}" data-add-photos="${key}"></label><button type="button" class="quiet" data-add-existing="${key}">${icon(Images)}Add from library</button>`
        : `<button type="button" class="pill" data-add="${key}">${icon(Plus)}Add ${a(one)}</button>`;
    const none = {
      events:
        "No upcoming events. The home page leaves this part out, and the Programmes page asks visitors to call.",
      reviews: "No reviews, so visitors do not see this part.",
      festivals: "No festivals, so visitors do not see this part.",
      accounts: "No accounts, so visitors do not see this part.",
    }[key];
    return `<section class="collection ${key === "photos" ? "tiled" : ""}"><header><h2>${many} <small>${items.length}</small></h2><div class="choices">${add}</div></header>
${items.length ? `<ul>${items.map((item, i) => entry(key, item, i, items)).join("")}</ul>` : `<p class="empty">${none}</p>`}</section>`;
  }
  // Single fields that are not named in a group, folded away under the rest
  function smaller(key) {
    const known = (areas[key].groups ?? []).flatMap(([, keys]) => keys);
    return Object.entries(content[key])
      .filter(
        ([name, value]) =>
          !Array.isArray(value) &&
          !known.includes(name) &&
          name !== "focus" &&
          !unused.includes(`${key}.${name}`),
      )
      .map(([name]) => name);
  }
  function edit() {
    const { name, about, groups = [], shown = [] } = areas[area];
    const card = (heading, keys) =>
      `<section class="card">${heading && `<h2>${heading}</h2>`}${keys.map((key) => field(`${area}.${key}`, content[area])).join("")}${
        keys.includes("pageTitle")
          ? `<div class="snippet"><small>How it looks in Google</small><span>${location.host}</span><b></b><p></p></div>`
          : ""
      }</section>`;
    const rows = Object.entries(content[area])
      .filter(([, value]) => Array.isArray(value))
      .map(([key, items]) => collection(key, items));
    if (area === "programmes") rows.unshift(rows.pop());
    const rest = area === "sections" ? [] : smaller(area);
    editor.innerHTML = `<h1>${name}</h1><p class="about">${about}</p>${
      area === "sections"
        ? `<section class="card">${Object.keys(switches)
            .map((key) => toggle(key, label("sections." + key)))
            .join("")}</section>`
        : shown.length
          ? `<section class="card shown">${shown.map((key) => toggle(key, shown.length > 1 || area === "contact" ? `Show “${label("sections." + key)}” on the home page` : "Show this part on the home page")).join("")}</section>`
          : ""
    }${rows.join("")}${groups.map(([heading, keys]) => card(heading, keys)).join("")}${
      rest.length
        ? `<details class="card more" ${spread.has(area) ? "open" : ""}><summary>Headings and link words${icon(ChevronDown)}</summary>${rest.map((key) => field(`${area}.${key}`, content[area])).join("")}</details>`
        : ""
    }`;
  }

  /* The other screens */

  function overview() {
    const jump = (key, text, detail) =>
      `<button data-area="${key}" class="tile">${icon(areas[key].symbol)}<b>${text}</b><small>${detail}</small></button>`;
    const n = changes.length;
    editor.innerHTML = `<h1>What would you like to change?</h1>
<p class="tip">${icon(MousePointerClick)}<span><b>Tap any words or photo on your website</b> to change them. Or choose something here.</span></p>
${n ? `<section class="card waiting"><p><b>${plural(n, "change")} not published yet.</b> Visitors still see the website as it was.</p><button class="pill" data-check>See ${n === 1 ? "it" : "them"}</button></section>` : ""}
<div class="tiles">${jump("reviews", "Reviews", "Add or change what devotees say")}${jump("gallery", "Photos", "Add, replace or remove photos")}${jump("programmes", "Events & posters", "Announce a puja, event or festival")}${jump("contact", "Timings & phone", "Opening hours, phone, address")}${jump("homepage", "Main pictures", "The large pictures and their words")}${jump("sections", "Show or hide", "Switch parts on or off")}</div>
<ol class="steps"><li><b>Change</b>The website beside this updates as you type.</li><li><b>Check</b>See every change, before and after.</li><li><b>Publish</b>Only then do visitors see it.</li></ol>`;
  }
  const inUse = (path) => JSON.stringify([content, live]).includes(`"${path}"`);
  async function photos() {
    editor.innerHTML = `<h1>Photo library</h1><p class="about">Every photo you can use. To put one on the website, open Gallery photos or tap a photo on your website. Anyone can open an uploaded photo, so add only photos that may be public.</p><div class="choices"><label class="pill">${icon(Upload)}Upload photos<input type="file" multiple accept="${formats}" data-add-photos=""></label></div><div class="grid"></div>`;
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
    editor.innerHTML = `<h1>Earlier versions</h1><p class="about">Every time someone publishes, the website is kept here. If you bring one back, you first see what would change. Nothing is public until you publish it.</p><section class="card"><ul class="plain"></ul></section>`;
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
  function draw() {
    (screens[area] ?? edit)();
    annotate();
  }
  // Opens a part of the website. `path` is the field to go to, and `picked`
  // means the person is already looking at it on the website.
  function go(key, path, picked = false) {
    area = key;
    opened = undefined;
    if (comparing) compareWith(false);
    $("#toast").className = "";
    if (path) {
      const [, list, i] = path.split(".");
      if (i !== undefined) opened = content[key][list][i];
      else if (area !== "sections" && smaller(key).includes(list)) spread.add(key);
    }
    document.body.classList.toggle("solo", ["library", "history", "people"].includes(key));
    document.body.classList.toggle("home", key === "overview");
    $$("#side [data-area]").forEach((b) => {
      if (b.dataset.area === key) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    side(false);
    draw();
    if (path) return goTo(path, picked);
    scrollTo({ top: 0, behavior: "instant" });
    if (key === "overview") {
      current = "";
      tell();
      view.open("");
    } else look(key, areas[key].route);
  }
  let picking = false;
  function goTo(path, picked) {
    const box =
      editor.querySelector(`[data-path="${path}"]`) ??
      editor.querySelector(".open");
    if (!picked) look(path);
    else {
      current = path;
      tell();
    }
    if (!box) return;
    box.scrollIntoView({ block: "center", behavior: "instant" });
    box.classList.remove("here");
    void box.offsetWidth;
    box.classList.add("here");
    // On a touch screen the keyboard would cover what was just picked
    if (matchMedia("(pointer: coarse)").matches) return;
    picking = true;
    (box.querySelector("input:not([type=file]), textarea, .aim:not(:disabled), .pill input") ?? box).focus({
      preventScroll: true,
    });
    picking = false;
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
            ? `Uploading photo ${done + 1} of ${files.length}…`
            : "Uploading the photo…",
        );
        each(await upload(file));
        done++;
      }
    });
    if (done === files.length)
      toast(
        area === "library"
          ? "Added to the library."
          : "Added. Visitors see it once you publish.",
      );
    return done;
  }
  function place(path, src) {
    const [item, key] = reach(path);
    item[key] = src;
    if ("focus" in item) item.focus = "";
    changed();
    draw();
    look(path);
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
  function added(key, items) {
    content[area][key].push(...items);
    changed();
    const i = content[area][key].indexOf(items[0]);
    go(area, `${area}.${key}.${i}.${Object.keys(template(area, key))[key === "photos" ? 1 : 0]}`);
  }

  /* Everything that can be pressed or typed in the editor */

  editor.oninput = ({ target }) => {
    if (!target.name || target.closest("form") || target.type === "file") return;
    const [item, key] = reach(target.name);
    item[key] =
      target.type === "checkbox"
        ? target.checked
          ? "on"
          : "off"
        : target.value;
    target.closest(".field")?.classList.remove("wrong");
    // Keep the entry's heading in step with what is typed
    const row = target.closest("[data-list]");
    if (row) {
      const [title, detail] = summary(row.dataset.list.split(".")[1], item, Number(row.dataset.index));
      row.querySelector(".unfold b").textContent = title;
      const small = row.querySelector(".unfold small");
      if (small) small.textContent = detail;
    }
    const seen = target.type === "date" || target.type === "checkbox";
    changed();
    if (seen) look(target.name);
  };
  // Shows a field on the website as soon as someone goes to it
  editor.addEventListener("focusin", ({ target }) => {
    const path = target.closest("[data-path]")?.dataset.path;
    if (!path || picking || path === current || target.type === "checkbox") return;
    look(path);
  });
  editor.addEventListener(
    "toggle",
    ({ target }) => {
      if (target.open) spread.add(area);
      else spread.delete(area);
    },
    true,
  );
  editor.onchange = async ({ target }) => {
    // Links are often pasted without their beginning, or with extras
    if (/\.url$/.test(target.name) && tidyLink(target.value) !== target.value) {
      target.value = tidyLink(target.value);
      target.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const files = [...(target.files ?? [])];
    if (!files.length) return;
    if (target.dataset.addPosters) {
      const path = target.dataset.addPosters;
      const item = path.split(".").reduce((one, key) => one[key], content);
      const free = ["poster", "poster2"].filter((key) => !item[key]);
      const spots = [...free];
      const done = await uploadAll(files.slice(0, free.length), (src) =>
        place(`${path}.${spots.shift()}`, src),
      );
      if (done && files.length > free.length)
        toast("Each one can have two posters, so the rest were left out.", {
          bad: true,
        });
      return;
    }
    if (target.dataset.upload)
      return uploadAll(files, (src) => place(target.dataset.upload, src));
    const key = target.dataset.addPhotos;
    const items = [];
    await uploadAll(files, (src) => items.push({ image: src, alt: "" }));
    if (!key) return draw();
    if (items.length) added(key, items);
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
    if ("check" in d) return check();
    if (d.back) {
      const [item, key] = reach(d.back);
      const [group, , i] = d.back.split(".");
      const from = i === undefined ? live[group] : origin.get(item);
      item[key] = from[key] ?? "";
      if (key === "image" && (from.focus || item.focus)) item.focus = from.focus ?? "";
      changed();
      draw();
      return look(d.back);
    }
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
    if (d.clear) {
      const [item, key] = reach(d.clear),
        old = item[key];
      place(d.clear, "");
      return toast("Poster removed. Visitors still see it until you publish.", {
        action: "Undo",
        run() {
          item[key] = old;
          changed();
          go(d.clear.split(".")[0], d.clear);
        },
      });
    }
    if (d.swap) {
      const [item] = reach(d.swap + ".poster");
      [item.poster, item.poster2] = [item.poster2, item.poster];
      changed();
      draw();
      return look(d.swap + ".poster");
    }
    if (d.addExisting)
      return choose((src) => added(d.addExisting, [{ image: src, alt: "" }]));
    if (d.add)
      return added(d.add, [
        Object.fromEntries(
          Object.entries(template(area, d.add)).map(([key, value]) => [
            key,
            key === "image" ? value : "",
          ]),
        ),
      ]);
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
      origin = trace(live, content);
      changed();
      go("overview");
      if (changes.length) return check();
      return toast("That version is the same as the website now.");
    }
    if (d.revoke) {
      if (!confirm(`Remove access for ${d.revoke}?`)) return;
      await work(() => request("people", { email: d.revoke }, "DELETE"));
      return draw();
    }
    const row = b.closest("[data-list]");
    if (!row) return;
    const key = row.dataset.list.split(".")[1],
      i = Number(row.dataset.index),
      items = content[area][key],
      item = items[i];
    if (b.matches(".unfold")) {
      opened = opened === item ? undefined : item;
      draw();
      const now = editor.querySelector(`[data-list="${area}.${key}"][data-index="${i}"]`);
      now.scrollIntoView({ block: "nearest", behavior: "instant" });
      now.querySelector(".unfold").focus({ preventScroll: true });
      return look(`${area}.${key}.${i}`);
    }
    if (d.act === "remove") {
      items.splice(i, 1);
      opened = undefined;
      changed();
      draw();
      look(`${area}.${key}`);
      return toast(`Removed. Visitors still see this ${kinds[key][0]} until you publish.`, {
        action: "Undo",
        run() {
          items.splice(i, 0, item);
          changed();
          go(row.dataset.list.split(".")[0], `${row.dataset.list}.${i}`);
        },
      });
    }
    const to = i + (d.act === "up" ? -1 : 1);
    [items[i], items[to]] = [items[to], items[i]];
    changed();
    draw();
    const moved = editor.querySelector(`[data-list="${area}.${key}"][data-index="${to}"]`);
    moved.scrollIntoView({ block: "center", behavior: "instant" });
    moved
      .querySelector(`[data-act="${d.act}"]:not(:disabled), .unfold`)
      .focus({ preventScroll: true });
    look(`${area}.${key}.${to}`);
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

  /* Checking every change, then publishing */

  const list = $("#review ul");
  // One value as a person would see it: a photo, a state or the words
  function shown(row, group, side, item) {
    const value = row[side];
    if (pictured(row.key) && !value) return "<i>No poster</i>";
    if (pictured(row.key))
      return `<img src="${escape(larger(value))}" alt="">`;
    if (row.key === "focus")
      return `<img class="cut" src="${escape(larger(item.image))}" alt="" style="object-position:${(value || "50 50").split(" ").join("% ")}%">`;
    if (group === "sections") return value === "on" ? "Shown" : "Hidden";
    if (row.key === "date") return value ? day(value) : "<i>No date</i>";
    if (!value) return "<i>Empty</i>";
    if (!row.before || !row.after) return escape(value);
    return differ(row.before, row.after)
      [side === "before" ? 0 : 1].map(([text, differs]) =>
        differs ? `<mark>${escape(text)}</mark>` : escape(text),
      )
      .join("");
  }
  const pair = (before, after) =>
    `<div class="pair"><div><small>On the website now</small>${before}</div><div><small>After you publish</small>${after}</div></div>`;
  function card(change, i) {
    const { kind, group, list: key, item, rows, path } = change;
    const one = key && kinds[key][0];
    const heading = {
      added: () => `New ${one}`,
      removed: () => `Remove this ${one}`,
      moved: () => `New order of the ${kinds[key][1].toLowerCase()}`,
      edited: () => {
        if (group === "sections") return `“${label(path)}” on the home page`;
        if (!key) return label(path);
        const from = origin.get(item);
        return key === "photos"
          ? "Photo"
          : one.replace(/^./, (c) => c.toUpperCase()) +
              ": " +
              escape(key === "reviews" ? from.name : summary(key, from, 0)[0]);
      },
    }[kind]();
    const whole = () =>
      `<div class="whole">${Object.entries(item)
        .filter(([name, value]) => value && name !== "focus")
        .map(([name, value]) =>
          pictured(name)
            ? `<img src="${escape(larger(value))}" alt="">`
            : `<p><small>${label(`${group}.${key}.${name}`)}</small>${escape(name === "date" ? day(value) : value)}</p>`,
        )
        .join("")}</div>`;
    const order = (items) =>
      `<ol class="${items[0].image ? "thumbs" : ""}">${items.map((one, i) => `<li>${one.image ? `<img src="${escape(thumb(one.image))}" alt="">` : escape(summary(key, one, i)[0])}</li>`).join("")}</ol>`;
    const inside =
      kind === "moved"
        ? pair(order(change.before), order(change.after))
        : kind === "edited"
          ? rows
              .map(
                (row) =>
                  (key || rows.length > 1 ? `<h4>${label(`${group}.${key ? key + "." : ""}${row.key}`)}</h4>` : "") +
                  pair(
                    shown(row, group, "before", key ? origin.get(item) : live[group]),
                    shown(row, group, "after", item ?? content[group]),
                  ),
              )
              .join("")
          : whole();
    const mark = { added: "New", removed: "Removed", moved: "Moved", edited: "Changed" }[kind];
    return `<li class="${kind}"><div class="top-line"><div><small>${areas[group].name}</small><h3>${heading}</h3></div><em class="tag">${mark}</em></div>${inside}
<div class="choices"><button class="quiet" data-undo="${i}">${icon(Undo2)}Undo this</button>${kind === "removed" || inSearch(path) || hiddenPart(path) ? "" : `<button class="quiet" data-show="${path}">${icon(Eye)}Show on the website</button>`}</div></li>`;
  }
  function check() {
    try {
      validate(content);
    } catch (error) {
      if (error.at) return point(error.at);
      throw error;
    }
    fill();
    if (!$("#review").open) $("#review").showModal();
    list.scrollTop = 0;
  }
  function fill() {
    const n = changes.length;
    $("#review-title").textContent = `${plural(n, "change")} to check`;
    $("#confirm").textContent = `Publish ${plural(n, "change")}`;
    list.innerHTML = changes.map(card).join("");
  }
  $("#publish").onclick = check;
  list.onclick = (e) => {
    const { undo, show } = e.target.closest("button")?.dataset ?? {};
    if (show) {
      $("#review").close();
      return go(show.split(".")[0], show);
    }
    if (undo === undefined) return;
    changes[undo].undo();
    changed();
    go(area);
    if (changes.length) return fill();
    $("#review").close();
    toast("Undone. The website stays as it was.");
  };
  // Opens the field that stops the website from being published
  function point([group, key, i, name]) {
    const path = [group, key, i, name].filter((k) => k !== undefined).join(".");
    go(group, path);
    const box = editor.querySelector(`[data-path="${path}"]`);
    box?.classList.add("wrong");
    box?.querySelector("input, textarea")?.focus({ preventScroll: true });
    toast(
      `Before you publish, fill in “${label(path)}”. It is empty or not written in the right way.`,
      { bad: true },
    );
  }
  $("#confirm").onclick = async () => {
    const sent = structuredClone(content);
    const done = await work(async () => {
      const result = await request("site", { version, content: sent }, "PUT");
      version = result.version;
      return true;
    });
    $("#review").close();
    if (!done) return;
    live = sent;
    origin = trace(live, content);
    changed();
    forget();
    go(area);
    toast("Published. Visitors see it now.", {
      action: "Open the website",
      run: () => open("/", "_blank", "noopener"),
    });
    // Asks for each page once, so the next visitor finds it ready
    for (const path of ["/", "/visit", "/programmes", "/gallery"])
      fetch(path).catch(() => {});
  };
  $("#discard").onclick = async () => {
    if (!confirm("Undo every change since the last publish?")) return;
    const now = await work(() => request("site"));
    $("#review").close();
    if (!now) return;
    ({ version, content: live } = now);
    content = structuredClone(live);
    origin = trace(live, content);
    changed();
    forget();
    go(area);
  };

  /* Trying the whole website as a visitor */

  const box = $("#preview"),
    stage = box.querySelector(".stage");
  let wide = innerWidth < 700 ? 390 : innerWidth < 900 ? 820 : 1440;
  function fit() {
    const frame = stage.firstElementChild;
    if (!frame) return;
    const space = stage.getBoundingClientRect();
    const scale = Math.min(1, space.width / wide);
    // Phones and tablets keep a natural height; everything else fills the room
    const height = Math.min(
      space.height / scale,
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
    const frame = document.createElement("iframe");
    frame.title = "The website with your changes";
    frame.show = {
      html: page(path.split(/[/#]/)[1], content, false, pictures).html,
    };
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
  $("#look").onclick = () => show("/" + $("#route").value);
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

  $("#leave").onclick = async () => {
    if (
      changes.length &&
      !confirm("Sign out and lose your unpublished changes?")
    )
      return;
    if ((await work(async () => (await request("logout", {}), true))) === false)
      return;
    changes = [];
    forget();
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
    if (changes.length) e.preventDefault();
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
    origin = trace(live, content, draft.from);
  } else if (draft) localStorage.removeItem(saved);
  changed();
  go("overview");
  if (draft && draft.version !== version)
    toast(
      "Someone published since your last visit, so your old unpublished changes were cleared.",
      { bad: true },
    );
  else if (changes.length)
    toast("Your unpublished changes from last time are here.");
}
