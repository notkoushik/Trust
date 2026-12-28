// The website and its admin. server.js runs this on a computer or an ordinary
// host, and api/index.js runs it on Vercel.
import { readFileSync } from "node:fs";
import express from "express";
import { complete, defaults, validate } from "./content.js";
import * as people from "./people.js";
import { render, shell } from "./render.js";
import { Conflict, store } from "./store.js";

const { pictures } = JSON.parse(
  readFileSync(new URL("./built.json", import.meta.url), "utf8"),
);
const onVercel = Boolean(process.env.VERCEL);
const app = express();
export default app;
app.disable("x-powered-by");
if (onVercel) app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'inline-speculation-rules'",
  });
  next();
});

/* What the site says */

// Version 1 means nothing has been published yet
async function site() {
  const found = await store?.read("site.json");
  const { version, content } = found
    ? JSON.parse(found.data)
    : { version: 1, content: undefined };
  return {
    version,
    content: complete({ version, content }),
    etag: found?.etag,
  };
}
const past = (version) =>
  `history/${String(version).padStart(6, "0")}.json`;
async function uploads() {
  const files = await store.list("images");
  return files
    .filter(({ name }) => /^\w+-\d+x\d+\.webp$/.test(name))
    .sort((a, b) => b.date - a.date)
    .map(({ name }) => "/uploads/" + name);
}
const used = (content) =>
  new Set(
    [
      ...JSON.stringify(content).matchAll(/"(?:image|logo|poster2?)":"(\/[^"]+)"/g),
    ].map(([, path]) => path),
  );

// Clears what Vercel keeps close to visitors, so the next one gets the new copy
async function clear(tag) {
  if (!onVercel) return;
  const { dangerouslyDeleteByTag } = await import("@vercel/functions");
  await dangerouslyDeleteByTag(tag);
}

/* The admin's requests */

const api = express.Router();
app.use("/api", api);
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  const from = URL.parse(req.get("origin") ?? "")?.host;
  if (
    req.method !== "GET" &&
    (req.get("X-Ashram") !== "admin" || from !== req.get("host"))
  )
    return res.sendStatus(403);
  next();
}, express.json({ limit: "1mb" }));

const attempts = new Map();
function failed(ip) {
  const now = Date.now();
  for (const [key, { until }] of attempts) if (until < now) attempts.delete(key);
  const entry = attempts.get(ip) ?? { count: 0, until: now + 600000 };
  entry.count++;
  attempts.set(ip, entry);
}
const blocked = (ip) => {
  const entry = attempts.get(ip);
  return entry?.count >= 8 && entry.until > Date.now();
};
const remember = (req, res, cookie) =>
  res.cookie("ashram", cookie, {
    httpOnly: true,
    sameSite: "strict",
    secure: req.secure || req.get("origin").startsWith("https:"),
    maxAge: people.lifetime,
  });

// What still has to be set up before anyone can sign in
const missing = [
  !store && "database",
  !people.validEmail(people.setup.email) && "email",
  !people.validPassword(people.setup.password) && "password",
].filter(Boolean);
async function identify(req, res) {
  const cookie = req.headers.cookie?.match(/(?:^|; *)ashram=([\w.-]+)/)?.[1];
  if (!cookie || missing.length || blocked(req.ip)) return;
  const email = await people.whoIs(cookie);
  if (!email) {
    failed(req.ip);
    res.clearCookie("ashram");
  }
  return email;
}
api.get("/session", async (req, res) =>
  res.json({ missing, email: await identify(req, res) }),
);
api.post("/login", async (req, res) => {
  if (missing.length) return res.status(503).send("The admin is not set up.");
  if (blocked(req.ip))
    return res.status(429).send("Too many attempts. Try again in ten minutes.");
  const cookie = await people.signIn(req.body?.email, req.body?.password);
  if (!cookie) {
    failed(req.ip);
    return res.status(401).send("That email and password do not match.");
  }
  attempts.delete(req.ip);
  remember(req, res, cookie).sendStatus(204);
});
api.post("/logout", (req, res) => res.clearCookie("ashram").sendStatus(204));

// Everything below needs a sign-in
api.use(async (req, res, next) => {
  req.email = await identify(req, res);
  if (!req.email) return res.status(401).send("Please sign in again.");
  next();
});
api.get("/site", async (req, res) => {
  const { version, content } = await site();
  res.json({ version, content, pictures });
});
api.put("/site", async (req, res) => {
  const { version, content } = req.body ?? {};
  const now = await site();
  if (now.version !== version) throw new Conflict();
  try {
    validate(content);
  } catch (error) {
    return res.status(400).send(error.message);
  }
  const known = new Set([...Object.keys(pictures), ...(await uploads())]);
  if ([...used(content)].some((path) => !known.has(path)))
    return res
      .status(400)
      .send("A photo on this site was deleted. Please choose another one.");
  const next = JSON.stringify({ version: version + 1, content });
  await store.write("site.json", next, now.etag);
  await store.write(past(version + 1), next);
  await clear("site");
  res.json({ version: version + 1 });
});

api.get("/history", async (req, res) => {
  const files = await store.list("history");
  res.json(
    files
      .map(({ name, date }) => ({ version: parseInt(name, 10), date }))
      .sort((a, b) => b.version - a.version)
      .slice(0, 50),
  );
});
// Version 1 is the site as it was delivered
api.get("/history/:version", async (req, res) => {
  const version = Number(req.params.version);
  if (version === 1) return res.json(complete({ version }));
  const found = await store.read(past(version));
  if (!found) return res.status(404).send("That version was not found.");
  res.json(complete(JSON.parse(found.data)));
});

api.get("/images", async (req, res) =>
  res.json([...(await uploads()), ...Object.keys(pictures)]),
);
api.post(
  "/images",
  express.raw({ type: "image/*", limit: "12mb" }),
  async (req, res) => {
    let photo;
    try {
      const { intake } = await import("./pictures.js");
      photo = await intake(req.body);
    } catch {
      return res
        .status(400)
        .send("Choose a JPEG, PNG, WebP or AVIF photo up to 50 megapixels.");
    }
    await Promise.all(
      photo.files.map(([path, data]) =>
        store.write(path.replace("/uploads/", "images/"), data),
      ),
    );
    res.json({ path: photo.path });
  },
);
api.delete("/images", async (req, res) => {
  const [, id] =
    /^\/uploads\/(\w+-\d+x\d+)\.webp$/.exec(req.body?.path) ?? [];
  if (!id) return res.status(400).send("Only uploaded photos can be deleted.");
  if (used((await site()).content).has(req.body.path))
    return res
      .status(409)
      .send("This photo is on the website. Replace it there first.");
  const files = await store.list("images");
  await store.remove(
    files
      .filter(({ name }) => name.startsWith(id))
      .map(({ name }) => "images/" + name),
  );
  await clear("photo-" + id.split("-")[0]);
  res.sendStatus(204);
});

api.get("/people", async (req, res) => res.json(await people.everyone()));
api.post("/people", async (req, res) => {
  const email = people.tidy(req.body?.email),
    password = req.body?.password;
  if (!people.validEmail(email) || !people.validPassword(password))
    return res
      .status(400)
      .send("Enter an email and a password of at least 12 characters.");
  if (!(await people.add(email, password)))
    return res.status(409).send("That email already has access.");
  res.sendStatus(204);
});
api.delete("/people", async (req, res) => {
  const email = people.tidy(req.body?.email);
  if (email === people.setup.email || email === req.email)
    return res.status(400).send("This person cannot be removed here.");
  await people.remove(email);
  res.sendStatus(204);
});
api.post("/password", async (req, res) => {
  const { current, password } = req.body ?? {};
  if (!people.validPassword(password) || password === current)
    return res
      .status(400)
      .send("Choose a different password with at least 12 characters.");
  const cookie = await people.changePassword(req.email, current, password);
  if (!cookie)
    return res.status(400).send("The current password is not correct.");
  remember(req, res, cookie).sendStatus(204);
});
api.use((req, res) => res.sendStatus(404));

/* Pages */

app.get("/uploads/:name", async (req, res) => {
  const { name } = req.params;
  const found =
    /^\w+-\d+x\d+(-\d+)?\.webp$/.test(name) &&
    (await store?.read("images/" + name));
  if (!found) return res.sendStatus(404);
  res
    .set({
      "Cache-Control": "public, max-age=31536000, immutable",
      "Vercel-CDN-Cache-Control": "public, max-age=31536000",
      "Vercel-Cache-Tag": "photo-" + name.split("-")[0],
    })
    .type("webp")
    .send(found.data);
});
app.get(["/admin", "/preview"], (req, res) =>
  res
    .set({ "Cache-Control": "no-cache", "X-Robots-Tag": "noindex" })
    .type("html")
    .send(shell()),
);

// Seconds until the date changes in India, when past events drop off
function untilMidnight() {
  const day = 86400,
    india = 5.5 * 3600;
  return Math.ceil(day - ((Date.now() / 1000 + india) % day));
}
// Vercel keeps each finished page close to visitors and asks again when
// something is published, or a few times a day. An address with extras after a
// question mark, as added by social apps, is not worth keeping for long.
app.get(["/", "/visit", "/programmes", "/gallery"], async (req, res) => {
  const plain = !req.url.includes("?");
  const keep = plain ? Math.min(6 * 3600, untilMidnight()) : 60;
  // When the database cannot be reached, the error status makes Vercel go on
  // showing the last good page. Without one, visitors get the starting text.
  const { content } = await site().catch((error) => {
    console.error("Database:", error.message);
    res.status(503);
    return { content: defaults };
  });
  res
    .set({
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control":
        res.statusCode === 503
          ? "no-store"
          : `public, max-age=${keep}, stale-while-revalidate=86400, stale-if-error=2592000`,
      "Vercel-Cache-Tag": "site",
    })
    .type("html")
    .send(
      render(
        req.path.split("/")[1],
        content,
        `${req.protocol}://${req.get("host")}`,
      ),
    );
});
app.use((req, res) =>
  res
    .status(404)
    .type("html")
    .send(
      '<!doctype html><title>Page not found</title><meta name="viewport" content="width=device-width"><p>This page was not found. <a href="/">Go to the home page</a></p>',
    ),
);
app.use((error, req, res, next) => {
  if (error instanceof Conflict)
    return res
      .status(409)
      .send(
        "Someone else published while you were editing. Copy anything you need, then choose Discard to load the latest version.",
      );
  if (!error.status) console.error(error);
  res
    .status(error.status || 500)
    .set("Cache-Control", "no-store")
    .send(
      error.status === 413
        ? "This photo is too large. Choose one under 12 MB."
        : "Something went wrong. Please try again in a moment.",
    );
});
