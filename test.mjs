import { chromium } from "playwright";
import sharp from "sharp";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import jsqr from "jsqr";
import { compare, differ, places, trace } from "./changes.js";
import { complete, defaults, validate } from "./content.js";
import { general, network, tidyLink } from "./social.js";

const url = "http://127.0.0.1:5198";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const email = "trust@example.com",
  firstPassword = randomBytes(12).toString("hex");
// Runs the site with its own empty data. `env` can make it behave as on Vercel.
function host(port, env = {}, args = []) {
  const data = mkdtempSync(join(tmpdir(), "ashram-test-"));
  let server;
  return {
    url: "http://127.0.0.1:" + port,
    async start() {
      server = spawn(process.execPath, [...args, "server.js"], {
        env: {
          ...process.env,
          PORT: port,
          HOST: "127.0.0.1",
          ASHRAM_DATA: data,
          // Never the real one, even when .env names it
          DATABASE_URL: "",
          ADMIN_EMAIL: email,
          ADMIN_PASSWORD: firstPassword,
          ...env,
        },
      });
      server.stderr.pipe(process.stderr);
      for await (const line of server.stdout)
        if (line.toString().includes("Website ready")) return;
      throw Error("Server failed to start");
    },
    async stop() {
      if (server?.exitCode === null) {
        server.kill();
        await once(server, "exit");
      }
    },
    clean: () => rmSync(data, { recursive: true, force: true }),
  };
}
const disk = host(5198);
// As on Vercel, with a Postgres that lives only as long as the test
const cloud = host(
  5199,
  { VERCEL: "1", DATABASE_URL: "postgresql://test@127.0.0.1/test" },
  ["--import", "./test-store.mjs"],
);
// A database that does not answer
const lost = host(5195, {
  VERCEL: "1",
  DATABASE_URL: "postgresql://test@127.0.0.1:1/test",
});
const quiet = host(5196);
const wall = host(5194);
// On Vercel before a database and a password have been added
const bare = host(5197, { VERCEL: "1", ADMIN_EMAIL: "", ADMIN_PASSWORD: "x" });
const errors = [];
async function page(width = 1340, reducedMotion = "reduce") {
  const p = await browser.newPage({
    viewport: { width, height: 890 },
    reducedMotion,
  });
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    // The admin test publishes over someone else on purpose
    if (m.type() === "error" && !m.text().includes("409"))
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
  // Posters may be left out, but have to be pictures
  const [activity] = merged.programmes.activities;
  Object.assign(activity, { poster: "/gallery-1.jpg", description: "" });
  validate(merged);
  activity.poster2 = "https://example.org/poster.jpg";
  assert.throws(() => validate(merged), /poster2/);
}

// A pasted link is completed, cleaned and recognised
function accounts() {
  for (const [pasted, link, name] of [
    ["https://youtube.com/@ashram?si=dJq", "https://youtube.com/@ashram", "YouTube"],
    [" www.instagram.com/ashram?igsh=x&hl=en ", "https://www.instagram.com/ashram?hl=en", "Instagram"],
    ["http://in.linkedin.com/company/ashram", "https://in.linkedin.com/company/ashram", "LinkedIn"],
    ["x.com/ashram", "https://x.com/ashram", "X"],
    ["notx.com/ashram", "https://notx.com/ashram", "notx.com"],
  ]) {
    assert.equal(tidyLink(pasted), link);
    assert.equal(network(link).name, name);
    assert.equal(general(link), false);
  }
  assert(general("https://www.instagram.com/"));
  const one = structuredClone(defaults);
  for (const url of ["javascript:alert(1)", "https://a", "", 'https://a.com/"x']) {
    one.social.accounts = [{ url }];
    assert.throws(() => validate(one), /social/);
  }
  one.social.accounts = [];
  validate(one);
}

// The list of changes says exactly what is different, and each can be undone
function differences() {
  const live = structuredClone(defaults),
    draft = structuredClone(live);
  const origin = trace(live, draft);
  const list = () => compare(live, draft, origin);
  assert.deepEqual(list(), []);
  const { photos } = draft.gallery,
    { reviews } = draft.reviews;
  draft.contact.phone = "+91 90000 00000";
  Object.assign(photos[4], { image: "/gallery-1.jpg", focus: "10 10" });
  photos.push({ image: "/gallery-2.jpg", alt: "" });
  const [gone] = photos.splice(1, 1);
  reviews.reverse();
  assert.deepEqual(
    list().map(({ kind, path }) => kind + " " + path),
    [
      "edited gallery.photos.3.image",
      "added gallery.photos.9",
      "removed gallery.photos",
      "moved reviews.reviews",
      "edited contact.phone",
    ],
  );
  // The pairs survive being stored, and are found again without them
  for (const from of [places(live, draft, origin), undefined]) {
    const copy = structuredClone(draft);
    assert.equal(compare(live, copy, trace(live, copy, from)).length, 5);
  }
  while (list().length) list()[0].undo();
  assert.deepEqual(draft, live);
  assert.equal(photos[1].image, gone.image);
  const [before, after] = differ("Open all day", "Open every day");
  assert.deepEqual(before, [["Open ", false], ["all ", true], ["day", false]]);
  assert.deepEqual(after, [["Open ", false], ["every ", true], ["day", false]]);
}

// Every field shows where it is on the website, and everything on the website
// leads to its field
async function guided(width) {
  const p = await page(width);
  const open = async (area) => {
    if (width < 1240) await p.click(".burger");
    await p.click(`#side [data-area=${area}]`);
  };
  p.on("dialog", (d) => d.accept());
  await p.goto(quiet.url + "/admin");
  await p.fill("[name=email]", email);
  await p.fill("[name=password]", firstPassword);
  await p.click(".gate .pill");
  await p.waitForSelector("#view iframe.ready");
  const site = p.frameLocator("#view iframe.ready");
  const ring = site.locator(".edit-ring:not(.hover)");
  const areas = await p.$$eval("#side [data-area]", (all) =>
    all.map((b) => b.dataset.area),
  );
  let checked = 0;
  for (const area of areas) {
    if (/overview|sections|library|history|people/.test(area)) continue;
    await open(area);
    const lists = await p.$$eval("[data-list]", (all) => [
      ...new Set(all.map((row) => row.dataset.list)),
    ]);
    const look = async (name) => {
      const field = p.locator(`[name="${name}"]`);
      await field.focus();
      if (/pageTitle|^identity.description/.test(name))
        return p.waitForSelector("#note:has-text('Google')");
      if (!(await field.inputValue())) return;
      await p
        .waitForFunction(
          ([name, value]) => {
            const view = document.querySelector("#view iframe.ready");
            const doc = view.contentDocument;
            const box = doc.querySelector(".edit-ring:not(.hover)");
            if (!box || box.hidden) return false;
            const el = doc.querySelector(`[data-edit~="${name}"]`);
            const words = (text) => text.replace(/\s+/g, "");
            // Where the ring is on the screen, and the part of it in sight
            const frame = view.getBoundingClientRect(),
              stage = view.parentElement.getBoundingClientRect(),
              scale = frame.width / view.clientWidth,
              r = box.getBoundingClientRect();
            const top = Math.max(stage.top, frame.top + r.top * scale),
              bottom = Math.min(stage.bottom, frame.top + r.bottom * scale);
            const inside =
              r.width > 8 &&
              bottom - top > Math.min(r.height * scale, stage.height) * 0.75;
            return (
              inside &&
              (/\.(alt|date|mapUrl|hours|url)$/.test(name) ||
                words(el?.textContent ?? "").includes(words(value)))
            );
          },
          [name, await field.inputValue()],
        )
        .catch(() => assert.fail(name + " is not shown on the website"));
      checked++;
    };
    const names = () =>
      p.$$eval("#editor [name]", (all) =>
        all
          .filter((el) => el.type !== "checkbox")
          .map((el) => el.name),
      );
    if (await p.isVisible(".more > summary")) await p.click(".more > summary");
    for (const name of await names()) await look(name);
    for (const list of lists) {
      // The last entry is the one furthest from view
      await p.click(`[data-list="${list}"] >> nth=-1 >> .unfold`);
      for (const name of await names())
        if (name.startsWith(list + ".")) await look(name);
    }
  }
  assert(checked > 80, checked + " fields checked");

  // The other way: whatever is pressed on the website opens its field
  await open("overview");
  await p.selectOption("#route", "");
  // On a phone the website is made larger to look around in it
  const enlarge = async () => {
    if (width < 900) await p.click("#taller");
  };
  for (const [place, field] of [
    ["h1 span >> nth=0", "homepage.slides.0.title"],
    [".about blockquote span >> nth=2", "founder.quote"],
    [".voices li >> nth=1 >> b", "reviews.reviews.1.name"],
    [".seva .photos img >> nth=1", "seva.photos.1.image"],
    ["footer a[href^=tel]", "contact.phone"],
    [".follow li >> nth=1 >> a", "social.accounts.1.url"],
  ]) {
    await enlarge();
    await site.locator(place).click();
    await p.waitForSelector(`[data-path="${field}"].here`);
    assert(await ring.isVisible());
  }
  await enlarge();
  // A link says where it leads instead of going there
  await site.locator(".gallery .link").click();
  await p.click("#note button:has-text('Open it')");
  await p.waitForFunction(
    () => document.querySelector("#route").value === "gallery",
  );
  // Typing shows at once, beside what visitors see now
  await open("reviews");
  await p.click('[data-list="reviews.reviews"][data-index="1"] .unfold');
  const words = '[name="reviews.reviews.1.quote"]';
  const old = await p.inputValue(words);
  await p.fill(words, "Newly typed words");
  const shown = site.locator(".voices li").nth(1);
  await shown.locator("text=Newly typed words").waitFor();
  assert((await p.textContent(".was:visible")).includes(old));
  await p.click("#compare");
  await shown.locator(`text=${old}`).waitFor();
  await p.click("#note button");
  await shown.locator("text=Newly typed words").waitFor();
  await p.click(".was:visible button");
  assert.equal(await p.inputValue(words), old);
  // A poster shows on the home page as soon as it is added, and leads back
  await open("programmes");
  await p.click("[data-add=events]");
  await p.fill('[name="programmes.events.0.title"]', "Poster day");
  await p.fill('[name="programmes.events.0.date"]', "2099-05-01");
  await p.setInputFiles("[data-add-posters]", "public/gallery-1.jpg");
  await p.waitForSelector('[data-clear="programmes.events.0.poster"]');
  await p.selectOption("#route", "");
  await enlarge();
  await site.locator("#events .poster").click();
  await p.waitForSelector('[data-path="programmes.events.0.poster"].here');
  await p.click("[data-act=remove]");
  await p.waitForSelector('[data-list="programmes.events"]', {
    state: "detached",
  });
  await open("reviews");
  // A link pasted from an app is all it takes to add an account
  await open("social");
  await p.click("[data-add=accounts]");
  await p.fill('[name="social.accounts.3.url"]', "facebook.com/ashram?fbclid=9");
  await p.press('[name="social.accounts.3.url"]', "Tab");
  await site.locator('.follow a[href="https://facebook.com/ashram"]:has-text("Facebook")').waitFor();
  await p.click("[data-act=remove]");
  await open("reviews");
  // Hidden parts say so
  await p.click('[name="sections.reviews"]');
  await p.click("#note:has-text('hidden') button");
  await p.waitForSelector('#status:text-is("Everything is published")');
  await p.close();
  console.log("Guide passed", width, checked, "fields");
}

async function admin({ url, start, stop }) {
  const p = await page();
  p.on("dialog", (d) => d.accept());
  const call = (path, method, body, cookie = "", from = url) =>
    fetch(url + "/api/" + path, {
      method,
      headers: {
        Origin: from,
        "X-Ashram": "admin",
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: body && JSON.stringify(body),
    });
  // Nothing is readable or writable without signing in, or from another site
  for (const [path, method] of [
    ["site", "GET"],
    ["site", "PUT"],
    ["images", "GET"],
    ["images", "DELETE"],
    ["people", "GET"],
    ["people", "POST"],
    ["history", "GET"],
    ["password", "POST"],
  ]) {
    const { status } = await call(path, method, method === "GET" ? null : {});
    assert.equal(status, 401, method + " " + path);
  }
  const elsewhere = ["login", "POST", {}, "", "https://example.org"];
  assert.equal((await call(...elsewhere)).status, 403);
  const forged = Buffer.from(JSON.stringify([email, Date.now() + 9e6]));
  assert.equal(
    (await call("site", "GET", null, `ashram=${forged.toString("base64url")}.x`))
      .status,
    401,
  );

  const signIn = async (who, password) => {
    await p.fill("[name=email]", who);
    await p.fill("[name=password]", password);
    await p.click(".gate .pill");
  };
  const open = (key) => p.click(`#side [data-area="${key}"]`);
  const unfold = (list, i) =>
    p.click(`[data-list="${list}"][data-index="${i}"] .unfold`);
  const status = (text) => p.waitForSelector(`#status:text-is("${text}")`);
  const publish = async () => {
    await p.click("#publish");
    await p.click("#confirm");
    await status("Everything is published");
  };
  await p.goto(url + "/admin");
  await signIn(email, "wrong-password");
  await p.waitForSelector('.problem:text("do not match")').catch(() => {});
  errors.splice(0); // the browser logs the refused sign-in
  await signIn(email.toUpperCase(), firstPassword);
  await p.waitForSelector(".tiles");

  // A publish with something missing opens the field that needs attention
  await open("programmes");
  await p.click("[data-add=events]");
  await open("founder");
  await p.click("#publish");
  await p.waitForSelector('.wrong [name="programmes.events.0.title"]');
  for (const [key, value] of Object.entries({
    title: "Test festival",
    date: "2099-01-01",
    description: "Test event",
  }))
    await p.fill(`[name="programmes.events.0.${key}"]`, value);
  // Two posters at most, which can be swapped, removed and brought back
  await p.setInputFiles(
    '[data-add-posters="programmes.events.0"]',
    [3, 4, 5].map((n) => `public/gallery-${n}.jpg`),
  );
  await p.waitForSelector('#toast:has-text("two posters")');
  const slots = () =>
    p.$$eval(".slot > img", (all) => all.map((img) => img.getAttribute("src")));
  const both = await slots();
  assert.equal(both.length, 2);
  await p.click("[data-swap]");
  assert.deepEqual(await slots(), both.toReversed());
  await p.click('[data-clear="programmes.events.0.poster"]');
  assert.equal((await slots()).length, 1);
  await p.click("#toast button");
  await p.waitForSelector("[data-swap]");
  assert.deepEqual(await slots(), both.toReversed());

  await open("founder");
  await p.fill('[name="founder.name"]', "Test founder");
  await p.setInputFiles('[data-upload="founder.image"]', "public/gallery-1.jpg");
  await p.waitForSelector('.aim img[src^="/uploads/"]');
  await open("visit");
  await p.click('[data-choose="visit.image"]');
  await p.click('#library [data-path="/devotion.webp"]');
  await p.waitForSelector('.aim img[src*="devotion"]');
  await p.click('[data-aim="visit.image"]', { position: { x: 5, y: 5 } });
  await open("trust");
  await p.click("[data-add=registrations]");
  await p.fill('[name="trust.registrations.5.title"]', "Test number");
  await p.fill('[name="trust.registrations.5.description"]', "Test registration");
  await open("reviews");
  await p.click("[data-add=reviews]");
  await p.fill('[name="reviews.reviews.3.name"]', "Test visitor");
  await p.fill('[name="reviews.reviews.3.quote"]', "<b>Test review</b> \u0c18");
  await open("gallery");
  // A camera photo is made smaller before it is sent
  const camera = await sharp(randomBytes(3000 * 2250 * 3), {
    raw: { width: 3000, height: 2250, channels: 3 },
  })
    .jpeg({ quality: 95 })
    .toBuffer();
  assert(camera.length > 6e6);
  await p.setInputFiles("[data-add-photos=photos]", [
    { name: "camera.jpg", mimeType: "image/jpeg", buffer: camera },
    {
      name: "second.jpg",
      mimeType: "image/jpeg",
      buffer: readFileSync("public/gallery-2.jpg"),
    },
  ]);
  await p.waitForSelector('[data-list="gallery.photos"][data-index="11"]');
  // Removing can be taken back at once
  await unfold("gallery.photos", 0);
  await p.click("[data-act=remove]");
  await p.waitForSelector('[data-index="11"]', { state: "detached" });
  await p.click("#toast button");
  await p.waitForSelector('[data-index="11"]');
  await open("homepage");
  await unfold("homepage.slides", 1);
  await p.click("[data-act=up]");
  await open("sections");
  await p.click('[name="sections.trust"]');
  await p.click('[name="sections.trust"]');
  await p.click('[name="sections.festivals"]');

  // Everything is listed before publishing: ten things were done
  await p.click("#publish");
  assert.equal(await p.textContent("#review-title"), "10 changes to check");
  for (const text of ["Test founder", "Test festival", "Test number"])
    assert(await p.isVisible(`#review :text("${text}")`), text);
  await p.click("#review [data-close]");

  // The preview shows all of it before anything is public
  await open("founder");
  await p.click("#look");
  const frame = p.frameLocator("#preview iframe");
  await frame.locator("figcaption:has-text('Test founder')").waitFor();
  assert.equal(await frame.locator(".year").count(), 0);
  await p.click("#preview [data-close]");
  assert.doesNotMatch(await (await fetch(url)).text(), /Test founder/);
  // Unpublished work survives closing the page
  await p.waitForTimeout(600);
  await p.reload();
  await p.waitForSelector("#publish b:text-is('10')");
  await publish();
  await open("sections");
  await p.click('[name="sections.festivals"]');
  await publish();
  assert.match(await (await fetch(url)).text(), /Test founder/);

  // Two people at once: the second is told, and nothing is overwritten
  const cookie = (await p.context().cookies())
    .map(({ name, value }) => `${name}=${value}`)
    .join();
  const { content: now, version } = await (
    await call("site", "GET", null, cookie)
  ).json();
  const older = { version: version - 1, content: now };
  assert.equal((await call("site", "PUT", older, cookie)).status, 409);
  now.contact.email = "not an email";
  const wrong = { version, content: now };
  assert.equal((await call("site", "PUT", wrong, cookie)).status, 400);

  // Photos in use stay, others can be deleted along with every smaller copy
  for (const path of [
    now.gallery.photos[11].image,
    now.programmes.events[0].poster,
    now.programmes.events[0].poster2,
  ])
    assert.equal((await call("images", "DELETE", { path }, cookie)).status, 409);
  await open("library");
  await p.setInputFiles("[data-add-photos]", "public/gallery-3.jpg");
  await p.waitForSelector("[data-erase]");
  const unused = await p.getAttribute("[data-erase]", "data-erase");
  assert.equal((await fetch(url + unused)).status, 200);
  await p.click("[data-erase]");
  await p.waitForSelector("[data-erase]", { state: "detached" });
  for (const path of [unused, unused.replace(".webp", "-480.webp")])
    assert.equal((await fetch(url + path)).status, 404);

  // An earlier version can be brought back, and left again
  await open("history");
  await p.click('[data-restore="1"]');
  await p.waitForSelector("#review[open]");
  assert(await p.isVisible(`#review :text("${defaults.founder.name}")`));
  await p.click("#review [data-close]");
  await open("founder");
  assert.equal(await p.inputValue('[name="founder.name"]'), defaults.founder.name);
  await p.click("#publish");
  await p.click("#discard");
  await status("Everything is published");
  assert.equal(await p.inputValue('[name="founder.name"]'), "Test founder");

  // Someone else gets access, changes their password, and is removed again
  await open("people");
  const other = "helper@example.com",
    given = randomBytes(12).toString("hex"),
    chosen = randomBytes(12).toString("hex");
  await p.fill("#invite [name=email]", other);
  await p.fill("#invite [name=password]", given);
  await p.click("#invite .pill");
  await p.waitForSelector(`[data-revoke="${other}"]`);
  const enter = async (password) => {
    const res = await call("login", "POST", { email: other, password });
    return res.ok && res.headers.get("set-cookie").split(";")[0];
  };
  const first = await enter(given);
  const changed = await call(
    "password",
    "POST",
    { current: given, password: chosen },
    first,
  );
  assert.equal(changed.status, 204);
  assert.equal((await call("site", "GET", null, first)).status, 401);
  assert.equal(await enter(given), false);
  const second = await enter(chosen);
  assert.equal((await call("site", "GET", null, second)).status, 200);
  await p.click(`[data-revoke="${other}"]`);
  await p.waitForSelector("[data-revoke]", { state: "detached" });
  assert.equal((await call("site", "GET", null, second)).status, 401);
  assert.equal(
    (await call("people", "DELETE", { email }, cookie)).status,
    400,
  );

  // The first person's own password, and everything after a restart
  const next = randomBytes(12).toString("hex");
  await p.fill("#change [name=current]", firstPassword);
  await p.fill("#change [name=password]", next);
  await p.click("#change .pill");
  await p.waitForSelector('#toast:has-text("Password changed")');
  await p.click("#leave");
  await p.waitForSelector(".gate");
  if (start) {
    await stop();
    await start();
  }
  await signIn(email, next);
  await p.waitForSelector(".tiles");

  // Every screen of the admin fits a phone and a tablet
  for (const width of [320, 390, 820]) {
    await p.setViewportSize({ width, height: 800 });
    for (const key of ["homepage", "gallery", "sections", "people", "library"]) {
      await p.click(".burger");
      await open(key);
      if (key === "homepage") await unfold("homepage.slides", 1);
      if (key === "gallery") await unfold("gallery.photos", 1);
      assert.equal(await overflow(p), 0, `${key} overflows at ${width}`);
    }
  }
  // Beside the computer view the editor is at its narrowest
  await p.setViewportSize({ width: 1240, height: 800 });
  await open("founder");
  await p.click("[data-device=computer]");
  for (const key of ["founder", "gallery", "contact"]) {
    await open(key);
    if (key === "gallery") await unfold("gallery.photos", 1);
    const cut = await p.$eval("#editor", (el) => el.scrollWidth - el.clientWidth);
    assert.equal(cut, 0, key + " is cut off beside the website");
  }
  // Too many wrong passwords are held off, even with the right one after
  const guess = (password) => call("login", "POST", { email, password });
  for (let i = 0; i < 8; i++) await guess("wrong");
  assert.equal((await guess(next)).status, 429);
  await p.close();
  console.log("Admin passed", start ? "on disk" : "as on Vercel");
}
// The website works before the admin is set up, and says what is missing
async function notReady() {
  assert.equal((await fetch(bare.url)).status, 200);
  const p = await page();
  await p.goto(bare.url + "/admin");
  assert.equal(await p.locator(".gate li").count(), 4);
  await p.close();
}
// Visitors get a page even when the database is away, and it is not kept
async function unreachable() {
  const res = await fetch(lost.url);
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("vercel-cdn-cache-control"), "no-store");
  assert.match(await res.text(), /<h1>.*Lalitha/s);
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
  assert.match(html, /\/uploads\/[\w-]+-480\.webp 480w/);
  const copies = [...html.matchAll(/srcset="([^"]+)"/g)]
    .flatMap(([, set]) => set.split(", "))
    .map((copy) => copy.split(" ")[0]);
  assert(copies.length > 30);
  for (const res of await Promise.all(copies.map((path) => fetch(url + path))))
    assert.equal(res.status, 200, res.url);
  // Shared links with extras are served, but not kept for long
  const plain = await fetch(url),
    shared = await fetch(url + "/?fbclid=1");
  assert.match(plain.headers.get("vercel-cache-tag"), /site/);
  assert.match(shared.headers.get("vercel-cdn-cache-control"), /max-age=60,/);
  // A letter outside the trimmed typeface brings in the complete one
  const faces = (text) =>
    [...text.matchAll(/url\(([^)]*telugu-telugu[^)]*)\)/g)].map(([, f]) => f);
  const visit = await (await fetch(bare.url)).text();
  assert.equal(faces(html).length, 3);
  assert(faces(html).every((f) => !faces(visit).includes(f)));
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
      // Two posters are looked through on their own
      await v.click("#events .poster >> nth=1");
      assert.match(await v.textContent("#viewer span"), /Test festival · 2 \/ 2/);
      await v.keyboard.press("Escape");
      await v.click(".strip .thumb:nth-child(3)");
      assert.match(await v.textContent("#viewer span"), /3 \/ 12/);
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
      assert.match(await v.textContent("#viewer span"), /12 \/ 12/);
    }
  }
  console.log("Passed", width);
  await v.close();
}

// Donors must reach the Ashram's own account, so the code is read from the
// screen as a phone would read it
const account =
  "upi://pay?pa=eazypay.2000024635@icici&pn=MSSRILALITHAMAHESWARIASHRAM&tr=EZYS9966476971&cu=INR&mc=7299";
async function scan(picture) {
  const { data, info } = await sharp(picture)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const read = jsqr.default ?? jsqr;
  return read(new Uint8ClampedArray(data), info.width, info.height)?.data;
}
async function giving(width, height) {
  const v = await page(width);
  await v.setViewportSize({ width, height });
  await v.goto(bare.url);
  await v.click("header [data-give]");
  const code = v.locator("#give .qr img");
  await code.scrollIntoViewIfNeeded();
  await code.evaluate((img) => img.decode());
  assert.equal(await scan(await v.screenshot()), account, "Code at " + width);
  // The rest of the window can be reached, and nothing is cut off sideways
  await v.locator("#give .ask .link").scrollIntoViewIfNeeded();
  const cut = await v.$eval(".sheet", (el) => el.scrollWidth - el.clientWidth);
  assert.equal(cut, 0);
  const close = await v.locator("#give .close").boundingBox();
  assert(close.y > 0 && close.y < 120, "The close button stays in reach");
  const saved = v.waitForEvent("download");
  await v.click("#give .qr .link");
  const file = await saved;
  assert.match(file.suggestedFilename(), /^Ashram-donation-QR\.jpg$/);
  assert.equal(await scan(await file.path()), account);
  await v.click("#give .close");
  await v.waitForSelector("#give", { state: "hidden" });
  await v.close();
  console.log("Giving passed", width, height);
}

// Whatever the shape and number of the posters, they are shown whole, two of
// them end at the same line, and nothing runs over or leaves a gap
async function posters() {
  const headers = {
    Origin: wall.url,
    "X-Ashram": "admin",
    "Content-Type": "application/json",
  };
  const call = (path, method, body) =>
    fetch(wall.url + "/api/" + path, { method, headers, body });
  const login = JSON.stringify({ email, password: firstPassword });
  const entered = await call("login", "POST", login);
  headers.Cookie = entered.headers.get("set-cookie").split(";")[0];
  headers["Content-Type"] = "image/png";
  const [tall, story, square, wide, strip] = await Promise.all(
    [[1000, 1414], [1080, 1920], [1200, 1200], [1600, 900], [2000, 600]].map(
      async ([width, height], i) => {
        const create = { width, height, channels: 3, background: { r: 90 + i * 30, g: 40, b: 30 } };
        const png = await sharp({ create }).png().toBuffer();
        return (await (await call("images", "POST", png)).json()).path;
      },
    ),
  );
  headers["Content-Type"] = "application/json";
  const views = await Promise.all([320, 390, 640, 700, 900, 1000, 1440, 2200].map((w) => page(w)));
  for (const set of [
    [[tall], [square], [wide]],
    [[tall, tall], [square, square], [wide, wide]],
    [[tall, wide], [], [story, tall]],
    [[strip], [story], [strip, square]],
    [[], [], []],
  ]) {
    const { version, content } = await (await call("site", "GET")).json();
    const { programmes } = content;
    programmes.events = set.map((_, i) => ({
      title: "Full moon satsang and meditation",
      date: `2099-0${i + 1}-01`,
      time: "6 AM",
    }));
    for (const key of ["events", "activities", "festivals"])
      set.forEach(([poster = "", poster2 = ""], i) =>
        Object.assign(programmes[key][i], { poster, poster2 }),
      );
    const saved = await call("site", "PUT", JSON.stringify({ version, content }));
    assert.equal(saved.status, 200);
    await Promise.all(
      views.map(async (v) => {
        for (const path of ["/", "/programmes"]) {
          await v.goto(wall.url + path);
          assert.equal(await v.locator(".poster").count(), set.flat().length * 3);
          assert.equal(await overflow(v), 0);
          const faults = await v.evaluate(() =>
            [...document.querySelectorAll(".with-posters")].flatMap((li) => {
              for (const el of document.querySelectorAll("main > *"))
                el.style.contentVisibility = "visible";
              const box = (el) => el.getBoundingClientRect();
              const row = box(li.querySelector(".posters")),
                imgs = [...li.querySelectorAll(".poster img")],
                all = imgs.map(box);
              const words = [...li.querySelectorAll("h3, p, time, span, b")].map((el) => {
                const range = document.createRange();
                range.selectNodeContents(el);
                return box(range);
              });
              const [a, b] = all;
              return Object.entries({
                cropped: all.some(({ width, height }, i) => {
                  const own = imgs[i].getAttribute("width") / imgs[i].getAttribute("height");
                  return Math.abs(width / height / own - 1) > 0.02;
                }),
                outside: row.left < box(li).left - 1 || row.right > box(li).right + 1,
                gap: Math.abs(Math.max(...all.map((r) => r.right)) - row.right) > 1.5,
                uneven: b && Math.abs(a.top - b.top) < 2 && Math.abs(a.bottom - b.bottom) > 1.5,
                covered: words.some((w) =>
                  all.some(
                    (r) =>
                      w.right > r.left + 1 &&
                      w.left < r.right - 1 &&
                      w.bottom > r.top + 1 &&
                      w.top < r.bottom - 1,
                  ),
                ),
              })
                .filter(([, wrong]) => wrong)
                .map(([name]) => name + " in " + li.closest("section").className);
            }),
          );
          assert.deepEqual(faults, [], `Posters at ${v.viewportSize().width} on ${path}`);
        }
      }),
    );
  }
  await Promise.all(views.map((v) => v.close()));
  console.log("Posters passed");
}

// Through the whole walk the artwork must fill the doorway it is seen through
async function walk(width) {
  const v = await page(width, "no-preference");
  await v.goto(url, { waitUntil: "networkidle" });
  for (let i = 0; i <= 10; i++) {
    const gap = await v.evaluate(async (part) => {
      const section = document.querySelector(".darshan");
      const sanctum = document.querySelector(".sanctum");
      scrollTo({
        top: (section.offsetHeight - innerHeight) * part,
        behavior: "instant",
      });
      // Wait for the camera to catch up to the requested point.
      let previous;
      do {
        previous = sanctum.style.transform;
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
      } while (previous !== sanctum.style.transform);
      const opening = sanctum.getBoundingClientRect();
      const art = sanctum.querySelector("img").getBoundingClientRect();
      return Math.max(
        art.top - opening.top,
        art.left - opening.left,
        opening.right - art.right,
        opening.bottom - art.bottom,
        Math.abs(
          art.height * section.style.getPropertyValue("--ratio") - art.width,
        ),
      );
    }, i / 10);
    assert(gap <= 1, `Gap of ${gap}px in the doorway at ${width}, step ${i}`);
  }
  const final = await v.locator(".sanctum").boundingBox();
  assert(Math.abs(final.width - width) < 1);
  assert(Math.abs(final.y) < 1);
  assert.equal(
    await v.locator(".welcome .buttons").evaluate((el) => el.inert),
    false,
  );
  await v.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await v.waitForFunction(
    () => getComputedStyle(document.querySelector(".enter")).opacity === "1",
  );
  assert.equal(await v.isVisible(".welcome"), false);
  console.log("Walk passed", width);
  await v.close();
}

// Everything tied to scrolling must be complete by the time it has been read
async function motion(width, height) {
  const v = await page(width, "no-preference");
  await v.setViewportSize({ width, height });
  const bottom = () =>
    v.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
  await v.goto(url);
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
    await v.goto(url + path);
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
  console.log("Motion passed", width);
  await v.close();
}

// Sizes at the edges: a folded phone, phones held sideways, a very wide screen
async function edges(width, height) {
  const v = await page(width);
  await v.setViewportSize({ width, height });
  await v.goto(bare.url);
  const top = (selector) => v.locator(selector).first().boundingBox();
  // The name stays clear of the outer doorway
  const door = await top(".door"),
    name = await top("h1 span");
  if (width > height) assert(name.x + name.width <= door.x + 1);
  // Headings keep whole words on a line
  for (const heading of await v.locator("h2").all()) {
    const { lines, words } = await heading.evaluate((el) => ({
      lines: el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight),
      words: el.textContent.trim().split(/\s+/).length,
    }));
    assert(lines <= words + 0.5, "Broken heading at " + width);
  }
  await v.evaluate(() =>
    scrollTo({
      top: document.querySelector(".darshan").offsetHeight - innerHeight,
      behavior: "instant",
    }),
  );
  await v.waitForSelector(".arrived");
  const words = await top(".welcome");
  assert(words.y >= 0 && words.y + words.height <= height);
  assert.equal(await overflow(v), 0);
  await v.close();
  console.log("Edge passed", width, height);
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
async function phone(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const v = await context.newPage();
  v.on("pageerror", (e) => errors.push(e));
  await v.goto(url);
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
  await v.goto(url + "/visit");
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

// The sanctum doors open on arrival, not on every return to the home page
async function doors() {
  const v = await page(1340, "no-preference");
  const closed = () =>
    v.evaluate(() => {
      const leaf = document.querySelector(".leaf");
      return leaf ? getComputedStyle(leaf).display !== "none" : false;
    });
  await v.goto(url);
  assert.equal(await closed(), true);
  await v.click('header a[href="/visit"]');
  await v.waitForURL("**/visit");
  await v.click(".brand");
  await v.waitForURL(url + "/");
  assert.equal(await closed(), false);
  await v.close();
}

try {
  content();
  differences();
  accounts();
  const hosts = [disk, cloud, lost, bare, quiet, wall];
  await Promise.all(hosts.map((one) => one.start()));
  await Promise.all([
    guided(1440),
    guided(390),
    admin(disk),
    admin({ url: cloud.url }),
    notReady(),
    unreachable(),
  ]);
  await Promise.all([
    finished(),
    posters(),
    giving(1440, 900),
    giving(390, 700),
    giving(320, 568),
    giving(844, 390),
  ]);
  await Promise.all([1440, 390, 320, 768, 960].map(pages));
  await Promise.all([1920, 1024, 390].map(walk));
  await Promise.all([
    motion(1440, 900),
    motion(1920, 1080),
    motion(390, 844),
    motion(820, 1180),
    plain(),
    doors(),
  ]);
  await Promise.all([
    edges(344, 882),
    edges(667, 375),
    edges(844, 390),
    edges(2560, 1300),
  ]);
  await Promise.all([phone(360, 640), phone(375, 553), phone(430, 830)]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  for (const server of [disk, cloud, lost, bare, quiet, wall]) {
    await server.stop();
    server.clean();
  }
}
