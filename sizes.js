// The copies kept of every picture, by width
export const widths = [224, 480, 800, 1280, 2560];

// Describes a picture: its size and the address of each copy. The site's own
// pictures are listed by the build. An upload carries its size in its name, as
// in /uploads/3f9a-1600x1200.webp, with copies at /uploads/3f9a-1600x1200-480.webp
export function describe(image, pictures) {
  if (pictures[image]) return pictures[image];
  const [, w, h] = /^\/uploads\/\w+-(\d+)x(\d+)\.webp$/.exec(image) ?? [];
  if (!w) return;
  const smaller = widths.filter((width) => width < w);
  return {
    width: Number(w),
    height: Number(h),
    files: [
      ...smaller.map((width) => [
        image.replace(".webp", `-${width}.webp`),
        width,
      ]),
      [image, Number(w)],
    ],
  };
}
