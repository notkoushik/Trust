import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { complete, defaults, validate } from "./content.js";
import { page } from "./page.js";
import { escape } from "./utils.js";

const app = express();
const data = resolve(
  process.env.ASHRAM_DATA || join(homedir(), ".ashram-site"),
);
const uploads = join(data, "images");
const dist = fileURLToPath(new URL("./dist/", import.meta.url));
mkdirSync(uploads, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(data, "ashram.sqlite"));
db.exec(
  "CREATE TABLE IF NOT EXISTS website(id INTEGER PRIMARY KEY,version INTEGER,content TEXT,salt TEXT,hash BLOB)",
);
const secret = () => randomBytes(24).toString("hex");
const initial = join(data, "initial-password.txt");
if (!db.prepare("SELECT id FROM website").get()) {
  const salt = secret(),
    password = randomBytes(18).toString("base64url");
  writeFileSync(initial, password, { mode: 0o600 });
  db.prepare("INSERT INTO website VALUES(1,1,?,?,?)").run(
    JSON.stringify(defaults),
    salt,
    scryptSync(password, salt, 64),
  );
}
if (existsSync(initial)) console.log("Initial password saved in", initial);
const sessions = new Map(),
  attempts = new Map();
const ttl = 8 * 3600000;
function validPassword(pass) {
  const { salt, hash } = db.prepare("SELECT salt,hash FROM website").get();
  return (
    typeof pass === "string" &&
    pass.length <= 256 &&
    timingSafeEqual(hash, scryptSync(pass, salt, 64))
  );
}
setInterval(() => {
  for (const [k, v] of sessions) if (v < Date.now()) sessions.delete(k);
  for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
}, 60000).unref();

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'",
  );
  next();
});
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (req.get("X-Ashram") !== "admin" ||
        !req.get("origin") ||
        new URL(req.get("origin")).host !== req.get("host"))
    )
      return res.sendStatus(403);
    req.token = req.headers.cookie?.match(/(?:^|; *)ashram=([a-f0-9]+)/)?.[1];
    next();
  },
  express.json({ limit: "1mb" }),
);
function site() {
  const { version, content } = db
    .prepare("SELECT version,content FROM website")
    .get();
  return {
    version,
    content: complete({ version, content: JSON.parse(content) }),
  };
}
app.get("/api/site", (req, res) => res.json(site()));
app.post("/api/login", (req, res) => {
  const limits = attempts.get(req.ip) || {
    count: 0,
    until: Date.now() + 600000,
  };
  if (limits.count >= 8)
    return res.status(429).send("Too many attempts. Try again in ten minutes.");
  if (!validPassword(req.body?.password)) {
    limits.count++;
    attempts.set(req.ip, limits);
    return res.status(401).send("Incorrect password.");
  }
  attempts.delete(req.ip);
  const token = secret();
  sessions.set(token, Date.now() + ttl);
  res.cookie("ashram", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: req.secure || req.get("origin").startsWith("https:"),
    maxAge: ttl,
  });
  res.sendStatus(204);
});
app.use("/api", (req, res, next) => {
  if (!(sessions.get(req.token) > Date.now()))
    return res.status(401).send("Please sign in again.");
  next();
});
app.get("/api/session", (req, res) =>
  res.json({ initial: existsSync(initial) }),
);
app.post("/api/logout", (req, res) => {
  sessions.delete(req.token);
  res.clearCookie("ashram").sendStatus(204);
});
app.post("/api/password", (req, res) => {
  const { current, password } = req.body;
  if (
    !validPassword(current) ||
    typeof password !== "string" ||
    password.trim().length < 12 ||
    password.length > 256 ||
    password === current
  )
    return res
      .status(400)
      .send(
        "Check the current password and choose a different one with at least 12 characters.",
      );
  const salt = secret();
  db.prepare("UPDATE website SET salt=?,hash=?").run(
    salt,
    scryptSync(password, salt, 64),
  );
  sessions.clear();
  sessions.set(req.token, Date.now() + ttl);
  rmSync(initial, { force: true });
  res.sendStatus(204);
});
app.put("/api/site", (req, res) => {
  const { version, content } = req.body;
  try {
    validate(content);
    for (const match of JSON.stringify(content).matchAll(
      /"(?:image|logo)":"(\/[^"]+)"/g,
    )) {
      const path = match[1];
      if (
        !existsSync(
          path.startsWith("/uploads/")
            ? join(uploads, path.slice(9))
            : join(dist, path),
        )
      )
        throw Error("Missing image. Please upload it again.");
    }
  } catch (e) {
    return res.status(400).send(e.message);
  }
  const r = db
    .prepare("UPDATE website SET version=version+1,content=? WHERE version=?")
    .run(JSON.stringify(content), version);
  if (!r.changes)
    return res
      .status(409)
      .send(
        "Another update was published. Reload to review it before editing again.",
      );
  res.json({ version: version + 1 });
});
app.get("/api/images", (req, res) => {
  const originals = readdirSync(dist)
    .filter((f) => /\.(jpg|webp|svg)$/.test(f))
    .map((f) => "/" + f);
  const library = readdirSync(uploads)
    .filter((f) => /^[a-f0-9]+\.webp$/.test(f))
    .map((f) => "/uploads/" + f);
  res.json([...originals, ...library]);
});
app.post(
  "/api/images",
  express.raw({ type: "image/*", limit: "12mb" }),
  async (req, res) => {
    try {
      if (!Buffer.isBuffer(req.body)) throw Error();
      const image = sharp(req.body, { limitInputPixels: 50000000 });
      if (
        !["png", "jpeg", "webp", "avif", "heif"].includes(
          (await image.metadata()).format,
        )
      )
        throw Error();
      const name = secret() + ".webp";
      await image
        .rotate()
        .resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 90 })
        .toFile(join(uploads, name));
      res.json({ path: "/uploads/" + name });
    } catch {
      return res
        .status(400)
        .send(
          "Choose a valid JPEG, PNG, WebP or AVIF image up to 50 megapixels.",
        );
    }
  },
);
app.use("/uploads", express.static(uploads, { index: false }));
app.get("/admin", (req, res) => res.sendFile(join(dist, "index.html")));
// Public pages arrive finished, so they show at once and preview when shared
app.get(["/", "/visit", "/programmes", "/gallery"], (req, res) => {
  // Moving between our own pages skips the arrival, so it plays once a visit
  const arriving = req.get("sec-fetch-site") !== "same-origin";
  const { title, description, image, icon, html } = page(
    req.path.split("/")[1],
    site().content,
    arriving,
  );
  const base = `${req.protocol}://${req.get("host")}`;
  const parts = {
    "<title>Sri Lalitha Maheshwari Ashram</title>": `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:image" content="${escape(base + image)}" />`,
    'href="/emblem.webp"': `href="${escape(icon)}"`,
    '<div id="root"></div>': `<div id="root">${html}</div>`,
  };
  let document = readFileSync(join(dist, "index.html"), "utf8");
  for (const [find, value] of Object.entries(parts))
    document = document.replace(find, () => value);
  res
    .set({ "Cache-Control": "no-cache", Vary: "Sec-Fetch-Site" })
    .type("html")
    .send(document);
});
app.use(express.static(dist, { index: false }));
app.use((err, req, res, next) =>
  res
    .status(err.status || 500)
    .send(
      err.status === 413
        ? "File too large. Images must be under 12 MB."
        : "Could not process this request.",
    ),
);
const port = Number(process.env.PORT || 5173);
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Website ready on port", port),
);
