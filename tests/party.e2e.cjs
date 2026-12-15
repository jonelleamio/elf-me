const assert = require("node:assert/strict");
const playwright = require("playwright");

async function scenario(browser, engine) {
    const context = await browser.newContext({locale: "en-US", reducedMotion: "reduce", viewport: {width: 1320, height: 900}});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const url = process.argv[2] || "http://127.0.0.1:8734/";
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
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    if (engine === "chromium") await context.setOffline(true);
    await page.reload();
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
    await page.locator("#tab-sheet").click();
    await page.locator("#tab-studio").click();
    await page.locator("#studioCanvas").waitFor();
    await page.emulateMedia({reducedMotion: "no-preference"});
    await page.setViewportSize({width: 1320, height: 900});
    await page.locator("#themeBtn").click();
    await party.click();
    await page.locator("#calmBtn").click();
    await button("Sound").click();
    await names.fill("Comet\nStar");
    await advance();
    await page.evaluate(() => {
        window.frameTimes = [];
        function record(time) {
            window.frameTimes.push(time);
            window.frameRequest = requestAnimationFrame(record);
        }
        record(performance.now());
    });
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
    const interrupted = advance();
    await page.waitForFunction(() => document.querySelector(".party-rotor")?.getAnimations().length);
    await page.locator("#calmBtn").click();
    assert.equal((await interrupted).phase, "open");
    await advance();
    await page.locator("#calmBtn").click();
    await button("Sound").waitFor();
    const roll = advance();
    await page.waitForFunction(() => document.querySelector(".party-cube")?.getAnimations().length);
    const rolled = await state();
    assert.equal(rolled.phase, "confirm");
    assert.deepEqual(await roll, rolled);
    await advance();
    await page.locator(".party-finale").waitFor();
    console.log(engine, "spin mean requestAnimationFrame rate", fps);
    assert.deepEqual(errors, []);
    console.log(engine, browser.version(), "passed", game.events.length, "events");
}

(async () => {
    for (const engine of ["chromium", "webkit"]) {
        const browser = await playwright[engine].launch({executablePath: process.env[engine.toUpperCase()]});
        try {
            await scenario(browser, engine);
        } finally {
            await browser.close();
        }
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
