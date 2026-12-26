// Stands in for Vercel Blob in test.mjs: answers the requests that
// @vercel/blob makes, following Vercel's documentation
import { createHash } from "node:crypto";

const files = new Map();
const real = globalThis.fetch;
const reply = (body, status = 200, headers) =>
  new Response(body, { status, headers });
const refuse = (code, message) =>
  Response.json({ error: { code, message } }, { status: 400 });

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input.url ?? input);
  const headers = new Headers(init.headers);
  if (url.hostname.endsWith(".private.blob.vercel-storage.com")) {
    if (!headers.get("authorization")) return reply("", 403);
    const file = files.get(decodeURIComponent(url.pathname.slice(1)));
    if (!file) return reply("", 404);
    return reply(file.data, 200, {
      etag: "W/" + file.etag,
      "content-type": file.type,
    });
  }
  if (url.hostname !== "vercel.com") return real(input, init);
  if (init.method === "PUT") {
    const name = url.searchParams.get("pathname");
    const known = files.get(name),
      expected = headers.get("x-if-match");
    if (headers.get("x-vercel-blob-access") !== "private")
      return refuse("bad_request", "Wrong access");
    if (expected && expected !== known?.etag)
      return refuse("precondition_failed");
    if (known && headers.get("x-allow-overwrite") !== "1")
      return refuse("bad_request", "This blob already exists");
    const data = Buffer.from(await new Response(init.body).arrayBuffer());
    // What a Vercel function may receive, so it is also the most it can store
    if (data.length > 4500000) return refuse("bad_request", "Too large");
    const etag = `"${createHash("md5").update(data).digest("hex")}"`;
    const type = headers.get("x-content-type");
    files.set(name, { data, etag, type, date: new Date() });
    return Response.json({ pathname: name, etag, contentType: type });
  }
  if (url.pathname.endsWith("/delete")) {
    for (const name of JSON.parse(init.body).urls) files.delete(name);
    return Response.json({});
  }
  const prefix = url.searchParams.get("prefix");
  return Response.json({
    hasMore: false,
    blobs: [...files]
      .filter(([name]) => name.startsWith(prefix))
      .map(([pathname, { date }]) => ({ pathname, uploadedAt: date })),
  });
};
