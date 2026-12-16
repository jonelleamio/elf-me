import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import vm from "node:vm";
import {buildHash, stamp} from "../scripts/stamp-offline.mjs";

const scope = "https://example.test/demo/";
const source = readFileSync(new URL("../web/offline.js", import.meta.url), "utf8");

// A tiny in-memory CacheStorage shared by every worker version, like a browser profile.
function storage() {
    const caches = new Map();
    return {
        caches,
        api: {
            async open(name) {
                if (!caches.has(name)) caches.set(name, new Map());
                const entries = caches.get(name);
                return {
                    put: async (path, response) => void entries.set(path, response),
                    match: async path => entries.get(path),
                };
            },
            delete: async name => caches.delete(name),
            keys: async () => [...caches.keys()],
        },
    };
}

function worker(build, cacheStorage, network) {
    const listeners = {};
    const self = {registration: {scope}, addEventListener: (type, fn) => listeners[type] = fn};
    const fetch = async path => {
        const body = network(String(path).replace(scope, ""));
        if (body === undefined) throw new TypeError("offline");
        return new Response(body, {status: body === null ? 404 : 200});
    };
    vm.runInNewContext(source.replace('"__BUILD__"', JSON.stringify(build)), {self, caches: cacheStorage.api, fetch, Response, URL});
    const run = async (type, extra = {}) => {
        let waited, answered;
        listeners[type]({...extra, waitUntil: p => waited = p, respondWith: p => answered = p});
        await waited;
        return answered && (await answered).text();
    };
    return {
        install: () => run("install"),
        activate: () => run("activate"),
        get: path => run("fetch", {request: {method: "GET", url: scope + path}}),
    };
}

const site = version => path => path === "assets/elf/manifest.json"
    ? JSON.stringify({slots: {hat: [{file: "hat.svg"}]}})
    : `${version}:${path}`;

test("a build answers only from its own complete cache, even when the network has a newer build", async () => {
    const store = storage();
    const v1 = worker("v1", store, site("v1"));
    await v1.install();
    await v1.activate();
    assert.equal(await v1.get("js/dice.js"), "v1:js/dice.js");
    // A new deploy lands while a v1 tab is open: v1 keeps serving v1 files.
    const v2 = worker("v2", store, site("v2"));
    await v2.install();
    assert.equal(await v1.get("js/i18n.js"), "v1:js/i18n.js");
    assert.equal(await v1.get("assets/elf/hat.svg"), "v1:assets/elf/hat.svg");
    // Once every v1 tab closes, v2 activates and removes the old build.
    await v2.activate();
    assert.equal(await v2.get("js/i18n.js"), "v2:js/i18n.js");
    assert.deepEqual([...store.caches.keys()], [`elfme-${scope}#v2`]);
});

test("an interrupted upgrade leaves the previous build intact and no partial cache", async () => {
    const store = storage();
    const v1 = worker("v1", store, site("v1"));
    await v1.install();
    await v1.activate();
    const broken = path => path === "js/party.js" ? undefined : site("v2")(path);
    await assert.rejects(worker("v2", store, broken).install());
    assert.deepEqual([...store.caches.keys()], [`elfme-${scope}#v1`]);
    // Offline: still the whole old build.
    for (const path of ["index.html", "js/party.js", "js/dice.js"]) assert.equal(await v1.get(path), `v1:${path}`);
    await assert.rejects(worker("v3", store, path => path === "assets/elf/hat.svg" ? null : site("v3")(path)).install());
    assert.deepEqual([...store.caches.keys()], [`elfme-${scope}#v1`]);
});

test("stamping hashes every demo file and refuses to stamp twice", () => {
    const root = mkdtempSync(join(tmpdir(), "elfme-stamp-"));
    cpSync(new URL("../web/offline.js", import.meta.url), join(root, "offline.js"));
    mkdirSync(join(root, "js"));
    writeFileSync(join(root, "js/a.js"), "a");
    const first = buildHash(root);
    assert.equal(buildHash(root), first, "deterministic");
    writeFileSync(join(root, "js/a.js"), "b");
    assert.notEqual(buildHash(root), first);
    const build = stamp(root);
    assert.match(readFileSync(join(root, "offline.js"), "utf8"), new RegExp(`const BUILD = "${build}";`));
    assert.throws(() => stamp(root));
});
