/**
 * EXECUTORS JR — PWA Service Worker
 * Caches core app shell for fast loading & installability while keeping
 * Google Sheets / Backend API requests strictly network-first for live sync.
 */

const CACHE_NAME = "exjr-pwa-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/default-data.js",
  "./js/sync-engine.js",
  "./js/bg-effects.js",
  "./js/app.js",
  "./assets/logo.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never cache Google Apps Script or /api/ calls — always fetch live data
  if (url.hostname.includes("script.google.com") || url.pathname.includes("/api/")) {
    event.respondWith(fetch(req));
    return;
  }

  // Network-first for HTML/JS/CSS so updates on GitHub Pages appear promptly,
  // with cache fallback when offline.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
