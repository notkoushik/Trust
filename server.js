// Runs the site on a computer or any host with a disk that is kept
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

const { env } = process;
// Private settings for this computer. Anything already set wins.
const settings = fileURLToPath(new URL("./.env", import.meta.url));
if (existsSync(settings)) process.loadEnvFile(settings);
env.ASHRAM_DATA = resolve(env.ASHRAM_DATA || join(homedir(), ".ashram-site"));
mkdirSync(env.ASHRAM_DATA, { recursive: true, mode: 0o700 });
// Without a sign-in in the settings, make one and leave it beside the data. A
// shared database keeps to the sign-in it was given.
if (!env.ADMIN_PASSWORD && !env.DATABASE_URL) {
  const file = join(env.ASHRAM_DATA, "sign-in.txt");
  if (!existsSync(file))
    writeFileSync(
      file,
      `admin@ashram.example\n${randomBytes(18).toString("base64url")}\n`,
      { mode: 0o600 },
    );
  [env.ADMIN_EMAIL, env.ADMIN_PASSWORD] = readFileSync(file, "utf8").split(
    /\r?\n/,
  );
  console.log("The first admin email and password are in", file);
}
const { default: app } = await import("./app.js");

const dist = fileURLToPath(new URL("./dist/", import.meta.url));
const host = express();
host.disable("x-powered-by");
host.use(
  "/assets",
  express.static(join(dist, "assets"), { immutable: true, maxAge: "1y" }),
);
host.use(express.static(dist, { index: false }));
host.use(app);
const port = Number(env.PORT || 5173);
host.listen(port, env.HOST || "127.0.0.1", () =>
  console.log("Website ready on port", port),
);
