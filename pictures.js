// Makes smaller copies of a picture, so that a phone never downloads artwork
// sized for a desktop. Used by the build for the site's own pictures and by the
// admin for uploads.
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { describe, widths } from "./sizes.js";

const copy = (image, width) =>
  image
    .clone()
    .resize(width)
    .webp({ quality: 74, smartSubsample: true })
    .toBuffer();

// `save` stores one copy and returns its address
export async function resize(input, save) {
  const image = sharp(input).autoOrient();
  const { width, height } = (await sharp(input).metadata()).autoOrient;
  const files = await Promise.all(
    [...new Set(widths.map((w) => Math.min(w, width)))].map(async (w) => [
      save(w, await copy(image, w)),
      w,
    ]),
  );
  return { width, height, files };
}

// Turns an uploaded photo into its address and the files to store for it
export async function intake(body) {
  const image = sharp(body, { limitInputPixels: 50000000 });
  const { format } = await image.metadata();
  if (!["png", "jpeg", "webp", "avif", "heif"].includes(format))
    throw Error("Unsupported picture");
  // Decoded once, upright and no larger than any screen needs
  const { data, info } = await image
    .autoOrient()
    .resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const upright = sharp(data, { raw: { width, height, channels } });
  const path = `/uploads/${randomBytes(10).toString("hex")}-${width}x${height}.webp`;
  const files = await Promise.all(
    describe(path, {}).files.map(async ([name, w]) => [
      name,
      await copy(upright, w),
    ]),
  );
  return { path, files };
}
