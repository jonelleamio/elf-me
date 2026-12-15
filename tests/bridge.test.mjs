import assert from "node:assert/strict";
import {test} from "node:test";

globalThis.window = {};
const backend = await import("../web/js/bridge.js");

test("browser archive removes an elf from the sheet and restores it", async () => {
    const name = await backend.savePlanche("Sam", "data:image/png;base64,abc");
    await backend.moveSheetImage(name, false);
    let media = await backend.listMedia();
    assert.equal(media.planche.length, 0);
    assert.equal(media.archive[0].name, name);
    assert.equal(await backend.readMedia("archive", name), "data:image/png;base64,abc");
    await backend.moveSheetImage(name, true);
    media = await backend.listMedia();
    assert.equal(media.archive.length, 0);
    assert.equal(media.planche[0].name, name);
    media.archive.push({name, dataUrl: "existing"});
    await assert.rejects(backend.moveSheetImage(name, false));
    assert.equal(media.planche[0].dataUrl, "data:image/png;base64,abc");
    assert.equal(media.archive[0].dataUrl, "existing");
    await assert.rejects(backend.moveSheetImage("missing.png", false));
});
