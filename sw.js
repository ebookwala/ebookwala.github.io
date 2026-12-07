// ebookwala service worker — caches only the small static app shell
// (HTML/CSS/JS/icons) for faster repeat loads and basic offline support.
// It deliberately never caches PDFs, books.json, or any Firebase/Razorpay
// request: those must always be fresh (purchases, entitlements, catalog
// updates) and PDFs are far too large to keep in the Cache Storage quota.
const CACHE_NAME = "ebookwala-shell-v2";
const SHELL_FILES = [
  "/index.html",
  "/style.css?v=6",
  "/app.js?v=6",
  "/auth.js?v=6",
  "/subscription.js?v=6",
  "/chatbot.js?v=1",
  "/manifest.json",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

function isShellAsset(url) {
  return (
    url.origin === self.location.origin &&
    (/\.(css|js|png|ico|svg|woff2?)(\?.*)?$/.test(url.pathname) || url.pathname === "/" )
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept PDFs, the live catalog, or any cross-origin call
  // (Firebase, Razorpay, Google Analytics/AdSense, etc.) — always network.
  if (/\.pdf(\?.*)?$/.test(url.pathname) || url.pathname.endsWith("books.json")) return;
  if (url.origin !== self.location.origin) return;

  // HTML pages: network-first, so new books/content show immediately;
  // fall back to cache only when fully offline.
  if (req.mode === "navigate" || req.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/index.html")))
    );
    return;
  }

  // Static shell assets: cache-first (they're already version-tagged with
  // ?v=, so a deploy that bumps the query string naturally busts this).
  if (isShellAsset(url)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          })
      )
    );
  }
});
