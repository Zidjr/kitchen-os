import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const BASE_PATH = "/kitchen-os/";

function collectPublicUrls(dir: string, rootDir: string, urls: string[] = []): string[] {
  if (!fs.existsSync(dir)) {
    return urls;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectPublicUrls(fullPath, rootDir, urls);
      continue;
    }
    const rel = path.relative(rootDir, fullPath).replace(/\\/g, "/");
    if (rel === "sw.js") {
      continue;
    }
    urls.push(`${BASE_PATH}${rel}`);
  }
  return urls;
}

function hashStringsFnv1a(items: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const item of items) {
    for (let i = 0; i < item.length; i += 1) {
      hash ^= item.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function buildServiceWorkerSource(cacheName: string, precacheUrls: readonly string[]): string {
  const uniqueUrls = [...new Set([BASE_PATH, `${BASE_PATH}index.html`, ...precacheUrls])].sort();
  return `const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(uniqueUrls, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("kitchen-os-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Let online browser navigation and asset pipelines run natively; serve precached
  // app shell and fonts instantaneously whenever connectivity drops offline.
  if (self.navigator.onLine) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      caches.match(${JSON.stringify(`${BASE_PATH}index.html`)}).then((cached) => cached ?? fetch(request)),
    );
    return;
  }

  event.respondWith(
    caches.match(url.pathname).then((cachedPath) => {
      if (cachedPath) {
        return cachedPath;
      }
      return caches.match(request).then((cachedReq) => cachedReq ?? fetch(request));
    }),
  );
});
`;
}

function kitchenOsOfflinePwaPlugin(): Plugin {
  const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "dist");
  return {
    name: "kitchen-os-offline-pwa",
    apply: "build",
    closeBundle() {
      if (!fs.existsSync(distDir)) {
        return;
      }
      const urls = collectPublicUrls(distDir, distDir).sort();
      const cacheName = `kitchen-os-${hashStringsFnv1a(urls)}`;
      const swSource = buildServiceWorkerSource(cacheName, urls);
      fs.writeFileSync(path.join(distDir, "sw.js"), swSource, "utf8");
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [react(), kitchenOsOfflinePwaPlugin()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
