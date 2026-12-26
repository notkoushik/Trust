// Keeps everything the admin saves. On Vercel that is a private Blob store
// connected to the project. Anywhere else it is a folder on disk.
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

// Thrown when a file changed since it was read, so nobody's work is overwritten
export class Conflict extends Error {}

function disk(root) {
  const at = (name) => join(root, ...name.split("/"));
  const tag = (data) => createHash("sha256").update(data).digest("hex");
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

function cloud() {
  const access = "private";
  const sdk = import("@vercel/blob");
  return {
    // `recent` allows a copy up to a minute old, which costs nothing to read
    async read(name, recent = false) {
      const { get } = await sdk;
      const found = await get(name, { access, useCache: recent });
      if (found?.statusCode !== 200) return null;
      return {
        data: Buffer.from(await new Response(found.stream).arrayBuffer()),
        // Compression on the way marks the tag as weak, which a write refuses
        etag: found.blob.etag.replace(/^W\//, ""),
      };
    },
    async write(name, data, etag) {
      const { put, BlobPreconditionFailedError } = await sdk;
      try {
        await put(name, data, {
          access,
          contentType: name.endsWith(".webp")
            ? "image/webp"
            : "application/json",
          ...(etag ? { ifMatch: etag, allowOverwrite: true } : {}),
        });
      } catch (error) {
        if (
          error instanceof BlobPreconditionFailedError ||
          (!etag && (await this.read(name)))
        )
          throw new Conflict();
        throw error;
      }
    },
    async list(folder) {
      const { list } = await sdk;
      const found = [];
      let cursor;
      do {
        const page = await list({ prefix: folder + "/", cursor });
        found.push(...page.blobs);
        cursor = page.cursor;
      } while (cursor);
      return found.map(({ pathname, uploadedAt }) => ({
        name: pathname.slice(folder.length + 1),
        date: uploadedAt,
      }));
    },
    async remove(names) {
      const { del } = await sdk;
      await del(names);
    },
  };
}

const { BLOB_STORE_ID, BLOB_READ_WRITE_TOKEN, VERCEL, ASHRAM_DATA } =
  process.env;
// Missing on Vercel until a store is connected. The site still works without it
// and shows the text in content.js.
export const store =
  BLOB_STORE_ID || BLOB_READ_WRITE_TOKEN
    ? cloud()
    : VERCEL
      ? undefined
      : disk(ASHRAM_DATA);
