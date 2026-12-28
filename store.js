// Keeps everything the admin saves: in the Postgres database that DATABASE_URL
// points to, or in a folder on disk without one.
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import pg from "pg";
import { supabase } from "./certificate.js";

// Thrown when a file changed since it was read, so nobody's work is overwritten
export class Conflict extends Error {}

const tag = (data) => createHash("sha256").update(data).digest("hex");
function disk(root) {
  const at = (name) => join(root, ...name.split("/"));
  return {
    async read(name) {
      if (!existsSync(at(name))) return null;
      const data = readFileSync(at(name));
      return { data, etag: tag(data) };
    },
    // `etag` is what was read before. Leave it out to create a new file.
    async write(name, data, etag) {
      const path = at(name);
      const now = existsSync(path) ? tag(readFileSync(path)) : undefined;
      if (now !== etag) throw new Conflict();
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(path + ".new", data, { mode: 0o600 });
      renameSync(path + ".new", path);
    },
    async list(folder) {
      if (!existsSync(at(folder))) return [];
      return readdirSync(at(folder)).map((name) => ({
        name,
        date: statSync(join(at(folder), name)).mtime,
      }));
    },
    async remove(names) {
      for (const name of names) rmSync(at(name), { force: true });
    },
  };
}

// Its own schema, because Supabase offers everything in "public" on the web.
// The lock lets several copies of the site start at once.
const table = `
  select pg_advisory_xact_lock(20261228);
  create schema if not exists ashram;
  create table if not exists ashram.files (
    name text primary key,
    data bytea not null,
    etag text not null,
    saved timestamptz not null default now()
  );
  alter table ashram.files enable row level security;`;
const absent = ["42P01", "3F000"]; // no such table, no such schema

function database(address) {
  const { hostname, port, username, password, pathname } = new URL(address);
  const local = ["localhost", "127.0.0.1"].includes(hostname);
  const pool = new pg.Pool({
    host: hostname,
    port: Number(port || 5432),
    user: decodeURIComponent(username),
    password: decodeURIComponent(password),
    database: decodeURIComponent(pathname.slice(1)) || "postgres",
    ssl:
      !local &&
      (/\.supabase\.(com|co)$/.test(hostname) ? { ca: supabase } : true),
    max: 3,
    connectionTimeoutMillis: 8000,
    query_timeout: 15000,
    idleTimeoutMillis: 5000,
  });
  // An idle connection that drops is replaced by the next request
  pool.on("error", (error) => console.error("Database:", error.message));
  if (process.env.VERCEL)
    import("@vercel/functions").then(({ attachDatabasePool }) =>
      attachDatabasePool(pool),
    );
  async function ask(text, values) {
    try {
      return await pool.query(text, values);
    } catch (error) {
      if (!absent.includes(error.code)) throw error;
      await pool.query(table);
      return pool.query(text, values);
    }
  }
  return {
    async read(name) {
      const { rows } = await ask(
        "select data, etag from ashram.files where name = $1",
        [name],
      );
      return rows[0] ?? null;
    },
    async write(name, data, etag) {
      const bytes = Buffer.from(data);
      const { rowCount } = etag
        ? await ask(
            "update ashram.files set data = $2, etag = $3, saved = now() where name = $1 and etag = $4",
            [name, bytes, tag(bytes), etag],
          )
        : await ask(
            "insert into ashram.files (name, data, etag) values ($1, $2, $3) on conflict do nothing",
            [name, bytes, tag(bytes)],
          );
      if (!rowCount) throw new Conflict();
    },
    async list(folder) {
      const { rows } = await ask(
        "select name, saved from ashram.files where starts_with(name, $1)",
        [folder + "/"],
      );
      return rows.map(({ name, saved }) => ({
        name: name.slice(folder.length + 1),
        date: saved,
      }));
    },
    async remove(names) {
      await ask("delete from ashram.files where name = any($1)", [names]);
    },
  };
}

const { DATABASE_URL, VERCEL, ASHRAM_DATA } = process.env;
// Missing on Vercel until DATABASE_URL is set. The site still works without it
// and shows the text in content.js.
export const store = URL.canParse(DATABASE_URL)
  ? database(DATABASE_URL)
  : VERCEL
    ? undefined
    : disk(ASHRAM_DATA);
