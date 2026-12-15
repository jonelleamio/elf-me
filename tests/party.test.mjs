import assert from "node:assert/strict";
import {test} from "node:test";
import {landingAngle, wheelSeats, diePose} from "../web/js/party-motion.js";

test("the pointer lands on the chosen sector for every wheel size, even one", () => {
    for (let count = 1; count <= 100; count++) {
        for (let position = 0; position < count; position++) {
            const angle = landingAngle(position, count);
            assert.ok(angle >= 720);
            assert.ok(Math.abs(angle + position * 360 / count - 1080) < 1e-8);
        }
    }
});

test("the wheel shows remaining seats and starts a fresh pool in the finale", () => {
    const view = {names: ["A", "B", "C", "D"], order: [1, 0, 3], finalists: []};
    assert.deepEqual(wheelSeats(view), [2]);
    assert.deepEqual(wheelSeats({...view, order: [...view.order, 2], finalists: [1, 2]}), [0, 3]);
});

test("opposite die faces sum to seven and all six orientations are distinct", () => {
    const poses = Array.from({length: 6}, (_, i) => diePose(i + 1));
    assert.equal(new Set(poses.map(JSON.stringify)).size, 6);
    for (const [front, back] of [[1, 6], [2, 5], [3, 4]]) {
        const [x, y] = poses[front - 1];
        const [u, v] = poses[back - 1];
        assert.equal(Math.abs(x - u) + Math.abs(y - v), 180);
    }
});

test("missing Web Animations support still settles the resolved roll without rerolling", async () => {
    const {reveal} = await import("../web/js/party-motion.js");
    const cube = {style: {}, animate: () => ({})};
    const stage = {querySelector: () => cube};
    globalThis.document = {documentElement: {dataset: {calm: "false"}}};
    globalThis.matchMedia = () => ({matches: false});
    try {
        await reveal(stage, {phase: "roll"}, {face: 6});
        assert.equal(cube.style.transform, "rotateX(0deg) rotateY(180deg)");
    } finally {
        delete globalThis.document;
        delete globalThis.matchMedia;
    }
});
