import assert from "node:assert/strict";
import {readFileSync, statSync} from "node:fs";
import {test} from "node:test";
import {GRAB, RIM, elbow, rimPoint} from "../web/js/elf3d.js";
import {PULL} from "../web/js/party-motion.js";
import {Vector3} from "../web/vendor/three.min.js";

const MODEL = "web/assets/party/elf.glb";

function gltf(path) {
    const bytes = readFileSync(path);
    assert.equal(bytes.readUInt32LE(0), 0x46546c67, "a binary glTF");
    return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
}

test("the bundled elf is a small rigged model with idle and cheer clips and the bones the spin poses", () => {
    assert.ok(statSync(MODEL).size < 450_000, "stays light enough for the offline cache");
    const json = gltf(MODEL);
    assert.equal(json.skins.length, 1);
    assert.deepEqual(json.animations.map(clip => clip.name).sort(), ["Cheer", "Idle"]);
    const bones = new Set(json.nodes.map(node => node.name));
    for (const bone of ["hips", "spine", "upperarm.l", "lowerarm.l", "wrist.l", "upperleg.l", "lowerleg.r", "foot.r"]) assert.ok(bones.has(bone), bone);
    // Only the character: no leftover weapons from the source pack.
    assert.ok(json.nodes.every(node => !/crossbow|knife|throwable/i.test(node.name ?? "")));
});

test("the elf grips the rim high on the wheel's right and pulls it down, the way a clockwise wheel turns", () => {
    const [grabX, grabY] = rimPoint(GRAB);
    const [releaseX, releaseY] = rimPoint(GRAB + PULL);
    assert.ok(Math.abs(Math.hypot(grabX, grabY) - RIM) < 1e-9);
    assert.ok(grabX > 0 && grabY < RIM / 2, "starts high on the right");
    assert.ok(releaseX > 0 && releaseY > grabY, "the hand falls as the wheel turns clockwise");
    assert.deepEqual(rimPoint(90).map(v => Math.round(v) + 0), [RIM, 0]);
    assert.deepEqual(rimPoint(180).map(v => Math.round(v) + 0), [0, RIM]);
});

test("the arm's elbow keeps both bone lengths and bends towards the pole", () => {
    const shoulder = new Vector3(0, 1, 0);
    const pole = new Vector3(0, 0, -1);
    for (const target of [new Vector3(0.5, 0.8, 0), new Vector3(0.3, 1.4, 0.1), new Vector3(0.1, 0.6, 0.2)]) {
        const joint = elbow(shoulder, target, pole, 0.3, 0.3);
        assert.ok(Math.abs(joint.distanceTo(shoulder) - 0.3) < 1e-6);
        assert.ok(Math.abs(joint.distanceTo(target) - 0.3) < 1e-6);
        assert.ok(joint.z < Math.max(shoulder.z, target.z), "bends towards the pole");
    }
    const straight = elbow(shoulder, new Vector3(5, 1, 0), pole, 0.3, 0.3);
    assert.ok(Math.abs(straight.y - 1) < 0.01 && Math.abs(straight.x - 0.3) < 0.01, "out of reach: points straight at it");
});

test("the elf and its licence ship with the offline build", () => {
    const worker = readFileSync("web/offline.js", "utf8");
    assert.ok(worker.includes('"assets/party/elf.glb"'));
    assert.ok(worker.includes('"elf3d"'));
    assert.match(readFileSync("web/assets/party/ELF-LICENSE.txt", "utf8"), /CC0 1\.0/);
});
