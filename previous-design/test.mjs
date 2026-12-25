import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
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
async function page(width = 1340) {
  const p = await browser.newPage({
    viewport: { width, height: 890 },
    reducedMotion: "reduce",
  });
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.setDefaultTimeout(4000);
  return p;
}
try {
  await start();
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
  if (process.env.SNAP) await p.screenshot({ path: ".review/admin.jpg" });
  const tab = (key) => p.click('[data-tab="' + key + '"]');
  await tab("founder");
  await p.fill("[name=name]", "Test founder");
  await p.setInputFiles("[type=file]", "public/gallery-1.jpg");
  await p.waitForSelector('.media img[src^="/uploads/"]');
  await tab("visit");
  await p.click(".library-button");
  await p.click('#library div button:has(img[src="/devotion.webp"])');
  await p.waitForSelector('.media img[src="/devotion.webp"]');
  await tab("reviews");
  await p.click("[data-add=reviews]");
  await p.fill('[name="reviews.3.name"]', "Test visitor");
  await p.fill('[name="reviews.3.location"]', "Test city");
  await p.fill('[name="reviews.3.quote"]', "Test review");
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
  assert.equal(
    await p.evaluate(() => document.body.scrollWidth - innerWidth),
    0,
  );
  console.log("Admin edits, authentication and restart passed");
  for (const width of [1440, 390, 320, 768, 960]) {
    const v = await page(width);
    for (const path of ["/", "/programmes", "/visit", "/gallery", "/admin"]) {
      await v.goto(url + path, { waitUntil: "networkidle" });
      const overflow = await v.evaluate(
        () => document.body.scrollWidth - innerWidth,
      );
      assert.equal(overflow, 0, "Page " + path + " overflow at " + width);
      if (path === "/") {
        await v.waitForSelector('figure img[src^="/uploads/"]');
        assert.match(await v.innerText("figcaption"), /Test founder/);
        assert.match(await v.innerText("h1"), /Light/);
        await v.click('.hero [data-step="1"]');
        assert.match(await v.innerText("h1"), /Lalitha/);
        await v.click('.quotes [data-step="-1"]');
        assert.match(await v.innerText(".quotes .current"), /Test review/);
        await v.click('.service [data-step="1"]');
        await v.click('.ribbon [data-step="1"]');
        await v.click(".track button:not([inert])");
        await v.keyboard.press("Escape");
        await v.click("header [data-give]");
        await v.click("#give .close");
        if (width < 940) {
          await v.click(".toggle");
          assert(await v.isVisible("#menu"));
        }
      }
      if (path === "/programmes") await v.waitForSelector("text=Test festival");
      if (path === "/gallery") {
        await v.click(".grid button");
        await v.keyboard.press("ArrowLeft");
        assert.match(await v.innerText("#viewer span"), /10 \/ 10/);
      }
      if (process.env.SNAP && width === 390 && path === "/visit")
        await v.screenshot({ path: ".review/guide.jpg", fullPage: true });
    }
    console.log("Passed", width);
    await v.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await stop();
  rmSync(data, { recursive: true, force: true });
}
