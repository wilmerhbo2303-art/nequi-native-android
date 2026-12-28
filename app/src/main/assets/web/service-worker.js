const CACHE_NAME = "nequi-pwa-shell-v155";
const SHELL_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/notification-badge.png",
  "/notification-icon-breb.png",
  "/assets/launch-presentation.css?v=launch-22",
  "/assets/launch-presentation.js?v=launch-22",
  "/assets/launch-logo-video.png?v=launch-22",
  "/assets/launch-legal-vertical.svg?v=launch-22",
  "/assets/launch-fogafin.svg?v=launch-22",
  "/assets/receipt-ready.mp3?v=receipt-ready-1",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("nequi-pwa-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let targetPath = event.notification.data?.url;
  if (typeof targetPath !== "string" || !targetPath.startsWith("/") || targetPath.startsWith("//")) {
    targetPath = "/inicio";
  }
  const targetUrl = new URL(targetPath, self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find((entry) => new URL(entry.url).origin === self.location.origin);
      if (client) {
        if (typeof client.navigate === "function") await client.navigate(targetUrl.href);
        return client.focus();
      }
      return self.clients.openWindow(targetUrl.href);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/")) return;
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")
      || url.pathname === "/panel-admin" || url.pathname.startsWith("/panel-admin/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/index.html"))),
    );
    return;
  }

  if (["/assets/app-entry.js", "/assets/pwa-enhancements.js", "/assets/key-recipient-bank.mjs", "/assets/qr-scan-bridge.js", "/assets/reference-layout.css", "/assets/send-options-reference.css", "/assets/launch-presentation.js", "/assets/launch-presentation.css"].includes(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(request)) || Response.error()),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
        return response;
      });
    }),
  );
});
