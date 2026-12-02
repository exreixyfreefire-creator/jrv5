/**
 * EXECUTORS JR — PWA Service Worker (v3)
 * Caches core app shell & Bena Topup Store icons for fast loading & PWABuilder installability
 * while keeping Google Sheets, Google Auth & Free Fire Verify APIs strictly network-only.
 */

const CACHE_NAME = "exjr-pwa-v3";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./css/bena-store.css",
  "./js/default-data.js",
  "./js/sync-engine.js",
  "./js/bg-effects.js",
  "./js/bena-store.js",
  "./js/app.js",
  "./assets/logo.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/store/diamonds.png",
  "./assets/store/weekly-lite.png",
  "./assets/store/weekly.png",
  "./assets/store/weekly-max.png",
  "./assets/store/monthly.png",
  "./assets/store/vip-max.png",
  "./assets/store/levelup-6.png",
  "./assets/store/levelup-10.png",
  "./assets/store/levelup-15.png",
  "./assets/store/levelup-20.png",
  "./assets/store/levelup-25.png",
  "./assets/store/levelup-30.png"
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

  // Never cache Google Apps Script, Google OAuth, Free Fire Verify APIs, or /api/ calls
  if (
    url.hostname.includes("script.google.com") ||
    url.hostname.includes("script.googleusercontent.com") ||
    url.hostname.includes("accounts.google.com") ||
    url.hostname.includes("onrender.com") ||
    url.hostname.includes("vercel.app") ||
    url.pathname.includes("/api/")
  ) {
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
      .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
  );
});
