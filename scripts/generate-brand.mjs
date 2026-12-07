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

/**
 * Scontorna il simbolo dal fondo scuro del logo. Il fondo ha una vignettatura, quindi
 * se ne stima la luminosità in funzione della distanza dal centro (misurata ai lati,
 * fuori dal simbolo); i pixel più chiari del fondo diventano opachi, con i colori dei
 * bordi "ripuliti" dal fondo; quelli più scuri diventano un'ombra morbida.
 */
async function logoMark() {
  const { data, info } = await sharp(logo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, cx = W / 2, cy = H / 2;
  const R = Math.ceil(Math.hypot(cx, cy)) + 1;
  const side = (x) => x < W * 0.23 || x > W * 0.77; // fasce laterali: solo fondo
  const sum = new Float64Array(R * 3), cnt = new Float64Array(R);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!side(x)) continue;
      const r = Math.round(Math.hypot(x - cx, y - cy)), i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) sum[r * 3 + c] += data[i + c];
      cnt[r]++;
    }
  const profile = [];
  let last = null;
  for (let r = 0; r < R; r++) {
    if (cnt[r] > 20) last = [0, 1, 2].map((c) => sum[r * 3 + c] / cnt[r]);
    profile[r] = last;
  }
  const firstKnown = profile.find(Boolean);
  for (let r = 0; r < R && !profile[r]; r++) profile[r] = firstKnown;

  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x, i = p * 3, o = p * 4;
      const b = profile[Math.round(Math.hypot(x - cx, y - cy))];
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      const blum = (b[0] + b[1] + b[2]) / 3;
      let a = Math.max(0, Math.min(1, (lum - blum - 10) / 34));
      a = a * a * (3 - 2 * a);
      if (a > 0.02) {
        for (let c = 0; c < 3; c++)
          out[o + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - b[c] * (1 - a)) / a)));
        out[o + 3] = Math.round(a * 255);
      } else if (lum < blum - 3) {
        out[o + 3] = Math.round(Math.min(0.22, (blum - lum) / 40) * 255); // ombra
      }
    }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toBuffer()
    .then((buf) => sharp(buf).trim({ threshold: 10 }).png().toBuffer());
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
// Logo per l'interfaccia: quadrato (con sfondo) e simbolo scontornato (trasparente)
await sharp(await logoBuffer(384, 1.15)).webp({ quality: 88 }).toFile("public/brand/logo.webp");
await sharp(await logoMark()).resize({ height: 480 }).webp({ quality: 88, alphaQuality: 90 }).toFile("public/brand/logo-mark.webp");

// Sfondi del login
for (const name of ["login-bg-desktop", "login-bg-desktop-dark", "login-bg-mobile", "login-bg-mobile-dark"]) {
  await sharp(`${SRC}/${name}.jpeg`).webp({ quality: 78 }).toFile(`public/brand/${name}.webp`);
}

console.log("Icone e immagini generate in public/icons e public/brand");
