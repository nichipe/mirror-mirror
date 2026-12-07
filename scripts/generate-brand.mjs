// Genera icone PWA e immagini ottimizzate da design/brand/: `node scripts/generate-brand.mjs`
//
// Sorgenti (immagini originali, non servite al browser):
//   design/brand/logo.jpeg                      logo quadrato su sfondo scuro (simbolo al centro)
//   design/brand/login-bg-{desktop,mobile}[-dark].jpeg   sfondi della pagina di login
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const SRC = "design/brand";
await mkdir("public/icons", { recursive: true });
await mkdir("public/brand", { recursive: true });

const logo = `${SRC}/logo.jpeg`;

/**
 * Logo ridimensionato a `size`. zoom > 1 ritaglia al centro (simbolo più grande),
 * zoom < 1 aggiunge margine con il colore di sfondo del logo (per le icone "maskable").
 */
async function logoBuffer(size, zoom = 1) {
  const meta = await sharp(logo).metadata();
  if (zoom >= 1) {
    const crop = Math.round(meta.width / zoom);
    const offset = Math.round((meta.width - crop) / 2);
    return sharp(logo)
      .extract({ left: offset, top: offset, width: crop, height: crop })
      .resize(size, size)
      .png()
      .toBuffer();
  }
  // Colore di sfondo preso dall'angolo in alto a sinistra
  const { data } = await sharp(logo).extract({ left: 4, top: 4, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  const background = { r: data[0], g: data[1], b: data[2], alpha: 1 };
  const pad = Math.round((meta.width / zoom - meta.width) / 2);
  const padded = await sharp(logo).extend({ top: pad, bottom: pad, left: pad, right: pad, background }).png().toBuffer();
  return sharp(padded).resize(size, size).png().toBuffer();
}

/** Angoli arrotondati (per icone "any" e favicon, che non vengono mascherate dal sistema). */
async function rounded(size, zoom) {
  const r = Math.round(size * 0.22);
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" fill="#fff"/></svg>`,
  );
  return sharp(await logoBuffer(size, zoom))
    .composite([{ input: mask, blend: "dest-in" }])
    .png();
}

// Icone dell'app
await (await rounded(192, 1.15)).toFile("public/icons/icon-192.png");
await (await rounded(512, 1.15)).toFile("public/icons/icon-512.png");
await (await rounded(48, 1.2)).toFile("public/icons/favicon-48.png");
// Maskable e iOS: quadrate a pieno campo, il sistema applica la sua forma.
await sharp(await logoBuffer(512, 0.85)).toFile("public/icons/icon-maskable-512.png");
await sharp(await logoBuffer(180, 1.15)).toFile("public/icons/apple-touch-icon.png");
// Logo per l'interfaccia
await sharp(await logoBuffer(384, 1.15)).webp({ quality: 88 }).toFile("public/brand/logo.webp");

// Sfondi del login
for (const name of ["login-bg-desktop", "login-bg-desktop-dark", "login-bg-mobile", "login-bg-mobile-dark"]) {
  await sharp(`${SRC}/${name}.jpeg`).webp({ quality: 78 }).toFile(`public/brand/${name}.webp`);
}

console.log("Icone e immagini generate in public/icons e public/brand");
