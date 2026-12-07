// Service worker minimo (Fase 0): rende l'app installabile.
// Cache offline e notifiche push arriveranno nella Fase 5.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
