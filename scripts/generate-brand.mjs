// Genera icone PWA e immagini ottimizzate da design/brand/: `node scripts/generate-brand.mjs`
//
// Sorgenti (immagini originali, non servite al browser):
//   design/brand/logo.jpeg                      logo quadrato su sfondo scuro (simbolo al centro)
//   design/brand/login-bg-{desktop,mobile}[-dark].jpeg   sfondi della pagina di login
//   design/brand/logo-login.jpeg  (opzionale)    specchio con la scritta sul vetro
//   design/brand/logo-header.jpeg (opzionale)    specchio + scritta a lato, su fondo uniforme
import sharp from "sharp";
import { existsSync } from "node:fs";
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
async function logoMark(src = logo, background = "radial") {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, cx = W / 2, cy = H / 2;
  const R = Math.ceil(Math.hypot(cx, cy)) + 1;
  // "radial": fondo con vignettatura, misurato nelle fasce laterali (logo quadrato centrato)
  // "flat": fondo uniforme, misurato su una cornice sottile lungo i bordi (logo orizzontale)
  const isBackground =
    background === "radial"
      ? (x) => x < W * 0.23 || x > W * 0.77
      : (x, y) => x < W * 0.02 || x > W * 0.98 || y < H * 0.04 || y > H * 0.96;
  const sum = new Float64Array(R * 3), cnt = new Float64Array(R);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!isBackground(x, y)) continue;
      const r = Math.round(Math.hypot(x - cx, y - cy)), i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) sum[r * 3 + c] += data[i + c];
      cnt[r]++;
    }
  if (background === "flat") {
    // Fondo uniforme: un solo colore medio per tutti i raggi
    const total = cnt.reduce((a, b) => a + b, 0);
    const avg = [0, 1, 2].map((c) => sum.filter((_, i) => i % 3 === c).reduce((a, b) => a + b, 0) / total);
    sum.fill(0);
    cnt.fill(0);
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < 3; c++) sum[r * 3 + c] = avg[c] * 100;
      cnt[r] = 100;
    }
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
      // Distanza di colore dal fondo (non solo di luminosità): così anche dettagli scuri ma
      // colorati, come una scritta bordeaux sul vetro, restano pieni.
      const dist = Math.hypot(data[i] - b[0], data[i + 1] - b[1], data[i + 2] - b[2]) / Math.sqrt(3);
      let a = lum >= blum - 2 ? Math.max(0, Math.min(1, (dist - 10) / 34)) : 0;
      a = a * a * (3 - 2 * a);
      if (a > 0.02) {
        for (let c = 0; c < 3; c++)
          out[o + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - b[c] * (1 - a)) / a)));
        out[o + 3] = Math.round(a * 255);
      } else if (lum < blum - 6) {
        out[o + 3] = Math.round(Math.min(0.22, (blum - lum - 6) / 40) * 255); // ombra
      }
    }
  // Zone chiuse dentro il simbolo (non raggiungibili dal bordo senza attraversare parti piene)
  // e diverse dal fondo, come una scritta scura sul vetro: diventano piene, col colore originale.
  // Gli spazi vuoti chiusi (fondo tra cornice e supporto) restano trasparenti.
  const solid = (p) => out[p * 4 + 3] > 230;
  const label = new Int32Array(W * H).fill(-1); // -1 non visitato, 0 esterno, >0 zona chiusa
  const queue = new Int32Array(W * H);
  const flood = (start, id) => {
    let head = 0, tail = 0, n = 0, distSum = 0;
    queue[tail++] = start;
    label[start] = id;
    while (head < tail) {
      const p = queue[head++], x = p % W, y = (p / W) | 0;
      if (id > 0) {
        const b = profile[Math.round(Math.hypot(x - cx, y - cy))], i = p * 3;
        distSum += Math.hypot(data[i] - b[0], data[i + 1] - b[1], data[i + 2] - b[2]) / Math.sqrt(3);
        n++;
      }
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1])
        if (q >= 0 && label[q] === -1 && !solid(q)) {
          label[q] = id;
          queue[tail++] = q;
        }
    }
    return { members: queue.slice(0, tail), mean: n ? distSum / n : 0 };
  };
  for (let x = 0; x < W; x++)
    for (const p of [x, (H - 1) * W + x]) if (label[p] === -1 && !solid(p)) flood(p, 0);
  for (let y = 0; y < H; y++)
    for (const p of [y * W, y * W + W - 1]) if (label[p] === -1 && !solid(p)) flood(p, 0);
  let nextId = 1;
  for (let p = 0; p < W * H; p++) {
    if (label[p] !== -1 || solid(p)) continue;
    const { members, mean } = flood(p, nextId++);
    if (mean < 18) continue;
    for (const q of members) {
      for (let c = 0; c < 3; c++) out[q * 4 + c] = data[q * 3 + c];
      out[q * 4 + 3] = 255;
    }
  }

  // Ritaglio al contenuto (ignorando l'ombra più leggera e il rumore del fondo), con un margine
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (out[(y * W + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const m = Math.round(Math.max(W, H) * 0.01);
  x0 = Math.max(0, x0 - m);
  y0 = Math.max(0, y0 - m);
  x1 = Math.min(W - 1, x1 + m);
  y1 = Math.min(H - 1, y1 + m);
  return sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .png()
    .toBuffer();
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

// Loghi opzionali (se presenti in design/brand)
if (existsSync(`${SRC}/logo-login.jpeg`)) {
  // Specchio con la scritta sul vetro, per la pagina di accesso
  await sharp(await logoMark(`${SRC}/logo-login.jpeg`, "radial"))
    .resize({ height: 640 })
    .webp({ quality: 88, alphaQuality: 90 })
    .toFile("public/brand/logo-login.webp");
}
if (existsSync(`${SRC}/logo-header.jpeg`)) {
  // Specchio + scritta a lato, per la barra in alto dell'app. Nell'immagine lo specchio è
  // molto più alto della scritta: si separano (prima colonna vuota tra i due) e lo specchio
  // viene rimpicciolito all'altezza della scritta, che resta alla sua risoluzione originale.
  const mark = await logoMark(`${SRC}/logo-header.jpeg`, "flat");
  const { data: px, info: mi } = await sharp(mark).raw().toBuffer({ resolveWithObject: true });
  const colEmpty = (x) => {
    for (let y = 0; y < mi.height; y++) if (px[(y * mi.width + x) * 4 + 3] > 40) return false;
    return true;
  };
  let split = Math.round(mi.width * 0.25);
  while (split < mi.width && !colEmpty(split)) split++;
  const part = (left, width) =>
    sharp(mark)
      .extract({ left, top: 0, width, height: mi.height })
      .png()
      .toBuffer()
      .then((b) => sharp(b).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true }));
  const text = await part(split, mi.width - split);
  const H = text.info.height;
  const mirror = await sharp((await part(0, split)).data)
    .resize({ height: H })
    .png()
    .toBuffer({ resolveWithObject: true });
  const gap = Math.round(H * 0.16);
  // Due varianti: scritta dorata (tema scuro) e bronzo scuro, più leggibile sul fondo chiaro
  const variants = [
    ["public/brand/logo-header.webp", text.data],
    [
      "public/brand/logo-header-light.webp",
      await sharp(text.data).modulate({ brightness: 0.5, saturation: 1.15 }).png().toBuffer(),
    ],
  ];
  for (const [file, textData] of variants) {
    const combined = await sharp({
      create: {
        width: mirror.info.width + gap + text.info.width,
        height: H,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        { input: mirror.data, left: 0, top: 0 },
        { input: textData, left: mirror.info.width + gap, top: 0 },
      ])
      .png()
      .toBuffer();
    // Almeno 120 px di altezza: nitido fino a 40 px di altezza su schermi 3x
    await sharp(combined)
      .resize({ height: Math.max(H, 120) })
      .webp({ quality: 92, alphaQuality: 95 })
      .toFile(file);
  }
}

// Sfondi del login
for (const name of ["login-bg-desktop", "login-bg-desktop-dark", "login-bg-mobile", "login-bg-mobile-dark"]) {
  await sharp(`${SRC}/${name}.jpeg`).webp({ quality: 78 }).toFile(`public/brand/${name}.webp`);
}

console.log("Icone e immagini generate in public/icons e public/brand");
