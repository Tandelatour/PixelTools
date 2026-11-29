/**
 * Piskel service worker. scripts/service-worker.js fills in the cache name and
 * the file list, and writes the result to dest/prod/sw.js.
 */

const CACHE_NAME = "@@cacheName";
const FILES = "@@files";
const INDEX = "index.html";
// Past this delay, an offline-capable start beats waiting for a slow network.
const NETWORK_TIMEOUT = 3000;
// Files shared to the installed app wait here until the editor reads them.
// Keep in sync with SHARE_TARGET_CACHE in src/js/service/PwaService.ts.
const SHARE_TARGET_CACHE = "share-target-files";
const SHARE_TARGET_PATH = "share-target";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("piskel-") && name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method === "POST" &&
    url.origin === self.location.origin &&
    url.pathname.endsWith("/" + SHARE_TARGET_PATH)
  ) {
    event.respondWith(receiveSharedFiles(request));
    return;
  }
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

/**
 * The share target of the manifest posts the shared files here. They are
 * stored for the editor, which opens with ?share-target and reads them.
 */
async function receiveSharedFiles(request) {
  try {
    const data = await request.formData();
    const cache = await caches.open(SHARE_TARGET_CACHE);
    let index = 0;
    for (const file of data.getAll("files")) {
      if (typeof file === "string") {
        continue;
      }
      const key =
        "./shared-file-" +
        index++ +
        "?name=" +
        encodeURIComponent(file.name || "shared-file");
      await cache.put(
        key,
        new Response(file, {
          headers: { "Content-Type": file.type || "application/octet-stream" }
        })
      );
    }
  } catch (_error) {
    // Open the editor anyway, without the files.
  }
  return Response.redirect("./?share-target", 303);
}

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await withTimeout(fetch(request), NETWORK_TIMEOUT);
    if (response.ok) {
      await cache.put(INDEX, response.clone());
    }
    return response;
  } catch (_error) {
    const cached = await cache.match(INDEX);
    return cached || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}

function withTimeout(promise, delay) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), delay);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
