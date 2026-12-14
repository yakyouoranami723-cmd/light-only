const CACHE_NAME = "raimei-shell-v1";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icon.svg",
  "./src/app.js",
  "./src/firebase.js",
  "./src/auth.js",
  "./src/validation.js",
  "./src/club-admin.js",
  "./src/conversation-schema.js",
  "./src/conversations.js",
  "./src/memory-schema.js",
  "./src/memories.js",
  "./src/mode-commands.js",
  "./src/access-policy.js",
  "./src/club-knowledge-schema.js",
  "./src/club-knowledge.js",
  "./src/announcement-schema.js",
  "./src/announcements.js",
  "./src/timetable-schema.js",
  "./src/timetable.js",
  "./src/notifications.js",
  "./src/band-schema.js",
  "./src/bands.js",
  "./src/equipment-schema.js",
  "./src/equipment.js",
  "./src/trouble-schema.js",
  "./src/troubles.js",
  "./src/event-schema.js",
  "./src/events.js",
  "./src/band-knowledge-schema.js",
  "./src/band-knowledge.js",
  "./src/pdf-schema.js",
  "./src/pdf-documents.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("raimei-shell-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        cache.put("./index.html", response.clone());
        return response;
      } catch {
        return (await caches.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.endsWith(".js") || url.pathname.endsWith(".css") ||
      url.pathname.endsWith(".svg") || url.pathname.endsWith(".webmanifest")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    })());
  }
});
