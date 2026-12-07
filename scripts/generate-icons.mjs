// Genera le icone PNG della PWA da public/icon.svg: `node scripts/generate-icons.mjs`
import sharp from "sharp";
import { mkdir, readFile } from "node:fs/promises";

const svg = await readFile("public/icon.svg");
await mkdir("public/icons", { recursive: true });

const square = (size) =>
  sharp(svg, { density: 384 }).resize(size, size).png();

// Le icone iOS non supportano trasparenza/angoli: sfondo pieno, iOS arrotonda da solo.
const fullBleed = async (size, inset) =>
  sharp({ create: { width: size, height: size, channels: 4, background: "#1c1917" } })
    .composite([
      {
        input: await sharp(svg, { density: 384 })
          .resize(Math.round(size * (1 - inset * 2)))
          .png()
          .toBuffer(),
        gravity: "center",
      },
    ])
    .png();

await square(192).toFile("public/icons/icon-192.png");
await square(512).toFile("public/icons/icon-512.png");
await (await fullBleed(512, 0.1)).toFile("public/icons/icon-maskable-512.png");
await (await fullBleed(180, 0)).toFile("public/icons/apple-touch-icon.png");
console.log("Icone generate in public/icons");
