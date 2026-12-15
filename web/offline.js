const shell = [
    "index.html", "styles.css", "party.css",
    ...["main", "bridge", "dice", "game-store", "effects", "elf", "i18n", "look", "party", "party-motion", "prompt", "sticker"]
        .map(name => `js/${name}.js`),
    ...["logo", "garland", "sparkle", "santa"].map(name => `assets/deco/${name}.svg`),
];
const cacheName = `elfme-${self.registration.scope}`;

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        const manifest = "assets/elf/manifest.json";
        const response = await fetch(manifest);
        const {slots} = await response.clone().json();
        const files = Object.values(slots).flat().map(part => part.file).filter(Boolean);
        await cache.addAll([...shell, ...new Set(files.map(file => `assets/elf/${file}`))]);
        await cache.put(manifest, response);
    })());
});

self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
    const {request} = event;
    const scope = self.registration.scope;
    if (request.method !== "GET" || !request.url.startsWith(scope)) return;
    const path = request.url.slice(scope.length).split("?")[0] || "index.html";
    if (!shell.includes(path) && !path.startsWith("assets/elf/")) return;
    event.respondWith((async () => {
        const response = await fetch(request).catch(() => null);
        const cache = await caches.open(cacheName).catch(() => null);
        if (response?.ok && cache) await cache.put(path, response.clone()).catch(() => {});
        if (cache && (!response || response.status >= 500)) {
            const saved = await cache.match(path).catch(() => null);
            if (saved) return saved;
        }
        return response ?? Response.error();
    })());
});
