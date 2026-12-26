import { $, $$ } from "./utils.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
// Visitors who ask for less motion get two still views instead of the walk
const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (t) => t * t * (3 - 2 * t);
// How long the hero trails the scroll, in ms. A finger already moves smoothly,
// so there the picture stays close under it.
const trail = matchMedia("(pointer: coarse)").matches ? 45 : 95;

// The scroll position, read once at the start of each step. Reading it again
// after a style has changed would make the browser work everything out twice.
let at = 0;
const locate = () => (at = scrollY);
addEventListener("scroll", locate, { passive: true });

// Runs a job once the page is on screen, so that it never delays it
const settled = (job) => requestAnimationFrame(() => setTimeout(job));

// Scrolls at a walking pace, and hands control back the moment it is wanted
function glide(to, duration) {
  if (still.matches) return scrollTo({ top: to, behavior: "instant" });
  const from = scrollY,
    began = performance.now(),
    stop = new AbortController();
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
    addEventListener(type, () => stop.abort(), {
      passive: true,
      signal: stop.signal,
    });
  requestAnimationFrame(function step(now) {
    if (stop.signal.aborted) return;
    const t = clamp((now - began) / duration);
    scrollTo({ top: mix(from, to, smooth(t)), behavior: "instant" });
    if (t < 1) requestAnimationFrame(step);
    else stop.abort();
  });
}

// The hero is a camera walking down a corridor. The sanctum sits ten units away
// and each doorway sits closer, so nearer doorways sweep past first.
function darshan() {
  const section = $(".darshan");
  if (!section) return;
  const view = $(".view"),
    sanctum = $(".sanctum"),
    art = $(".sanctum img"),
    corridor = $(".corridor"),
    doors = $$(".door"),
    names = $$(".darshan h1 span"),
    enter = $(".enter"),
    fading = [$(".mantra"), enter];
  const depth = 10,
    subject = 0.7054; // where the deity sits across the artwork
  // Everything that needs a layout is read here once, never while scrolling
  let box;
  function measure() {
    const w = view.clientWidth,
      h = view.clientHeight,
      size = doors[0].dataset.size,
      wide = doors[0].offsetWidth / size,
      tall = doors[0].offsetHeight / size,
      y = doors[0].offsetTop + doors[0].offsetHeight * 0.62,
      portrait = h > w,
      ratio = art.offsetWidth / art.offsetHeight,
      floor = portrait ? Math.round(h * 0.52) : h; // where the artwork ends
    box = {
      w,
      h,
      walk: section.offsetHeight - h,
      y,
      wide,
      tall,
      floor,
      ratio,
      left: art.offsetLeft,
      top: art.offsetTop,
      base: art.offsetHeight,
      restX: w * (portrait ? 0.5 : 0.74),
      // large enough that the opening has passed the edges of the screen
      grow: Math.max(
        w / wide,
        y / (tall * 0.62),
        portrait ? 0 : (h - y) / (tall * 0.38),
      ),
    };
    locate();
    shown = target();
    draw(shown);
  }
  // The camera eases after the scroll position, which turns the steps of a mouse
  // wheel into one steady walk. The page itself always scrolls natively.
  const target = () => clamp(at / box.walk);
  let shown, last;
  function follow(now) {
    const goal = target();
    shown += (goal - shown) * (1 - Math.exp(-Math.min(50, now - last) / trail));
    last = now;
    if (still.matches || Math.abs(goal - shown) < 0.0005) shown = goal;
    draw(shown);
    if (shown === goal) last = undefined;
    else requestAnimationFrame(follow);
  }
  // Scrolling during the arrival means the visitor is ready, so finish it. Once
  // over it is cleared away, because finished animations still cost time.
  settled(() => {
    const arrival = section
      .getAnimations({ subtree: true })
      .filter((a) => a.effect.getTiming().iterations === 1);
    const hurry = () => arrival.forEach((a) => a.updatePlaybackRate(6));
    if (at) hurry();
    else addEventListener("scroll", hurry, { once: true, passive: true });
    Promise.allSettled(arrival.map((a) => a.finished)).then(() => {
      section.classList.remove("arriving");
      $$(".leaf").forEach((leaf) => leaf.remove());
    });
  });
  function wake() {
    if (!box || last !== undefined || shown === target()) return;
    last = performance.now();
    requestAnimationFrame(follow);
  }
  function draw(p) {
    const { w, h, y, wide, tall, floor, ratio } = box;
    const t = still.matches ? Number(p > 0.4) : smooth(clamp(p / 0.78));
    const scale = box.grow ** t;
    const camera = depth - depth / scale;
    doors.forEach((el) => {
      const distance = depth / el.dataset.size - camera;
      el.style.visibility = distance > 0.2 ? "" : "hidden";
      if (distance > 0.2)
        el.style.transform = `scale(${depth / distance / el.dataset.size})`;
    });
    // The opening on screen, then the artwork sized to fill exactly that
    const top = Math.max(0, y - tall * 0.62 * scale),
      left = Math.max(0, w / 2 - (wide / 2) * scale),
      right = w - left,
      bottom = Math.min(
        y + tall * 0.38 * scale,
        mix(y + tall * 0.38, floor, t),
      );
    const height = Math.max(bottom - top, (right - left) / ratio),
      width = height * ratio;
    const x = clamp(
      mix(w / 2, box.restX, t),
      right - width * (1 - subject),
      left + width * subject,
    );
    sanctum.style.clipPath = `inset(${top}px ${left}px ${h - bottom}px)`;
    art.style.transform = `translate(${x - width * subject - box.left}px,${top - (height - bottom + top) / 2 - box.top}px) scale(${height / box.base})`;
    corridor.style.opacity = 1 - clamp((t - 0.7) / 0.3);
    const leave = clamp(t / 0.3);
    names.forEach((el, i) => {
      el.style.opacity = 1 - leave;
      el.style.transform = `translateX(${(i ? 1 : -1) * leave * 9}vw)`;
    });
    fading.forEach((el) => (el.style.opacity = 1 - clamp(leave * 2)));
    enter.style.visibility = leave > 0.5 ? "hidden" : "";
    view.classList.toggle("arrived", p > (still.matches ? 0.4 : 0.68));
  }
  enter.onclick = (e) => {
    e.preventDefault();
    glide(box.walk, 2600);
  };
  // This first runs once the browser has laid the page out, so it never holds up
  // the first paint. Window resize will not do: phones send that whenever the
  // address bar slides away.
  new ResizeObserver(measure).observe(view);
  addEventListener("scroll", wake, { passive: true });
}

function header() {
  const bar = $(".top"),
    toggle = $(".toggle");
  const walk = $(".darshan");
  let last = 0,
    edge = 120;
  if (walk)
    new ResizeObserver(() => {
      edge = (walk.offsetHeight - $(".view").offsetHeight) * 0.68;
      locate();
      update();
    }).observe(walk);
  function update() {
    bar.classList.toggle("solid", at > edge);
    if (Math.abs(at - last) > 6) {
      bar.classList.toggle("away", at > last && at > 200);
      last = at;
    }
  }
  function menu(open) {
    bar.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.documentElement.style.overflow = open ? "hidden" : "";
  }
  toggle.onclick = () => menu(!bar.classList.contains("open"));
  $("#menu").onclick = (e) => e.target.closest("a") && menu(false);
  addEventListener("keydown", (e) => e.key === "Escape" && menu(false));
  addEventListener("scroll", update, { passive: true });
  requestAnimationFrame(() => {
    locate();
    update();
  });
}

// Sections far from the screen are not drawn, which leaves more time for the
// ones that are. Their heights are recorded first, so nothing moves and links
// still land where they should.
function rest() {
  const parts = $$("main > :not(.darshan), footer");
  let width;
  function record() {
    if (width === document.documentElement.clientWidth) return;
    width = document.documentElement.clientWidth;
    for (const el of parts) el.style.contentVisibility = "";
    const heights = parts.map((el) => {
      const { paddingTop, paddingBottom } = getComputedStyle(el);
      return (
        el.getBoundingClientRect().height -
        parseFloat(paddingTop) -
        parseFloat(paddingBottom)
      );
    });
    parts.forEach((el, i) => {
      el.style.containIntrinsicBlockSize = `auto ${heights[i]}px`;
      el.style.contentVisibility = "auto";
    });
  }
  // Only once the typefaces are in, because they change the heights, and in a
  // spare moment
  const watch = () =>
    new ResizeObserver(record).observe(document.documentElement);
  document.fonts.ready.then(() =>
    window.requestIdleCallback
      ? requestIdleCallback(watch, { timeout: 1500 })
      : setTimeout(watch, 300),
  );
}

// "5 AM – 9 PM" becomes "Open now, until 9 PM" while the Ashram is open
function hours() {
  const el = $("[data-hours]");
  const times = [
    ...(el?.dataset.hours.matchAll(/(\d{1,2})(?::(\d\d))?\s*([ap])m/gi) ?? []),
  ];
  if (times.length !== 2) return;
  const [open, close] = times.map(
    ([, h, m, half]) =>
      ((h % 12) + (half.toLowerCase() === "p" ? 12 : 0)) * 60 + Number(m || 0),
  );
  const [h, m] = new Date()
    .toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" })
    .split(":");
  const now = h * 60 + Number(m);
  const isOpen = now >= open && now < close;
  el.classList.toggle("open", isOpen);
  // The time stays in one piece when the line wraps
  const [from, until] = times.map(([time]) => time.replace(/\s+/, "\u00a0"));
  el.textContent = isOpen
    ? "Open now, until " + until
    : "Closed now, opens at " + from;
}

// Grows one picture into another, so a photo opens from where it was tapped
function carry(from, to, change) {
  if (still.matches || !document.startViewTransition) return change();
  from.style.viewTransitionName = "photo";
  const move = document.startViewTransition(async () => {
    from.style.viewTransitionName = "";
    await change();
    to.style.viewTransitionName = "photo";
  });
  move.finished.finally(() => (to.style.viewTransitionName = ""));
}

function dialogs() {
  const thumbs = $$("[data-photo]"),
    photos = thumbs.map((b) => b.querySelector("img"));
  $$("[data-give]").forEach((b) => (b.onclick = () => $("#give").showModal()));
  $$("dialog").forEach((dialog) => {
    dialog.onclick = (e) => {
      const r = dialog.getBoundingClientRect();
      const outside =
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom;
      // Keyboard clicks report 0,0, so only trust the pointer on the backdrop
      if (e.target.closest(".close") || (e.target === dialog && outside))
        (dialog.leave ?? dialog.close).call(dialog);
    };
  });
  const viewer = $("#viewer"),
    large = viewer.querySelector("img");
  let active = 0;
  function show(i) {
    active = (i + photos.length) % photos.length;
    const { src, alt } = photos[active];
    Object.assign(large, { src, alt });
    viewer.querySelector("span").textContent =
      `${alt} · ${active + 1} / ${photos.length}`;
    if (!viewer.open) viewer.showModal();
    else if (!still.matches)
      large.animate({ opacity: [0, 1] }, { duration: 350, easing: "ease-out" });
  }
  thumbs.forEach(
    (b, i) =>
      (b.onclick = () =>
        carry(photos[i], large, () => {
          show(i);
          return large.decode().catch(() => {});
        })),
  );
  viewer.leave = () => {
    const back = photos[active];
    back.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: "instant",
    });
    carry(large, back, () => viewer.close());
  };
  viewer.oncancel = (e) => {
    e.preventDefault();
    viewer.leave();
  };
  viewer.querySelectorAll("[data-turn]").forEach((b) => {
    b.addEventListener("click", () => show(active + Number(b.dataset.turn)));
  });
  viewer.onkeydown = (e) => {
    if (e.key === "ArrowLeft") show(active - 1);
    if (e.key === "ArrowRight") show(active + 1);
  };
  $$("[data-strip]").forEach((b) => {
    b.onclick = () =>
      $(".strip").scrollBy({
        left: b.dataset.strip * innerWidth * 0.6,
        behavior: still.matches ? "instant" : "smooth",
      });
  });
}

export function start() {
  darshan();
  header();
  hours();
  dialogs();
  rest();
}
