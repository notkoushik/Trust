import { $, $$ } from "./utils.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
// Visitors who ask for less motion get two still views instead of the walk
const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (t) => t * t * (3 - 2 * t);
// Keep native touch and trackpad scrolling. Only the camera needs damping
// between the discrete steps of a mouse wheel.
const touch = matchMedia("(pointer: coarse)");
const phase = (p, start, end) => smooth(clamp((p - start) / (end - start)));

let at = 0;
const locate = () => (at = scrollY);
addEventListener("scroll", locate, { passive: true });

function darshan() {
  const section = $(".darshan");
  if (!section) return;
  const view = $(".view"),
    sanctum = $(".sanctum"),
    art = $(".sanctum img"),
    doors = $$(".door"),
    names = $$(".darshan h1 span"),
    enter = $(".enter"),
    fading = [$(".mantra"), enter],
    welcome = $$(".welcome > *");
  let subject, box, shown, last, frame, glide;
  let velocity = 0;

  // Read the untransformed CSS geometry only on resize. Use fractional pixels
  // so the opening can reach both edges even at non-integer zoom levels.
  function measure() {
    subject = Number(getComputedStyle(section).getPropertyValue("--focus"));
    const w = view.clientWidth,
      h = view.clientHeight,
      opening = getComputedStyle(sanctum),
      image = getComputedStyle(art),
      portrait = matchMedia("(max-aspect-ratio: 1)").matches;
    box = {
      w,
      walk: section.offsetHeight - h,
      portrait,
      floor: portrait ? h * 0.52 : h,
      top: parseFloat(opening.top),
      left: parseFloat(opening.left),
      wide: parseFloat(opening.width),
      tall: parseFloat(opening.height),
      imageLeft: parseFloat(image.left),
      ratio: parseFloat(image.width) / parseFloat(image.height),
    };
    locate();
    reset();
  }

  // Open vertically first, then pan towards the final composition as the
  // sides part. All layers, including the copy, reverse on the same timeline.
  function draw(p) {
    const { w, wide, tall, floor, portrait, ratio } = box;
    const spread = phase(p, 0, 0.84);
    const lift = phase(p, 0, 0.72);
    const width = mix(wide, w, spread);
    const height = mix(tall, floor, lift);
    const sx = width / wide,
      sy = height / tall;
    const dx = -box.left * spread,
      dy = -box.top * lift;
    sanctum.style.transform = `translate(${dx}px,${dy}px) scale(${sx},${sy})`;

    // Undo the opening's unequal scales on the image. Its aspect ratio stays
    // constant and the deity stays centred on portrait screens.
    const imageHeight = Math.max(height, width / ratio);
    const imageWidth = imageHeight * ratio;
    const focus = width / 2 + (portrait ? 0 : w * 0.24 * spread ** 2);
    const left = clamp(focus - subject * imageWidth, width - imageWidth, 0);
    const x = left / sx - box.imageLeft;
    const y = (height - imageHeight) / (2 * sy);
    const zoom = imageHeight / tall;
    art.style.transform = `translate(${x}px,${y}px) scale(${zoom / sx},${zoom / sy})`;

    // On desktop the painting covers the frames. On a phone the frames
    // tuck behind it in sequence to clear the space below for the text.
    const shift = dy + 0.62 * (height - tall);
    doors.forEach((el, i) => {
      // Once covered, restore the small layers. Otherwise scrolling back up
      // can force the browser to redraw several screen-sized shadows at once.
      if (!portrait && spread === 1) {
        el.style.transform = "";
        return;
      }
      const size = Number(el.dataset.size);
      let depth = 1 + (size - 1) * spread * 1.4;
      if (portrait) {
        const start = 0.15 + i * 0.065;
        depth = mix(1, 0.96 / size, phase(p, start, start + 0.35));
      }
      el.style.transform = `translateY(${shift}px) scale(${sx * depth},${sy * depth})`;
    });

    const leave = phase(p, 0, 0.2);
    names.forEach((el, i) => {
      el.style.opacity = 1 - leave;
      el.style.transform = portrait
        ? `translateY(${leave * 20}px)`
        : `translateX(${(i ? 1 : -1) * leave * 4}vw)`;
    });
    const fade = phase(p, 0, 0.13);
    fading.forEach((el) => (el.style.opacity = 1 - fade));
    enter.style.visibility = fade === 1 ? "hidden" : "";
    view.classList.toggle("arrived", p > 0.58);
    welcome.forEach((el, i) => {
      const reveal = phase(p, 0.58 + i * 0.045, 0.82 + i * 0.045);
      el.style.opacity = reveal;
      el.style.transform = `translateY(${(1 - reveal) * 24}px)`;
      if (el.classList.contains("buttons") && el.inert !== (reveal < 0.2))
        el.inert = reveal < 0.2;
    });
  }

  const target = () =>
    still.matches ? Number(at > box.walk * 0.4) : clamp(at / box.walk);
  function reset() {
    glide?.abort();
    cancelAnimationFrame(frame);
    frame = undefined;
    velocity = 0;
    shown = target();
    draw(shown);
  }

  // A critically damped spring calculated in seconds, independent of refresh
  // rate. Sleep as soon as the camera settles and skip it on direct input.
  function follow(now) {
    frame = undefined;
    const goal = target();
    const dt = clamp((now - last) / 1000, 0, 0.064);
    last = now;
    const rate = 32;
    const offset = shown - goal;
    const change = (velocity + rate * offset) * dt;
    const decay = Math.exp(-rate * dt);
    velocity = (velocity - rate * change) * decay;
    shown = goal + (offset + change) * decay;
    if (Math.abs(goal - shown) < 0.0001 && Math.abs(velocity) < 0.005) {
      shown = goal;
      velocity = 0;
    } else frame = requestAnimationFrame(follow);
    draw(shown);
  }
  function wake() {
    if (!box || glide || (frame === undefined && shown === target())) return;
    if (touch.matches || still.matches || at > box.walk) return reset();
    if (frame !== undefined) return;
    last = performance.now();
    frame = requestAnimationFrame(follow);
  }

  // The link plays the same timeline once. Any manual input takes over
  // immediately, without a second easing pass or a competing scroll loop.
  enter.onclick = (e) => {
    e.preventDefault();
    if (!box) measure();
    if (still.matches) return scrollTo({ top: box.walk, behavior: "instant" });
    reset();
    const stop = new AbortController();
    glide = stop;
    stop.signal.onabort = () => (glide = undefined);
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
      addEventListener(type, () => stop.abort(), {
        passive: true,
        signal: stop.signal,
      });
    const from = shown,
      began = performance.now();
    requestAnimationFrame(function step(now) {
      if (stop.signal.aborted) return;
      const t = clamp((now - began) / 1950);
      shown = mix(from, 1, t);
      scrollTo({ top: box.walk * shown, behavior: "instant" });
      draw(shown);
      if (t < 1) requestAnimationFrame(step);
      else stop.abort();
    });
  };

  // Let the entrance finish promptly if the visitor starts scrolling early.
  if (section.classList.contains("arriving")) {
    const arrival = section
      .getAnimations({ subtree: true })
      .filter((a) => a.effect.getTiming().iterations === 1);
    const hurry = () => {
      // A jump past the title should never leave closed doors over the art.
      if (box && at >= box.walk * 0.2) {
        arrival.forEach((a) => a.finish());
      } else {
        arrival.forEach((a) => a.updatePlaybackRate(6));
      }
    };
    if (scrollY) hurry();
    else addEventListener("scroll", hurry, { once: true, passive: true });
    Promise.allSettled(arrival.map((a) => a.finished)).then(() => {
      removeEventListener("scroll", hurry);
      section.classList.remove("arriving");
      $$(".leaf").forEach((leaf) => leaf.remove());
    });
  }
  new ResizeObserver(measure).observe(view);
  still.addEventListener("change", () => box && reset());
  addEventListener("scroll", wake, { passive: true });
  return measure;
}

function header() {
  const bar = $(".top"),
    toggle = $(".toggle");
  const walk = $(".darshan");
  let pivot = 0,
    away = false,
    edge = 120;
  if (walk)
    new ResizeObserver(() => {
      edge = (walk.offsetHeight - $(".view").offsetHeight) * 0.48;
      locate();
      update();
    }).observe(walk);
  function update() {
    bar.classList.toggle("solid", at > edge);
    // Ignore tiny direction changes while the finger or wheel settles.
    pivot = away ? Math.max(pivot, at) : Math.min(pivot, at);
    const hide = away
      ? at > 100 && at > pivot - 28
      : at > 200 && at > pivot + 44;
    if (hide !== away) {
      away = hide;
      pivot = at;
      bar.classList.toggle("away", away);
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
  // The photos that are looked through together
  let photos = [];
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
    const several = photos.length > 1;
    viewer.querySelector("span").textContent =
      alt + (several ? ` · ${active + 1} / ${photos.length}` : "");
    viewer.setAttribute("aria-label", alt);
    viewer
      .querySelectorAll("[data-turn]")
      .forEach((b) => (b.hidden = !several));
    if (!viewer.open) viewer.showModal();
    else if (!still.matches)
      large.animate({ opacity: [0, 1] }, { duration: 350, easing: "ease-out" });
  }
  $$("[data-photo]").forEach((b) => {
    b.onclick = () => {
      photos = [...b.parentElement.querySelectorAll("[data-photo] img")];
      const photo = b.querySelector("img");
      carry(photo, large, () => {
        show(photos.indexOf(photo));
        return large.decode().catch(() => {});
      });
    };
  });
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

// Returns what the admin calls after it changes something on the page
export function start() {
  const measure = darshan();
  header();
  hours();
  dialogs();
  rest();
  return () => {
    measure?.();
    hours();
  };
}
