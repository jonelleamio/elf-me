import assert from "node:assert/strict";
import {readFileSync, statSync} from "node:fs";
import {test} from "node:test";
import {pushTiming} from "../web/js/elf3d.js";

const MODEL = "web/assets/party/elf.glb";

function gltf(path) {
    const bytes = readFileSync(path);
    assert.equal(bytes.readUInt32LE(0), 0x46546c67, "a binary glTF");
    return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
}

test("the bundled elf is a small rigged model with idle, push and cheer clips", () => {
    assert.ok(statSync(MODEL).size < 450_000, "stays light enough for the offline cache");
    const json = gltf(MODEL);
    assert.equal(json.skins.length, 1);
    assert.deepEqual(json.animations.map(clip => clip.name).sort(), ["Cheer", "Idle", "Push"]);
    const push = json.animations.find(clip => clip.name === "Push");
    const bones = new Set(push.channels.map(channel => json.nodes[channel.target.node].name));
    for (const bone of ["hips", "chest", "upperarm.l", "lowerarm.r", "upperleg.l", "foot.r"]) assert.ok(bones.has(bone), bone);
    const times = json.accessors[push.samplers[0].input];
    assert.ok(times.max[0] > 2, "a full push cycle, not a single pose");
    // Only the character: no leftover weapons from the source pack.
    assert.ok(json.nodes.every(node => !/crossbow|knife|throwable/i.test(node.name ?? "")));
});

test("a harder push is faster and lasts longer, within sane bounds", () => {
    let previous = pushTiming(0);
    assert.ok(previous.speed > 0.5 && previous.seconds >= 0.5);
    for (let force = 0.1; force <= 1.0001; force += 0.1) {
        const timing = pushTiming(force);
        assert.ok(timing.speed > previous.speed && timing.seconds > previous.seconds);
        previous = timing;
    }
    assert.deepEqual(pushTiming(5), pushTiming(1));
    assert.deepEqual(pushTiming("nope"), pushTiming(0));
});

test("the elf and its licence ship with the offline build", () => {
    const worker = readFileSync("web/offline.js", "utf8");
    assert.ok(worker.includes('"assets/party/elf.glb"'));
    assert.ok(worker.includes('"elf3d"'));
    assert.match(readFileSync("web/assets/party/ELF-LICENSE.txt", "utf8"), /CC0 1\.0/);
});
