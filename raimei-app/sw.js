const CACHE_NAME = "raimei-shell-v39";
const CACHEABLE_CDN_HOSTS = new Set(["www.gstatic.com", "cdnjs.cloudflare.com", "esm.run", "cdn.jsdelivr.net"]);
const SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icon.svg",
  "./gateway-config.js",
  "./firebase-config.js",
  "./src/app.js",
  "./src/chat-gateway.js",
  "./src/assistant-presentation.js",
  "./src/legacy-auth.js",
  "./src/admin-compat.js",
  "./src/admin-site.js",
  "./src/firebase.js",
  "./src/auth.js",
  "./src/validation.js",
  "./src/club-admin.js",
  "./src/conversation-schema.js",
  "./src/conversations.js",
  "./src/memory-schema.js",
  "./src/memory-suppression-schema.js",
  "./src/memory-suppressions.js",
  "./src/memories.js",
  "./src/mode-commands.js",
  "./src/access-policy.js",
  "./src/knowledge-search.js",
  "./src/club-knowledge-schema.js",
  "./src/club-knowledge.js",
  "./src/club-history-schema.js",
  "./src/club-history.js",
  "./src/announcement-schema.js",
  "./src/announcements.js",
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
  "./src/pdf-visual.js",
  "./src/local-ai-runtime.js",
  "./src/local-ai-schema.js",
  "./src/local-vision-runtime.js",
  "./src/local-vision-schema.js",
  "./src/local-pdf-library.js",
  "./src/pdf-visual-schema.js",
  "./src/backup-crypto.js",
  "./src/backup-schema.js",
  "./src/backup-snapshot-integrity.js",
  "./src/personal-backup.js",
  "./src/backup-vault.js",
  "./src/backup-vault-schema.js",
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

  // Cache only static JavaScript modules from explicitly trusted public CDNs.
  // Firebase REST APIs and all user-data endpoints remain network-only.
  if (url.origin !== self.location.origin) {
    const isTrustedScript = CACHEABLE_CDN_HOSTS.has(url.hostname) &&
      (request.destination === "script" || /\.(js|mjs)$/.test(url.pathname));
    if (!isTrustedScript) return;
    if (url.hostname === "esm.run" &&
        !url.pathname.startsWith("/@mlc-ai/web-llm@0.2.89")) return;
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "cors") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    })());
    return;
  }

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
