import { chromium } from "playwright";
import sharp from "sharp";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import { complete, defaults, validate } from "./content.js";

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
// Vercel's own storage library, talking to a stand-in for the store
const cloud = host(
  5199,
  {
    VERCEL: "1",
    BLOB_STORE_ID: "store_test",
    VERCEL_OIDC_TOKEN: `x.${Buffer.from(JSON.stringify({ exp: 4e9 })).toString("base64url")}.x`,
  },
  ["--import", "./test-store.mjs"],
);
// On Vercel before a store and a password have been added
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
  const unfold = (key, i) =>
    p.click(`[data-list=${key}][data-index="${i}"] .unfold`);
  const publish = async () => {
    await p.click("#publish");
    await p.waitForSelector('#status:text-is("All published")');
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
  await p.waitForSelector('.wrong [name="events.0.title"]');
  for (const [key, value] of Object.entries({
    title: "Test festival",
    date: "2099-01-01",
    description: "Test event",
  }))
    await p.fill(`[name="events.0.${key}"]`, value);

  await open("founder");
  await p.fill("[name=name]", "Test founder");
  await p.setInputFiles("[data-upload=image]", "public/gallery-1.jpg");
  await p.waitForSelector('.photo img[src^="/uploads/"]');
  await open("visit");
  await p.click("[data-choose=image]");
  await p.click('#library [data-path="/devotion.webp"]');
  await p.waitForSelector('.photo img[src*="devotion"]');
  await p.click("[data-aim=image]", { position: { x: 5, y: 5 } });
  await open("trust");
  await p.click("[data-add=registrations]");
  await p.fill('[name="registrations.5.title"]', "Test number");
  await p.fill('[name="registrations.5.description"]', "Test registration");
  await open("reviews");
  await p.click("[data-add=reviews]");
  await p.fill('[name="reviews.3.name"]', "Test visitor");
  await p.fill('[name="reviews.3.quote"]', "<b>Test review</b> \u0c18");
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
  await p.waitForSelector('[data-list=photos][data-index="11"]');
  await open("homepage");
  await p.click('[data-index="1"] [data-act=up]');
  await open("sections");
  await p.click("[name=trust]");
  await p.click("[name=trust]");
  await p.click("[name=festivals]");

  // The preview shows all of it before anything is public
  await open("founder");
  await p.click("#look");
  const frame = p.frameLocator(".stage iframe");
  await frame.locator("figcaption:has-text('Test founder')").waitFor();
  assert.equal(await frame.locator(".year").count(), 0);
  await p.click("#preview [data-close]");
  assert.doesNotMatch(await (await fetch(url)).text(), /Test founder/);
  // Unpublished work survives closing the page
  await p.waitForTimeout(600);
  await p.reload();
  await p.waitForSelector('#status:text-is("Not published")');
  await publish();
  await open("sections");
  await p.click("[name=festivals]");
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
  const inUse = now.gallery.photos[11].image;
  assert.equal(
    (await call("images", "DELETE", { path: inUse }, cookie)).status,
    409,
  );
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
  await p.waitForSelector(".tiles");
  await open("founder");
  assert.equal(await p.inputValue("[name=name]"), defaults.founder.name);
  await p.click("#discard");
  await p.waitForSelector('#status:text-is("All published")');
  assert.equal(await p.inputValue("[name=name]"), "Test founder");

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
      if (key === "homepage") await unfold("slides", 1);
      assert.equal(await overflow(p), 0, `${key} overflows at ${width}`);
      if (key === "homepage") await unfold("slides", 1);
    }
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
  await Promise.all([disk.start(), cloud.start(), bare.start()]);
  await Promise.all([
    admin(disk),
    admin({ url: cloud.url }),
    notReady(),
  ]);
  await finished();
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
  for (const server of [disk, cloud, bare]) {
    await server.stop();
    server.clean();
  }
}
