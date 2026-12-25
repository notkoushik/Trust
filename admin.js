import "./admin.css";
import { escape, $, $$ } from "./utils";
import { template, optional, validate } from "./content";
import {
  createIcons,
  Globe,
  PanelTop,
  Image,
  HeartHandshake,
  Sun,
  UserRound,
  MapPin,
  MessagesSquare,
  Phone,
  Heart,
  Menu,
  Link,
  Settings,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  Trash2,
  LogOut,
  ExternalLink,
  Plus,
  Upload,
} from "lucide";
const icons = {
  Globe,
  PanelTop,
  Image,
  HeartHandshake,
  Sun,
  UserRound,
  MapPin,
  MessagesSquare,
  Phone,
  Heart,
  Menu,
  Link,
  Settings,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  Trash2,
  LogOut,
  ExternalLink,
  Plus,
  Upload,
};
const groups = {
  homepage: ["Homepage", "panel-top"],
  identity: ["Site identity", "globe"],
  navigation: ["Navigation", "menu"],
  shortcuts: ["Quick links", "link"],
  founder: ["Founder", "user-round"],
  programmes: ["Programmes & events", "sun"],
  seva: ["Seva", "heart-handshake"],
  trust: ["Trust & registrations", "shield-check"],
  gallery: ["Gallery", "image"],
  reviews: ["Reviews", "messages-square"],
  visit: ["Visitor guide", "map-pin"],
  contact: ["Contact & hours", "phone"],
  donations: ["Donations", "heart"],
  account: ["Password", "settings"],
};
const icon = (name) => `<i data-lucide="${name}"></i>`;
const title = (key) =>
  ({
    alt: "Image description",
    mapUrl: "Directions URL",
    link: "Link text",
    empty: "Message when no events are scheduled",
    logo: "Logo",
    pageTitle: "Browser title",
    telugu: "Name in Telugu",
    season: "Time of year",
    festivalsNote: "Note under the festival heading",
  })[key] ||
  key[0].toUpperCase() +
    key.slice(1).replace(/[A-Z]/g, (m) => " " + m.toLowerCase());
async function request(path, body, method = body ? "POST" : "GET") {
  const file = body instanceof File;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "X-Ashram": "admin",
      ...(body
        ? { "Content-Type": file ? body.type : "application/json" }
        : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  if (!res.ok) throw Error(await res.text());
  if (res.status !== 204) return res.json();
}
const password = (key, label, auto = "current-password") =>
  `<label>${label}<input type="password" name="${key}" required maxlength="256" autocomplete="${auto}"></label>`;
const field = (name, value, key) => {
  const v = escape(value);
  const label = title(key);
  if (["image", "logo"].includes(key))
    return `<div class="media"><img src="${v}" alt="Current ${label}"><label class="replace">${icon("upload")} Replace ${label.toLowerCase()}<input type="file" accept="image/jpeg,image/webp,image/png,image/avif" data-path="${name}"></label><button type="button" class="library-button">Choose existing</button></div>`;
  const type = ["date", "email"].includes(key)
    ? key
    : key === "mapUrl"
      ? "url"
      : "text";
  const multiline =
    ["description", "quote", "address"].includes(key) ||
    (name.startsWith("slides.") && key === "title");
  return `<label>${label}${multiline ? `<textarea name="${name}" rows="${key === "description" ? 4 : 2}">${v}</textarea>` : `<input type="${type}" name="${name}" value="${v}">`}</label>`;
};
const brand = '<img src="/emblem.webp" width="48" alt=""> Ashram Studio';
export async function admin(root) {
  document.title = "Ashram Studio · Administration";
  document.body.classList.add("studio");
  const session = await request("session").catch(() => null);
  if (!session) {
    root.innerHTML = `<form class="login"><div class="studio-brand">${brand}</div><h1>Welcome back</h1><p>Sign in to manage the Ashram website.</p>${password("password", "Admin password")}<button class="pill">Sign in</button><div role="alert"></div><a href="/">← Return to website</a></form>`;
    $("form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await request("login", { password: $("input").value });
        location.reload();
      } catch (error) {
        $('[role="alert"]').textContent = error.message;
      }
    };
    return;
  }
  let { version, content } = await request("site");
  let group = "homepage",
    dirty = false,
    busy = false;
  root.innerHTML = `<dialog id="library"><button class="close" aria-label="Close">×</button><h2>Choose an image</h2><div></div></dialog><aside><div class="studio-brand">${brand}</div><div class="sections">${Object.entries(
    groups,
  )
    .map(
      ([key, [label, symbol]]) =>
        `<button data-tab="${key}">${icon(symbol)}${label}</button>`,
    )
    .join(
      "",
    )}</div><button id="logout">${icon("log-out")}Sign out</button></aside>
 <section class="workspace"><div class="toolbar"><a href="/" target="_blank" rel="noopener">View site ${icon("external-link")}</a><span id="status" role="status">Published</span><button class="pill" id="publish" disabled>Publish changes</button></div>
 <div class="sheet"><div class="label">Website settings</div><h1></h1><div id="notice" role="alert"></div><div id="editor"></div></div></section>`;
  const notice = (msg) => ($("#notice").textContent = msg);
  const update = () => {
    $("#publish").disabled = !dirty || busy;
    $("#status").textContent = busy
      ? "Working…"
      : dirty
        ? "Unpublished changes"
        : "Published";
    $$("aside button,#editor button,#editor input,#editor textarea").forEach(
      (b) => (b.disabled = busy),
    );
  };
  function changed() {
    dirty = true;
    update();
  }
  function set(path, value) {
    const parts = path.split("."),
      last = parts.pop();
    parts.reduce((item, key) => item[key], content[group])[last] = value;
    changed();
  }
  function list(key, items) {
    const single = {
      activities: "activity",
      slides: "slide",
      services: "service",
      photos: "photo",
      reviews: "review",
      questions: "question",
      events: "event",
      festivals: "festival",
      registrations: "registration",
    }[key];
    return `<section class="collection"><h2>${title(key)} <small>${items.length}</small></h2>${items
      .map((item, i) => {
        const action = (a, symbol, label) =>
          `<button data-action="${a}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;
        return `<article data-list="${key}" data-index="${i}"><div class="row"><b>${title(single)} ${i + 1}</b>
   ${i ? action("up", "arrow-up", "Move up") : ""}${i < items.length - 1 ? action("down", "arrow-down", "Move down") : ""}${items.length > 1 || optional(key) ? action("delete", "trash-2", "Remove") : ""}</div>
   ${Object.entries(item)
     .map(([k, val]) => field(key + "." + i + "." + k, val, k))
     .join("")}</article>`;
      })
      .join(
        "",
      )}<button class="pill ghost" data-add="${key}">${icon("plus")}Add ${single}</button></section>`;
  }
  function display() {
    $$("[data-tab]").forEach((b) =>
      b.classList.toggle("chosen", b.dataset.tab === group),
    );
    $("h1").textContent = groups[group][0];
    notice(
      session.initial
        ? "Change your initial password in Password settings."
        : "",
    );
    const editor = $("#editor");
    if (group === "account") {
      editor.innerHTML = `<form>${password("current", "Current password")}${password("password", "New password · at least 12 characters", "new-password")}${password("repeat", "Confirm new password", "new-password")}<button class="pill">Change password</button></form>`;
      $("form").onsubmit = async (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.target));
        if (values.password !== values.repeat)
          return notice("The new passwords must match.");
        try {
          await request("password", values);
          session.initial = false;
          notice("Password updated. Other sessions have been signed out.");
          e.target.reset();
        } catch (error) {
          notice(error.message);
        }
      };
    } else {
      const fields = Object.entries(content[group]);
      editor.innerHTML =
        (group === "homepage"
          ? "<p>The first slide is the picture in the temple doorway. The second opens Spiritual Activities, the third opens Seva and any others come before the gallery. Use wide artwork with the subject on the right. Line breaks in titles are kept.</p>"
          : "") +
        '<div class="fields">' +
        fields
          .filter(([, v]) => typeof v === "string")
          .map(([key, v]) => field(key, v, key))
          .join("") +
        "</div>" +
        fields
          .filter(([, v]) => Array.isArray(v))
          .map(([key, v]) => list(key, v))
          .join("");
    }
    createIcons({ icons });
  }
  $$("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        group = b.dataset.tab;
        display();
        window.scrollTo({ top: 0, behavior: "instant" });
      }),
  );
  $("#editor").oninput = (e) => {
    if (group !== "account" && e.target.name)
      set(e.target.name, e.target.value);
  };
  $("#editor").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const el = e.target;
    busy = true;
    update();
    try {
      const { path } = await request("images", file);
      set(el.dataset.path, path);
      el.closest(".media").querySelector("img").src = path;
      notice("Image uploaded. Publish changes to update the site.");
    } catch (error) {
      notice(error.message);
      alert(error.message);
    } finally {
      el.value = "";
      busy = false;
      update();
    }
  };
  $("#editor").onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b || group === "account") return;
    if (b.matches(".library-button")) {
      const picker = $("#library"),
        media = b.closest(".media");
      const grid = $("#library div");
      try {
        const images = await request("images");
        grid.innerHTML = images
          .map(
            (src, i) =>
              `<button><img loading="lazy" alt="Image ${i + 1}" src="${escape(src)}"></button>`,
          )
          .join("");
        grid.onclick = (ev) => {
          const img = ev.target.closest("button")?.querySelector("img");
          if (!img) return;
          const src = img.getAttribute("src");
          set(media.querySelector("input").dataset.path, src);
          media.querySelector("img").src = src;
          picker.close();
        };
        picker.querySelector(".close").onclick = () => picker.close();
        picker.showModal();
      } catch (error) {
        alert(error.message);
      }
      return;
    }
    const add = b.dataset.add;
    if (add) {
      const item = Object.fromEntries(
        Object.entries(template(group, add)).map(([k, v]) => [
          k,
          k === "image" ? v : "",
        ]),
      );
      content[group][add].push(item);
      changed();
      display();
      const last = $$('[data-list="' + add + '"]').at(-1);
      last.scrollIntoView({ block: "center" });
      last.querySelector("[name]")?.focus({ preventScroll: true });
    } else if (b.dataset.action) {
      const { list: key, index } = b.closest("article").dataset,
        i = Number(index);
      const items = content[group][key],
        a = b.dataset.action;
      const target = i + (a === "up" ? -1 : 1);
      if (a === "delete") {
        if (!confirm("Remove this item from the website when you publish?"))
          return;
        items.splice(i, 1);
      } else [items[i], items[target]] = [items[target], items[i]];
      changed();
      display();
      if (a !== "delete")
        $(
          '[data-list="' + key + '"][data-index="' + target + '"]',
        ).scrollIntoView({ block: "center" });
    }
  };
  $("#publish").onclick = async () => {
    busy = true;
    update();
    try {
      validate(content);
      const result = await request("site", { content, version }, "PUT");
      version = result.version;
      dirty = false;
      notice("Published. Refresh any open public pages to see your changes.");
    } catch (error) {
      notice(error.message);
      alert(error.message);
    } finally {
      busy = false;
      update();
    }
  };
  $("#logout").onclick = async () => {
    if (dirty && !confirm("Discard unpublished changes and sign out?")) return;
    await request("logout", {});
    dirty = false;
    location.reload();
  };
  addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  display();
}
