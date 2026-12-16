const assert = require("node:assert/strict");
const playwright = require("playwright");

async function scenario(browser, engine, url) {
    const context = await browser.newContext({locale: "en-US", reducedMotion: "reduce", viewport: {width: 1320, height: 900}});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    // Say why a page went away instead of only "Target page has been closed".
    page.on("crash", () => console.error(`${engine}: the page crashed (renderer process died)`));
    page.on("console", message => message.type() === "error" && console.error(`${engine} console: ${message.text()}`));
    page.setDefaultTimeout(30000);
    await page.goto(url);
    const action = page.locator(".party-action");
    const names = page.locator("#panel-party textarea");
    const party = page.locator("#tab-party:not(:empty)");
    const state = () => page.evaluate(async () => (await import("./js/bridge.js")).getGame());
    const button = name => page.getByRole("button", {name, exact: true});
    const advance = async () => {
        const previous = await action.elementHandle();
        await action.click();
        await previous.waitForElementState("hidden");
        await action.waitFor();
        return state();
    };
    await party.waitFor();
    await page.locator("#tab-studio").press("End");
    await names.fill("Alex");
    await action.click();
    assert.equal((await state()).phase, "setup");
    await names.fill("Sky\nRobin\nNoël\nRiver\nKit\nSage");
    await button("Rules").click();
    await page.keyboard.press("Escape");
    await advance();
    if (process.env.SCREENSHOTS && engine === "chromium") {
        await page.mouse.move(0, 0);
        await page.screenshot({path: "docs/src/images/party.png"});
    }
    const first = await advance();
    assert.equal(first.phase, "open");
    // The worker never claims an open page (no build mixing); once active, the reload is served from its cache.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    if (engine === "chromium") await context.setOffline(true);
    await page.reload();
    assert.equal(await page.evaluate(() => navigator.serviceWorker.controller !== null), true);
    await party.click();
    await action.waitFor();
    assert.deepEqual(await state(), first);
    assert.equal((await advance()).phase, "draw");
    await button("Undo").click();
    await button("Gift opened").waitFor();
    assert.equal((await state()).current, first.current);
    const peer = await context.newPage();
    await peer.goto(url);
    await peer.locator("#tab-party:not(:empty)").click();
    await peer.locator(".party-action").waitFor();
    await Promise.all([action.click(), peer.locator(".party-action").click()]);
    await Promise.any([page, peer].map(p => p.getByText("Reload game", {exact: true}).waitFor()));
    assert.equal((await state()).revision, first.revision + 3);
    await peer.close();
    await page.reload();
    await party.click();
    await action.waitFor();
    await page.setViewportSize({width: 375, height: 780});
    await page.locator("#langBtn").click();
    await button("Mode fête").click();
    assert.equal(await page.locator(".topbar").evaluate(el => el.inert), true);
    assert.equal(await page.locator("html").getAttribute("lang"), "fr");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".topbar").evaluate(el => el.inert), false);
    let game = await state();
    for (let turn = 0; turn < 40 && game.phase !== "finished"; turn++) {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        game = await advance();
        if (game.phase === "confirm") assert.ok((await page.locator(".party-rule").innerText()).includes(String(game.face)));
        if (process.env.SCREENSHOTS && engine === "chromium" && game.finalists.length === 1 && game.phase === "confirm") {
            await page.screenshot({path: "docs/src/images/party-finale.png", fullPage: true});
        }
    }
    assert.equal(game.phase, "finished");
    assert.equal(new Set(game.order).size, 6);
    assert.equal(new Set(game.finalists).size, 3);
    await page.locator("#langBtn").click();
    await button("History").click();
    assert.equal(await page.locator("dialog[open] li").count(), game.events.length);
    await page.keyboard.press("Escape");
    await action.click();
    await button("Same people").click();
    await page.locator(".party-action").waitFor();
    const replayed = await state();
    assert.deepEqual(replayed.names, game.names);
    assert.deepEqual([replayed.phase, replayed.events, replayed.order, replayed.finalists, replayed.pending, replayed.canUndo],
        ["draw", [], [], [], null, false]);
    await button("New game").click();
    await button("New people").click();
    await names.waitFor();
    assert.equal(await names.inputValue(), "");
    // Duplicate first names are separate seats, told apart by seat number.
    await names.fill("Thomas\nLéa\nthomas");
    await action.click();
    await page.locator(".party-roster").getByText("1 · Thomas (#1)").waitFor();
    await page.locator(".party-roster").getByText("3 · thomas (#3)").waitFor();
    assert.deepEqual((await state()).names, ["Thomas", "Léa", "thomas"]);
    const drawn = await advance();
    const label = ["Thomas (#1)", "Léa", "thomas (#3)"][drawn.current];
    assert.equal(await page.locator(".party-instruction h2").innerText(), label);
    // Highlighted by seat ID: exactly the current seat in the Seats and Round lists, never a namesake.
    const highlighted = await page.locator(".party-roster li[aria-current]").allInnerTexts();
    assert.deepEqual(highlighted, [`${drawn.current + 1} · ${label}`, `1 · ${label}`]);
    await button("New game").click();
    await button("New people").click();
    await names.waitFor();
    await page.locator("#tab-sheet").click();
    await page.locator("#tab-studio").click();
    await page.locator("#studioCanvas").waitFor();
    await page.emulateMedia({reducedMotion: "no-preference"});
    await page.setViewportSize({width: 1320, height: 900});
    await page.locator("#themeBtn").click();
    await party.click();
    await page.locator("#calmBtn").click();
    // Sound is on by default; the first press below starts the audio.
    await page.getByRole("button", {name: /^✓ Sound$/, pressed: true}).waitFor();
    await names.fill("Comet\nStar\nNova");
    await advance();
    await page.evaluate(() => {
        window.frameTimes = [];
        function record(time) {
            window.frameTimes.push(time);
            window.frameRequest = requestAnimationFrame(record);
        }
        record(performance.now());
    });
    // With motion on, the first press only starts the power meter.
    const charging = await state();
    await action.click();
    await page.locator(".party-power").waitFor();
    assert.deepEqual(await state(), charging);
    const spin = advance();
    await page.waitForFunction(() => document.querySelector(".party-rotor")?.getAnimations().length);
    const committed = await state();
    assert.equal(committed.phase, "open");
    assert.deepEqual(await spin, committed);
    const fps = await page.evaluate(() => {
        cancelAnimationFrame(window.frameRequest);
        const times = window.frameTimes;
        return Math.round(1000 * (times.length - 1) / (times.at(-1) - times[0]));
    });
    await advance();
    await action.click();
    await page.locator(".party-power").waitFor();
    const interrupted = advance();
    await page.waitForFunction(() => document.querySelector(".party-rotor")?.getAnimations().length);
    await page.locator("#calmBtn").click();
    assert.equal((await interrupted).phase, "open");
    await advance();
    await page.locator("#calmBtn").click();
    await page.getByRole("button", {name: /^✓ Sound$/, pressed: true}).waitFor();
    // First press only sets the die tumbling: nothing is rolled until Stop.
    const tumbling = await state();
    await action.click();
    await page.locator(".party-dice[data-tumbling]").waitFor();
    await button("Stop!").waitFor();
    await page.waitForTimeout(500);
    assert.deepEqual(await state(), tumbling);
    const roll = advance();
    await page.waitForFunction(() => document.querySelector(".party-dice[data-rolling]"));
    const rolled = await state();
    assert.equal(rolled.phase, "confirm");
    assert.deepEqual(await roll, rolled);
    let next = await advance();
    assert.equal(next.phase, "draw");
    // One person left: they are called without a spin.
    assert.equal(await page.locator(".party-rotor").count(), 0);
    assert.equal((await advance()).phase, "open");
    for (let i = 0; i < 6 && !(next = await state()).finalists.length; i++) {
        // With motion on, the first press only tumbles the die or charges the push.
        if (next.phase === "roll" || (next.phase === "draw" && await page.locator(".party-rotor").count())) await action.click();
        await advance();
    }
    await page.locator(".party-finale").waitFor();
    console.log(engine, "spin mean requestAnimationFrame rate", fps);
    assert.deepEqual(errors, []);
    console.log(engine, browser.version(), "passed", game.events.length, "events");
}

// Serves web/ on 127.0.0.1 (a secure context, so the service worker runs) unless a URL is given.
function serve() {
    const http = require("node:http");
    const fs = require("node:fs");
    const path = require("node:path");
    const root = path.join(__dirname, "..", "web");
    const types = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
        ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2"};
    const server = http.createServer((request, response) => {
        const file = path.join(root, decodeURIComponent(new URL(request.url, "http://x").pathname).replace(/\/$/, "/index.html"));
        if (!file.startsWith(root + path.sep)) return response.writeHead(403).end();
        fs.readFile(file, (error, data) => {
            if (error) return response.writeHead(404).end();
            response.writeHead(200, {"content-type": types[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-cache"});
            response.end(data);
        });
    });
    return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

(async () => {
    const server = process.argv[2] ? null : await serve();
    const url = process.argv[2] || `http://127.0.0.1:${server.address().port}/`;
    // E2E_BROWSERS=chromium limits the run, e.g. where WebKit isn't installed.
    const engines = (process.env.E2E_BROWSERS || "chromium,webkit").split(",");
    try {
        for (const engine of engines) {
            const browser = await playwright[engine].launch({executablePath: process.env[engine.toUpperCase()]});
            try {
                await scenario(browser, engine, url);
            } finally {
                await browser.close();
            }
        }
    } finally {
        server?.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
