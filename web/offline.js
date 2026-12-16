// Offline shell for the browser demo.
//
// Every build gets its own cache, named after BUILD. The Pages workflow
// replaces the placeholder with a content hash of the whole demo
// (scripts/stamp-offline.mjs), so any change to any asset changes this file
// and the browser installs a new worker.
//
// Coherence rules:
// - install downloads the complete shell into a fresh cache, bypassing the HTTP
//   cache; one failed file fails the install and the previous build stays live.
// - a stamped build answers only from its own cache, so a page never mixes
//   files from two builds.
// - the new worker waits (no skipWaiting, no clients.claim) until every tab on
//   the old build is closed. Open tabs keep their build; the next load gets the
//   new one, and only then are older caches deleted.
const BUILD = "__BUILD__";
const stamped = !BUILD.startsWith("__");
const shell = [
    "index.html", "styles.css", "party.css",
    ...["main", "bridge", "dice", "dice3d", "elf3d", "game-store", "effects", "elf", "i18n", "look", "party", "party-motion", "prompt", "sticker"]
        .map(name => `js/${name}.js`),
    ...["logo", "garland", "sparkle", "santa"].map(name => `assets/deco/${name}.svg`),
    "vendor/three.min.js", "assets/party/elf.glb",
];
const prefix = `elfme-${self.registration.scope}#`;
const cacheName = prefix + BUILD;

async function download(cache, path) {
    const response = await fetch(path, {cache: "reload"});
    if (!response.ok) throw new Error(`Offline download failed: ${path}`);
    await cache.put(path, response.clone());
    return response;
}

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        await caches.delete(cacheName); // never resume a half-filled cache
        const cache = await caches.open(cacheName);
        try {
            const manifest = "assets/elf/manifest.json";
            const {slots} = await (await download(cache, manifest)).json();
            const files = Object.values(slots).flat().map(part => part.file).filter(Boolean);
            const paths = [...shell, ...new Set(files.map(file => `assets/elf/${file}`))];
            await Promise.all(paths.map(path => download(cache, path)));
        } catch (error) {
            await caches.delete(cacheName);
            throw error;
        }
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    })());
});

self.addEventListener("fetch", event => {
    const {request} = event;
    const scope = self.registration.scope;
    if (request.method !== "GET" || !request.url.startsWith(scope)) return;
    const path = request.url.slice(scope.length).split("?")[0] || "index.html";
    if (!shell.includes(path) && !path.startsWith("assets/elf/")) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName).catch(() => null);
        const saved = cache && await cache.match(path).catch(() => null);
        if (stamped && saved) return saved;
        // Unstamped development builds stay network-first so edits show up on reload.
        const response = await fetch(request).catch(() => null);
        if (!stamped && response?.ok && cache) await cache.put(path, response.clone()).catch(() => {});
        if (response && response.status < 500) return response;
        return saved ?? response ?? Response.error();
    })());
});
