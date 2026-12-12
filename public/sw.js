// Lets the opname and daftar belanja pages reopen without signal (features 004/005). Two rules only:
// network-first for /opname/ and /belanja pages, cache-first for hashed static assets. Everything else is untouched.
// shortcut: a cached opname page from an older deploy may call server actions that no longer exist;
// counts then stay queued until the page is reloaded online. Version the cache names if deploys become frequent.
const PAGES = "opname-pages";
const STATIC = "static";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate" && (url.pathname.startsWith("/opname/") || url.pathname.startsWith("/belanja"))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone(); // clone before the page consumes the body
            event.waitUntil(caches.open(PAGES).then((c) => c.put(req, copy)));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit ?? Response.error())),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ??
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              event.waitUntil(caches.open(STATIC).then((c) => c.put(req, copy)));
            }
            return res;
          }),
      ),
    );
  }
});
