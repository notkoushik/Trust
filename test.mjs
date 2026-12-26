import { chromium } from "playwright";
import express from "express";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import { complete, defaults, validate } from "./content.js";

const data = mkdtempSync(join(tmpdir(), "ashram-test-"));
const url = "http://127.0.0.1:5198";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
let server;
async function start() {
  server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: "5198", HOST: "127.0.0.1", ASHRAM_DATA: data },
  });
  server.stderr.pipe(process.stderr);
  for await (const line of server.stdout) {
    if (line.toString().includes("Website ready")) return;
  }
  throw Error("Server failed to start");
}
async function stop() {
  if (server?.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
const errors = [];
async function page(width = 1340, reducedMotion = "reduce") {
  const p = await browser.newPage({
    viewport: { width, height: 890 },
    reducedMotion,
  });
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    // The admin asks whether it is signed in and gets a 401 when it is not
    if (m.type() === "error" && !m.text().includes("401"))
      errors.push(m.text());
  });
  p.setDefaultTimeout(8000);
  return p;
}

// Content saved by an earlier version keeps its text and gains the new fields
function content() {
  validate(defaults);
  const old = structuredClone(defaults);
  delete old.trust;
  delete old.founder.quote;
  old.founder.name = "Saved name";
  const merged = complete({ version: 4, content: old });
  validate(merged);
  assert.equal(merged.founder.name, "Saved name");
  assert.equal(merged.founder.quote, defaults.founder.quote);
  assert.equal(complete({ version: 1, content: old }), defaults);
}

async function admin() {
  const p = await page();
  const headers = {
    Origin: url,
    "X-Ashram": "admin",
    "Content-Type": "application/json",
  };
  assert.equal(
    (await fetch(url + "/api/site", { method: "PUT", headers, body: "{}" }))
      .status,
    401,
  );
  await p.goto(url + "/admin");
  const signIn = async (password) => {
    await p.fill("[name=password]", password);
    await p.click(".login button");
    await p.waitForSelector("#editor");
  };
  const password = readFileSync(join(data, "initial-password.txt"), "utf8");
  await signIn(password);
  const tab = (key) => p.click('[data-tab="' + key + '"]');
  await tab("founder");
  await p.fill("[name=name]", "Test founder");
  await p.setInputFiles("[type=file]", "public/gallery-1.jpg");
  await p.waitForSelector('.media img[src^="/uploads/"]');
  await tab("visit");
  await p.click(".library-button");
  await p.click('#library div button:has(img[src="/devotion.webp"])');
  await p.waitForSelector('.media img[src="/devotion.webp"]');
  await tab("trust");
  await p.click("[data-add=registrations]");
  await p.fill('[name="registrations.5.title"]', "Test number");
  await p.fill('[name="registrations.5.description"]', "Test registration");
  await tab("reviews");
  await p.click("[data-add=reviews]");
  await p.fill('[name="reviews.3.name"]', "Test visitor");
  await p.fill('[name="reviews.3.location"]', "Test city");
  await p.fill('[name="reviews.3.quote"]', "<b>Test review</b>");
  await tab("programmes");
  await p.click("[data-add=events]");
  for (const [key, value] of Object.entries({
    title: "Test festival",
    date: "2099-01-01",
    time: "7 am",
    description: "Test event",
    location: "Test location",
  }))
    await p.fill('[name="events.0.' + key + '"]', value);
  await tab("homepage");
  await p.click('[data-index="1"] [data-action=up]');
  await p.click("#publish");
  await p.waitForSelector('#status:text-is("Published")');
  await tab("account");
  const nextPass = randomBytes(24).toString("hex");
  await p.fill("[name=current]", password);
  await p.fill("[name=password]", nextPass);
  await p.fill("[name=repeat]", nextPass);
  await p.click("form button");
  await p.waitForSelector('#notice:has-text("Password updated")');
  await p.click("#logout");
  await p.waitForSelector(".login");
  await stop();
  await start();
  await signIn(nextPass);
  await p.setViewportSize({ width: 375, height: 800 });
  await p.waitForSelector("[data-tab=homepage]");
  assert.equal(await overflow(p), 0);
  await p.close();
  console.log("Admin edits, authentication and restart passed");
}
const overflow = (p) =>
  p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// Pages must arrive finished from the server, before any script runs
async function finished() {
  const html = await (await fetch(url)).text();
  assert.match(html, /<h1>.*Light/s);
  assert.match(html, /property="og:image"/);
  assert.match(html, /Test number/);
  assert.match(html, /&lt;b&gt;Test review/);
  assert.match(html, /@view-transition/);
  assert.equal((await fetch(url + "/missing")).status, 404);
  // Every size of every picture exists, uploads included
  assert.match(html, /\/uploads\/[a-f0-9]+-480\.webp 480w/);
  const copies = [...html.matchAll(/srcset="([^"]+)"/g)]
    .flatMap(([, set]) => set.split(", "))
    .map((copy) => copy.split(" ")[0]);
  assert(copies.length > 30);
  for (const res of await Promise.all(copies.map((path) => fetch(url + path))))
    assert.equal(res.status, 200, res.url);
  // The sanctum doors open on arrival, not on every return to the home page
  assert.match(html, /class="leaf"/);
  const again = await fetch(url, { headers: { "Sec-Fetch-Site": "same-origin" } });
  assert.doesNotMatch(await again.text(), /class="leaf"/);
}

async function pages(width) {
  const v = await page(width);
  for (const path of ["/", "/programmes", "/visit", "/gallery", "/admin"]) {
    await v.goto(url + path, { waitUntil: "networkidle" });
    assert.equal(await overflow(v), 0, path + " overflows at " + width);
    if (path === "/") {
      await v.waitForSelector('figure img[src^="/uploads/"]');
      assert.match(await v.textContent("figcaption"), /Test founder/);
      assert.match(await v.textContent(".scene h2"), /Lalitha/);
      assert.match(await v.textContent(".voices"), /<b>Test review<\/b>/);
      assert.match(await v.textContent("[data-hours]"), /^(Open|Closed) now/);
      await v.click(".enter");
      await v.waitForSelector(".arrived .welcome");
      // Arrows on wide screens, a swipe on narrow ones
      if (width > 800) await v.click('[data-strip="1"]');
      else await v.evaluate(() => document.querySelector(".strip").scrollBy(300, 0));
      await v.waitForFunction(
        () => document.querySelector(".strip").scrollLeft > 0,
      );
      await v.click(".strip .thumb:nth-child(3)");
      assert.match(await v.textContent("#viewer span"), /3 \/ 10/);
      await v.keyboard.press("Escape");
      await v.evaluate(() => scrollTo(0, 0));
      await v.click("header [data-give]");
      await v.click("#give .close");
      assert.equal(await v.isVisible("#give"), false);
      if (width <= 1100) {
        await v.click(".toggle");
        assert(await v.isVisible("#menu"));
        await v.keyboard.press("Escape");
        await v.waitForSelector("#menu", { state: "hidden" });
      }
    }
    if (path === "/programmes") await v.waitForSelector("text=Test festival");
    if (path === "/gallery") {
      await v.click(".wall .thumb");
      await v.keyboard.press("ArrowLeft");
      assert.match(await v.textContent("#viewer span"), /10 \/ 10/);
    }
  }
  console.log("Passed", width);
  await v.close();
}

// Through the whole walk the artwork must fill the doorway it is seen through
async function walk(width) {
  const v = await page(width, "no-preference");
  await v.goto(url, { waitUntil: "networkidle" });
  for (let i = 0; i <= 10; i++) {
    const gap = await v.evaluate(async (part) => {
      const section = document.querySelector(".darshan");
      scrollTo({
        top: (section.offsetHeight - innerHeight) * part,
        behavior: "instant",
      });
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      const sanctum = document.querySelector(".sanctum");
      const [top, right = top, bottom = top, left = right] = sanctum.style.clipPath
        .match(/[\d.]+(?=px)/g)
        .map(Number);
      const art = sanctum.querySelector("img").getBoundingClientRect();
      return Math.max(
        art.top - top,
        art.left - left,
        sanctum.clientWidth - right - art.right,
        sanctum.clientHeight - bottom - art.bottom,
      );
    }, i / 10);
    assert(gap <= 1, `Gap of ${gap}px in the doorway at ${width}, step ${i}`);
  }
  console.log("Walk passed", width);
  await v.close();
}

// Everything tied to scrolling must be complete by the time it has been read
async function motion(width, height, base = url) {
  const v = await page(width, "no-preference");
  await v.setViewportSize({ width, height });
  const bottom = () =>
    v.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
  await v.goto(base);
  // Scrolling at once must not strand the doors in front of the artwork
  await v.evaluate(() => scrollTo({ top: 400, behavior: "instant" }));
  await v.waitForFunction(
    () =>
      [...document.querySelectorAll(".leaf")].every(
        (el) => getComputedStyle(el).visibility === "hidden",
      ),
    null,
    { timeout: 900 },
  );
  await bottom();
  await v.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const { iterations, progress } = a.effect.getComputedTiming();
      return iterations !== 1 || a.playState === "finished" || progress === 1;
    }),
  );
  for (const path of ["/visit", "/programmes", "/gallery"]) {
    await v.goto(base + path);
    await bottom();
    await v.waitForFunction(
      () =>
        parseFloat(
          getComputedStyle(document.querySelector(".muggulu .line"))
            .strokeDashoffset,
        ) === 0,
    );
  }
  // A photo opens from the wall, and closes back onto the one last viewed
  await v.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await v.click(".wall .thumb");
  await v.waitForSelector("#viewer[open]");
  await v.waitForTimeout(700);
  await v.keyboard.press("ArrowRight");
  await v.keyboard.press("Escape");
  await v.waitForSelector("#viewer", { state: "hidden" });
  await v.waitForFunction(() =>
    [...document.images].every((i) => !i.style.viewTransitionName),
  );
  // The header steps aside while reading down and returns on the way up
  await v.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await v.waitForSelector(".top:not(.away)");
  await v.click("header [data-give]");
  await v.waitForTimeout(700);
  await v.click("#give .close");
  await v.waitForSelector("#give", { state: "hidden" });
  console.log("Motion passed", width, base === url ? "" : "as plain files");
  await v.close();
}

// Without scripts the doors still open and the page is still readable
async function plain() {
  const v = await browser.newPage({ javaScriptEnabled: false });
  await v.goto(url);
  await v.waitForTimeout(2600);
  assert(await v.isVisible("h1"));
  assert.equal(await v.isVisible(".leaf"), false);
  await v.close();
}

// Real phone emulation: touch, a dense screen and the shortest visible height
async function phone(width, height, base = url) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const v = await context.newPage();
  v.on("pageerror", (e) => errors.push(e));
  await v.goto(base);
  const box = (selector) =>
    v.evaluate((s) => {
      const { top, bottom } = document.querySelector(s).getBoundingClientRect();
      return { top, bottom };
    }, selector);
  // Name, mantra and link each have their own space
  assert((await box("h1")).bottom <= (await box(".mantra")).top + 4);
  assert((await box(".mantra")).bottom <= (await box(".enter")).top + 4);
  // At the end of the walk the words sit below the artwork and fit the screen
  await v.evaluate(() =>
    scrollTo({
      top: document.querySelector(".darshan").offsetHeight - innerHeight,
      behavior: "instant",
    }),
  );
  await v.waitForSelector(".welcome", { state: "visible" });
  await v.waitForTimeout(1200);
  assert((await box(".welcome")).top >= height * 0.52 - 1);
  assert((await box(".welcome .buttons")).bottom <= height);
  // Sections drawn on demand must not shift where a link lands
  for (const id of ["seva", "contact", "about"]) {
    await v.evaluate((id) => (location.hash = id), id);
    await v.waitForFunction(
      (id) => {
        const { top } = document.getElementById(id).getBoundingClientRect();
        const end = document.documentElement.scrollHeight - innerHeight;
        return Math.abs(top - 72) < 3 || Math.abs(scrollY - end) < 3;
      },
      id,
      { timeout: 6000 },
    );
    await v.waitForTimeout(250);
  }
  // Links can be hit a fingertip above and below the words
  await v.goto(base + "/visit");
  const small = await v.evaluate(() =>
    [...document.querySelectorAll("a, button, summary")]
      .filter((el) => el.offsetParent && !el.closest("dialog, .skip, nav"))
      .filter((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        return [-19, 19].some(
          (y) =>
            !el.contains(
              document.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2 + y,
              ),
            ),
        );
      })
      .map((el) => el.innerText),
  );
  assert.deepEqual(small, []);
  assert.equal(await overflow(v), 0);
  await context.close();
  console.log("Phone passed", width, height);
}

// The same pages as plain files, served the way vercel.json asks
async function files() {
  execFileSync(process.execPath, ["static.js"]);
  const { headers } = JSON.parse(readFileSync("vercel.json", "utf8"));
  const app = express();
  app.use((req, res, next) => {
    for (const rule of headers)
      if (new RegExp(`^${rule.source}$`).test(req.path))
        for (const { key, value } of rule.headers) res.set(key, value);
    next();
  });
  app.use(express.static("static", { extensions: ["html"] }));
  const host = app.listen(5199, "127.0.0.1");
  await once(host, "listening");
  const base = "http://127.0.0.1:5199";
  try {
    assert.equal((await fetch(base + "/admin")).status, 404);
    const v = await page(1340, "no-preference");
    const doors = () =>
      v.evaluate(() => {
        const leaf = document.querySelector(".leaf");
        return leaf ? getComputedStyle(leaf).display : "none";
      });
    for (const path of ["/visit", "/programmes", "/gallery", "/"]) {
      const res = await v.goto(base + path);
      assert.equal(res.status(), 200);
      assert.match(await res.text(), /<h1>/);
      await v.waitForSelector("h1");
    }
    assert.equal(await doors(), "block");
    await v.click('header a[href="/visit"]');
    await v.waitForURL("**/visit");
    await v.click(".brand");
    await v.waitForURL(base + "/");
    assert.equal(await doors(), "none");
    await v.close();
    await Promise.all([
      motion(1440, 900, base),
      motion(390, 844, base),
      phone(360, 640, base),
      phone(375, 553, base),
      phone(430, 830, base),
    ]);
  } finally {
    host.close();
  }
}

try {
  content();
  await start();
  await admin();
  await finished();
  await Promise.all([1440, 390, 320, 768, 960].map(pages));
  await Promise.all([1920, 1024, 390].map(walk));
  await Promise.all([
    motion(1440, 900),
    motion(1920, 1080),
    motion(390, 844),
    motion(820, 1180),
    plain(),
  ]);
  await files();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await stop();
  rmSync(data, { recursive: true, force: true });
}
