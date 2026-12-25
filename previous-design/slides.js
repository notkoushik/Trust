import { $, $$ } from "./utils";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
function slider(el, slides) {
  const hero = el.matches(".hero");
  const track = el.querySelector(".track");
  const items = Array.from((track || el.querySelector(".stage")).children);
  const controls = el.querySelector(".controls");
  if (!controls) return;
  const dots = Array.from(controls.querySelectorAll("[data-go]"));
  const toggle = controls.querySelector(".autoplay");
  let current = 0,
    visible = false,
    timer,
    paused = reduce.matches;
  const perPage = () =>
    track
      ? Math.min(
          items.length,
          Number(getComputedStyle(track).getPropertyValue("--count")),
        )
      : 1;
  function schedule() {
    clearTimeout(timer);
    if (!visible || paused || document.hidden || controls.hidden) return;
    timer = setTimeout(
      () => {
        if (!$("dialog[open]") && !el.querySelector(":focus-visible"))
          move(current + 1);
        else schedule();
      },
      hero ? 8500 : 6500,
    );
  }
  function move(i) {
    const count = items.length - perPage() + 1;
    const index = (i + count) % count;
    if (track)
      track.style.transform =
        "translateX(-" +
        index * (items[0].getBoundingClientRect().width + 16) +
        "px)";
    items.forEach((item, j) => {
      item.inert = j < index || j >= index + perPage();
      if (!track) item.classList.toggle("current", index === j);
    });
    controls.hidden = count === 1;
    dots.forEach((dot, j) => {
      dot.hidden = j >= count;
      dot.setAttribute("aria-current", String(j === index));
    });
    if (hero && index !== current) {
      for (const [selector, key] of [
        [".intro h1", "title"],
        [".intro p", "description"],
      ]) {
        const text = $(selector);
        text.textContent = slides[index][key];
        if (!reduce.matches)
          text.animate(
            [
              { opacity: 0, transform: "translateY(12px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 750, easing: "ease-out" },
          );
      }
    }
    current = index;
    schedule();
  }
  function setPaused(value) {
    paused = value;
    toggle.setAttribute("aria-label", paused ? "Play slides" : "Pause slides");
    toggle.classList.toggle("paused", paused);
    schedule();
  }
  controls.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button === toggle) {
      setPaused(!paused);
      if (!paused) button.blur();
    } else
      move(
        button.hasAttribute("data-step")
          ? current + Number(button.dataset.step)
          : Number(button.dataset.go),
      );
  };
  let start;
  el.addEventListener(
    "touchstart",
    (e) => {
      start = e.touches[0];
    },
    { passive: true },
  );
  el.addEventListener(
    "touchend",
    (e) => {
      const end = e.changedTouches[0];
      if (!start) return;
      const dx = start.clientX - end.clientX;
      if (
        Math.abs(dx) > 50 &&
        Math.abs(dx) > Math.abs(start.clientY - end.clientY)
      )
        move(current + Math.sign(dx));
    },
    { passive: true },
  );
  el.onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      move(current + (e.key === "ArrowRight" ? 1 : -1));
  };
  el.addEventListener("focusout", schedule);
  document.addEventListener("visibilitychange", schedule);
  reduce.addEventListener("change", () => setPaused(reduce.matches));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(el);
  if (track)
    new ResizeObserver(() =>
      move(Math.min(current, items.length - perPage())),
    ).observe(track);
  setPaused(paused);
  move(0);
}
export function startMotion(data) {
  if (!reduce.matches) {
    let welcome = false;
    try {
      if ($(".hero") && !location.hash && !sessionStorage.getItem("welcomed")) {
        sessionStorage.setItem("welcomed", "1");
        welcome = true;
      }
    } catch {}
    if (welcome) {
      const intro = document.createElement("div");
      intro.className = "welcome";
      intro.setAttribute("aria-hidden", "true");
      intro.innerHTML = '<div><img alt=""></div><span lang="sa"></span>';
      intro.querySelector("img").src = data.identity.logo;
      intro.querySelector("span").textContent = data.identity.mantra;
      document.body.append(intro);
      const dismiss = () => intro.remove();
      intro.onclick = dismiss;
      document.addEventListener("keydown", dismiss, { once: true });
      setTimeout(dismiss, 2000);
      $(".intro").classList.add("enter");
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("revealed");
            observer.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -4% 0px" },
    );
    $$("main .block, .quick a,.banner div").forEach((el) =>
      observer.observe(el),
    );
  }
  $$("[data-carousel]").forEach((el) => slider(el, data.homepage.slides));
}
