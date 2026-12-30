// The website as it will look, beside the editor. It follows every change while
// it is typed, shows where the open field is, and lets the person pick anything
// on the page to change it.
import { blank, pictured } from "./content";
import { page } from "./page";

/* Which words on the page come from which field */

// Every text is wrapped in two private characters before the page is built.
// Afterwards they show which elements it ended up in, and are taken out again.
const start = 0xe000,
  finish = 0xf8ff;
const signs = /[\ue000-\uf8ff]/g;
const settings = ["focus", "date", "mapUrl", "url"];

function sign(content, hold) {
  const paths = [];
  const walk = (value, path) => {
    if (Array.isArray(value)) return value.map((v, i) => walk(v, `${path}.${i}`));
    if (typeof value === "object") {
      const out = Object.fromEntries(
        Object.entries(value).map(([key, v]) => [
          key,
          walk(v, path ? `${path}.${key}` : key),
        ]),
      );
      if ("url" in value || Object.keys(value).some(pictured)) out.at = path;
      return out;
    }
    const [group, ...rest] = path.split(".");
    const key = rest.at(-1);
    if (group === "sections" || pictured(key) || settings.includes(key)) return value;
    // An entry that is still empty shows what belongs there
    const text = (value || (blank(group, key) ? "" : hold(path))).replace(signs, "");
    if (!text || paths.length === finish - start) return text;
    paths.push(path);
    return String.fromCharCode(start + paths.length - 1) + text + String.fromCharCode(finish);
  };
  return [walk(content, ""), paths];
}

// The finished page as elements, with data-edit naming the fields in each
function compose(content, route, pictures, hold) {
  const [signed, paths] = sign(content, hold);
  const box = document.createElement("template");
  box.innerHTML = `<div>${page(route, signed, false, pictures).html}</div>`;
  const root = box.content.firstChild;
  const walker = document.createTreeWalker(root, 5);
  let node, open;
  while ((node = walker.nextNode())) {
    if (node.nodeType === 1) {
      for (const { name, value } of [...node.attributes])
        if (signs.test(value)) node.setAttribute(name, value.replace(signs, ""));
      continue;
    }
    const here = new Set(open ? [open] : []);
    for (const [letter] of node.data.matchAll(signs)) {
      const code = letter.charCodeAt(0);
      open = code === finish ? undefined : paths[code - start];
      if (open) here.add(open);
    }
    if (!here.size) continue;
    node.data = node.data.replace(signs, "");
    const { dataset } = node.parentElement;
    for (const path of dataset.edit?.split(" ") ?? []) here.add(path);
    dataset.edit = [...here].join(" ");
  }
  return root;
}

/* Changing the page in place, so nothing flickers or jumps */

const kind = (node) =>
  node.nodeType === 1
    ? node.nodeName + "#" + node.id + "." + (node.classList[0] ?? "")
    : node.nodeType;
// Applies what differs between two versions of an element to the live one
function patch(live, before, after) {
  if (before.isEqualNode(after)) return;
  if (after.nodeType !== 1) {
    live.data = after.data;
    return;
  }
  for (const name of new Set([
    ...before.getAttributeNames(),
    ...after.getAttributeNames(),
  ])) {
    const value = after.getAttribute(name);
    if (value === before.getAttribute(name)) continue;
    if (value === null) live.removeAttribute(name);
    else live.setAttribute(name, value);
  }
  const now = [...live.childNodes],
    old = [...before.childNodes],
    next = [...after.childNodes];
  const fresh = (node) => live.ownerDocument.importNode(node, true);
  next.forEach((node, i) => {
    if (!now[i]) live.append(fresh(node));
    else if (old[i] && kind(old[i]) === kind(node)) patch(now[i], old[i], node);
    else now[i].replaceWith(fresh(node));
  });
  now.slice(next.length).forEach((node) => node.remove());
}

/* Finding a field on the page */

const all = (root, selector) => [...root.querySelectorAll(selector)];
const under = (path) => `[data-edit^="${path}."], [data-edit*=" ${path}."]`;
const blocks = "section, .today, header, footer, dialog";
// `path` is one field, or the start of several: an entry, a list, a whole part.
// Some words appear in several places. The one that counts is in the block that
// shows most of the same part.
function find(root, path) {
  const [part] = path.split(".");
  const counts = new Map();
  for (const el of all(root, under(part))) {
    const block = el.closest(blocks);
    counts.set(block, (counts.get(block) ?? 0) + 1);
  }
  const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (path === part) return main;
  const best = (list) => list.find((el) => main.contains(el)) ?? list[0];
  const field = best(all(root, `[data-edit~="${path}"]`));
  if (field) return field;
  return best(all(root, under(path)))?.closest(
    /\.\d+$/.test(path)
      ? "li, figure, details, dl > div, .thumb, section"
      : blocks,
  );
}

const dress = `
*, ::before, ::after { animation: none !important; transition: none !important; }
html { scroll-behavior: auto !important; scrollbar-width: none; overscroll-behavior: contain; }
main > *, footer { content-visibility: visible !important; }
[data-edit], a, button, summary { cursor: pointer !important; }
#give[open] { position: fixed; inset: 0; margin: auto; z-index: 60; box-shadow: 0 0 0 100vmax #1a0305b3; }
.edit-ring { position: fixed; z-index: 99; border: calc(3px * var(--k)) solid #1665d8; border-radius: 8px; box-shadow: 0 0 0 calc(2px * var(--k)) #fff; pointer-events: none; }
.edit-ring span { position: absolute; left: calc(-3px * var(--k)); top: calc(-3px * var(--k)); max-width: 420px; padding: 3px 10px; overflow: hidden; border-radius: 6px 0 6px 0; background: #1665d8; color: #fff; font: 560 calc(14px * var(--k))/1.5 var(--sans); text-overflow: ellipsis; white-space: nowrap; transform: translateY(-100%); }
.edit-ring.low span { transform: none; }
.edit-ring.end span { left: auto; right: -3px; border-radius: 0 6px 0 6px; }
.edit-ring.hover { border: calc(2px * var(--k)) dashed #1665d8; }
`;

export function createView(stage, { pictures, hold, name, pick, moved }) {
  let frame, doc, win, refresh;
  let content,
    route = "",
    drawn; // what the frame shows now
  let wide = 390,
    tall = 700,
    room = 700,
    shift = 0,
    pinned = false;
  let chosen, chosenAt, ring, hover;

  const build = (to) => compose(content, to, pictures, hold);

  /* Fitting the page into the space there is */

  let device = "phone";
  // In a low space the frame stays as tall as a real phone, and only part of it
  // is seen. `shift` is how far down that part begins.
  function fit() {
    if (!frame) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const stacked = matchMedia("(max-width: 899px)").matches;
    wide = stacked ? width : device === "phone" ? 390 : 1280;
    const scale = Math.min(1, width / wide);
    room = height / scale;
    tall = stacked
      ? Math.max(room, Math.min(780, innerHeight * 0.85))
      : Math.min(room, device === "phone" ? 844 : 800);
    Object.assign(frame.style, {
      width: wide + "px",
      height: tall + "px",
      left: (width - wide * scale) / 2 + "px",
    });
    // Keeps the rings and their labels readable when the page is shown smaller
    doc.documentElement.style.setProperty("--k", 1 / scale);
    slide(shift);
  }
  function slide(to) {
    const scale = Math.min(1, stage.clientWidth / wide);
    shift = Math.min(Math.max(0, to), Math.max(0, tall - room));
    frame.style.transform = `translateY(${-shift * scale}px) scale(${scale})`;
  }
  function follow() {
    if (!pinned && tall > room) {
      const end = doc.documentElement.scrollHeight - tall;
      slide((tall - room) * Math.min(1, win.scrollY / Math.max(1, end)));
    }
    place();
  }

  /* The rings around what is being changed */

  function outline(box, el, text) {
    box.hidden = !el;
    if (!el) return;
    let { left, top, right, bottom } = el.getBoundingClientRect();
    // Only the part that is not cut off by the frame around it
    for (let up = el.parentElement; up && up !== doc.body; up = up.parentElement) {
      if (win.getComputedStyle(up).overflowX === "visible") continue;
      const edge = up.getBoundingClientRect();
      left = Math.max(left, edge.left);
      top = Math.max(top, edge.top);
      right = Math.min(right, edge.right);
      bottom = Math.min(bottom, edge.bottom);
    }
    left = Math.max(left - 6, 3);
    right = Math.min(right + 6, wide - 3);
    if (right <= left || bottom <= top) return (box.hidden = true);
    if (bottom - top > tall * 0.8) {
      top = Math.max(top, 9);
      bottom = Math.min(bottom, tall - 9);
    }
    Object.assign(box.style, {
      left: left + "px",
      top: top - 6 + "px",
      width: right - left + "px",
      height: bottom - top + 12 + "px",
    });
    box.firstChild.textContent = text;
    box.classList.toggle("low", top - 6 - box.firstChild.offsetHeight < shift);
    box.classList.toggle("end", left > wide - 200);
  }
  function target() {
    if (!chosen) return;
    if (chosenAt?.isConnected && chosenAt.matches(`[data-edit~="${chosen}"]`))
      return chosenAt;
    return find(doc, chosen);
  }
  const place = () => ring && outline(ring, target(), chosen && name(chosen));

  /* Showing the page */

  let loading = 0;
  function load(to) {
    const turn = ++loading;
    return new Promise((done) => {
      const next = document.createElement("iframe");
      const tree = build(to);
      next.title = "Your website, with your changes";
      next.tabIndex = -1;
      next.show = {
        html: tree.innerHTML,
        ready(update) {
          if (turn !== loading) return next.remove();
          frame?.remove();
          frame = next;
          win = next.contentWindow;
          doc = next.contentDocument;
          refresh = update;
          drawn = tree;
          route = to;
          chosenAt = undefined;
          pinned = false;
          shift = 0;
          enter();
          fit();
          moved(route);
          // What was typed while the page loaded
          draw();
          next.classList.add("ready");
          done(true);
        },
      };
      next.src = "/preview";
      stage.append(next);
    });
  }
  function enter() {
    const style = doc.createElement("style");
    style.textContent = dress;
    doc.head.append(style);
    [ring, hover] = ["edit-ring", "edit-ring hover"].map((name) => {
      const box = doc.createElement("div");
      box.className = name;
      box.hidden = true;
      box.append(doc.createElement("span"));
      doc.body.append(box);
      return box;
    });
    const pointed = ({ clientX, clientY }) => {
      let el = doc
        .elementsFromPoint(clientX, clientY)
        .map((el) => el.closest("[data-edit]"))
        .find(Boolean);
      // A heading split over lines is picked as a whole
      while (el?.parentElement.matches(`[data-edit~="${el.dataset.edit}"]`))
        el = el.parentElement;
      return el;
    };
    win.addEventListener("scroll", follow, { passive: true });
    doc.addEventListener("scroll", place, { passive: true, capture: true });
    win.addEventListener("scrollend", follow);
    win.addEventListener("resize", place);
    doc.addEventListener("load", place, true);
    for (const type of ["wheel", "touchmove"])
      doc.addEventListener(type, () => (pinned = false), { passive: true });
    doc.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const el = pointed(e);
      outline(hover, el === target() ? undefined : el, el && "Change this");
    });
    doc.documentElement.addEventListener("pointerleave", () => (hover.hidden = true));
    // Nothing on the page acts as it would for a visitor. It is picked instead.
    win.addEventListener(
      "click",
      (e) => {
        // The menu button on a phone still opens the menu
        if (e.target.closest(".toggle")) return;
        e.preventDefault();
        e.stopPropagation();
        hover.hidden = true;
        const el = pointed(e);
        if (!el) return;
        const [path] = el.dataset.edit.split(" ");
        chosen = path;
        chosenAt = el;
        const to = el.closest("a")?.getAttribute("href").match(/^\/(\w+)$/)?.[1];
        pick(path, el.closest("[data-give]") ? "give" : to !== route && to);
        place();
      },
      true,
    );
    win.addEventListener("submit", (e) => e.preventDefault(), true);
  }
  function draw() {
    if (!frame) return;
    const tree = build(route);
    if (!tree.isEqualNode(drawn)) {
      patch(doc.querySelector("#root"), drawn, tree);
      drawn = tree;
      refresh();
    }
    place();
  }

  /* Bringing a field into sight */

  function bring(el) {
    const give = doc.querySelector("#give");
    give.toggleAttribute("open", give.contains(el));
    const fold = el.closest("details");
    if (fold) fold.open = true;
    const inMenu = Boolean(el.closest("#menu")) && wide <= 1100;
    if (doc.querySelector(".top").classList.contains("open") !== inMenu)
      doc.querySelector(".toggle").click();
    // The header steps aside further down the page
    if (el.closest(".top")) win.scrollTo({ top: 0, behavior: "instant" });
    if (!el.closest(".top, dialog")) {
      const walk = el.closest(".darshan");
      const { top, height } = el.getBoundingClientRect(),
        from = win.scrollY;
      let to = from + top - Math.max(90, (tall - height) / 2);
      // The doorway stays in place while it opens. Its words show at the end.
      if (walk)
        to = el.closest(".welcome, .scene") ? walk.offsetHeight - tall : 0;
      const far = Math.abs(to - from);
      const gentle =
        far < tall * 2 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      win.scrollTo({ top: to, behavior: gentle && !walk ? "smooth" : "instant" });
      // Rows that are swiped sideways
      for (let up = el.parentElement; up !== doc.body; up = up.parentElement) {
        if (!/auto|scroll/.test(win.getComputedStyle(up).overflowX)) continue;
        const row = up.getBoundingClientRect(),
          own = el.getBoundingClientRect();
        up.scrollLeft += own.left + own.width / 2 - row.left - row.width / 2;
      }
      pinned = true;
      // Where it will be once the scrolling has ended
      const end = Math.max(0, Math.min(to, doc.documentElement.scrollHeight - tall));
      const y = walk ? el.getBoundingClientRect().top : from + top - end;
      const seen = walk && !el.closest(".welcome") && height > room ? 0 : y;
      slide(height > room - 60 ? seen - 40 : seen - (room - height) / 2);
    } else {
      pinned = true;
      // A window taller than the screen scrolls by itself
      const box = el.closest(".sheet");
      if (box) {
        const inside = el.getBoundingClientRect(),
          outer = box.getBoundingClientRect();
        box.scrollTop +=
          inside.top + inside.height / 2 - outer.top - outer.height / 2;
      }
      const { top, height } = el.getBoundingClientRect();
      slide(top - Math.max(40, (room - height) / 2));
    }
    place();
  }
  let asked = 0;
  // Shows the first of these fields that is on a page, trying `first`, then the
  // page in view, then the others. Answers whether there was one.
  async function locate(paths, first = route) {
    const turn = ++asked;
    const order = [...new Set([first, route, "", "programmes", "visit", "gallery"])];
    for (const path of paths)
      for (const to of order) {
        if (!find(build(to), path)) continue;
        if (to !== route || !frame) await load(to);
        if (turn !== asked) return true;
        chosen = path;
        chosenAt = undefined;
        draw(); // what was changed a moment ago
        const el = find(doc, path);
        if (el) bring(el);
        return true;
      }
    if (!frame) await load(first);
    chosen = undefined;
    place();
    return false;
  }

  let waiting;
  new ResizeObserver(() => {
    fit();
    if (frame) follow();
  }).observe(stage);
  return {
    locate,
    fit,
    // Follows the typing, at most once per frame
    show(next) {
      content = next;
      cancelAnimationFrame(waiting);
      waiting = requestAnimationFrame(draw);
    },
    async open(to) {
      asked++;
      chosen = undefined;
      if (to !== route || !frame) await load(to);
      else {
        doc.querySelector("#give").removeAttribute("open");
        win.scrollTo({ top: 0, behavior: "instant" });
        pinned = false;
        slide(0);
        place();
      }
    },
    set device(value) {
      device = value;
      fit();
    },
  };
}
