// Service worker di Mirror Mirror (Fase 5): installabilità, uso offline, notifiche push.
//
// Offline:
//  - pagine: prima la rete, poi l'ultima copia salvata (o la pagina "Sei offline");
//  - file statici di Next e immagini del marchio: dalla cache;
//  - foto dei capi (URL firmati di Supabase, che cambiano token): salvate per percorso,
//    così restano visibili anche quando il link firmato è scaduto.
// All'uscita dall'account la pagina chiede di svuotare pagine e foto ({ type: "clear" }).

const VERSION = "v2";
const STATIC = `mm-static-${VERSION}`;
const PAGES = `mm-pages-${VERSION}`;
const IMAGES = `mm-images-${VERSION}`;
const KEEP = [STATIC, PAGES, IMAGES];
const MAX_PAGES = 60;
const MAX_IMAGES = 600;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png", "/brand/logo-login.webp"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Tiene in cache al massimo `max` voci, togliendo le più vecchie. */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, key = request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(key, response.clone());
  return response;
}

/**
 * Le <img> chiedono le foto senza CORS e la risposta sarebbe "opaca" (non leggibile, e
 * pesantissima per la quota di spazio). Il service worker la richiede invece in CORS,
 * che lo storage di Supabase consente, così può salvarla.
 */
async function storageImage(request, url) {
  const key = url.origin + url.pathname;
  const cache = await caches.open(IMAGES);
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const response = await fetch(url.href, { mode: "cors", credentials: "omit" });
    if (response.ok) {
      await cache.put(key, response.clone());
      trim(IMAGES, MAX_IMAGES);
    }
    return response;
  } catch {
    return fetch(request);
  }
}

async function page(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    // Non si salvano i reindirizzamenti (es. verso il login) né gli errori
    if (response.ok && !response.redirected && response.type === "basic") {
      await cache.put(request.url, response.clone());
      trim(PAGES, MAX_PAGES);
    }
    return response;
  } catch {
    return (await cache.match(request.url)) || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/_next/static/")) {
      event.respondWith(cacheFirst(request, STATIC));
    } else if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/")) {
      event.respondWith(cacheFirst(request, STATIC));
    } else if (request.mode === "navigate") {
      event.respondWith(page(request));
    }
    return;
  }

  // Foto dei capi: la chiave è il percorso, senza il token che cambia a ogni firma
  if (url.pathname.includes("/storage/v1/object/sign/")) {
    event.respondWith(storageImage(request, url));
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "clear") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]));
  }
});

/* ── Notifiche push ──────────────────────────────────────────────────────── */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Mirror Mirror", {
      body: data.body || "",
      tag: data.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/favicon-48.png",
      lang: "it",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) return open.navigate(target).then((c) => (c || open).focus());
      return self.clients.openWindow(target);
    }),
  );
});
