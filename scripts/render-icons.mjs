// Renders every launcher and PWA icon from public/icon.svg (`bun run icons`). The results are
// committed; run it again after changing the SVG.
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("public/icon.svg", "utf8");
const without = (id) =>
  id === "bg"
    ? svg.replace(/<rect id="bg"[^>]*>/, "")
    : svg.replace(/<g id="fg"[\s\S]*<\/g>\s*(?=<\/svg>)/, "");
const foreground = without("bg");
// Themed icons use only the shape, so everything becomes white.
const monochrome = foreground
  .replace(/stroke="#[0-9a-f]+"/g, 'stroke="#fff"')
  .replace(/fill="#8a4a28"/, 'fill="none"')
  .replace(/fill="#ffd9a0"/, 'fill="#fff"');
const png = (source, size, file) =>
  sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toFile(file);

await png(svg, 192, "public/pwa-192.png");
await png(svg, 512, "public/pwa-512.png");
const RES = "android/app/src/main/res";
for (const [name, scale] of Object.entries({
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
})) {
  const dir = `${RES}/mipmap-${name}`;
  await mkdir(dir, { recursive: true });
  const layer = 108 * scale;
  const legacy = 48 * scale;
  await png(without("fg"), layer, `${dir}/ic_launcher_background.png`);
  await png(foreground, layer, `${dir}/ic_launcher_foreground.png`);
  await png(monochrome, layer, `${dir}/ic_launcher_monochrome.png`);
  for (const [file, radius] of [
    ["ic_launcher", legacy * 0.2],
    ["ic_launcher_round", legacy / 2],
  ]) {
    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${legacy}" height="${legacy}"><rect width="${legacy}" height="${legacy}" rx="${radius}"/></svg>`,
    );
    const square = await sharp(Buffer.from(svg), { density: 300 })
      .resize(legacy, legacy)
      .png()
      .toBuffer();
    await sharp(square)
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toFile(`${dir}/${file}.png`);
  }
}
console.log("Icons rendered");
