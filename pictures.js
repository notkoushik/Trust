// Makes smaller copies of a picture, so that a phone never downloads artwork
// sized for a desktop. Used by the build for the site's own pictures and by the
// server for uploads.
import sharp from "sharp";

const widths = [224, 480, 800, 1280, 2560];

// `save` stores one copy and returns its address
export async function resize(input, save) {
  const { width, height } = (await sharp(input).metadata()).autoOrient;
  const files = await Promise.all(
    [...new Set(widths.map((w) => Math.min(w, width)))].map(async (w) => {
      const copy = await sharp(input)
        .autoOrient()
        .resize(w)
        .webp({ quality: 74, smartSubsample: true })
        .toBuffer();
      return [save(w, copy), w];
    }),
  );
  return { width, height, files };
}
