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

test("view transitions are used only when supported and motion is allowed", async () => {
    const {transition} = await import("../web/js/party-motion.js");
    const calls = [];
    globalThis.matchMedia = () => ({matches: false});
    try {
        globalThis.document = {documentElement: {dataset: {calm: "false"}}, hidden: false};
        let out = await transition(() => "plain");
        assert.deepEqual([out.result, out.animated], ["plain", false]);
        document.startViewTransition = update => {
            calls.push("vt");
            const done = Promise.resolve().then(update);
            return {updateCallbackDone: done, finished: done};
        };
        out = await transition(() => "smooth");
        assert.deepEqual([out.result, out.animated, calls], ["smooth", true, ["vt"]]);
        document.documentElement.dataset.calm = "true";
        out = await transition(() => "calm");
        assert.deepEqual([out.result, out.animated, calls.length], ["calm", false, 1]);
        document.documentElement.dataset.calm = "false";
        document.startViewTransition = () => { throw new Error("InvalidStateError"); };
        assert.equal((await transition(() => "fallback")).result, "fallback");
    } finally {
        delete globalThis.document;
        delete globalThis.matchMedia;
    }
});

test("wheel ticks count each segment boundary that passes the pointer exactly once", async () => {
    const {crossings, landingAngle} = await import("../web/js/party-motion.js");
    assert.equal(crossings(0, 6), 0);
    assert.equal(crossings(29.9, 6), 0);
    assert.equal(crossings(30, 6), 1);
    assert.equal(crossings(360, 6), 6);
    for (let count = 1; count <= 24; count++) {
        for (let position = 0; position < count; position++) {
            // Landing in the middle of a segment: never on a boundary, and a whole
            // number of segments, so the final tick count is exact.
            const turned = landingAngle(position, count);
            assert.equal(crossings(turned, count), Math.round(turned / (360 / count)));
        }
    }
});

test("Calm mode and reduced motion skip the Santa intro and the end show entirely", async () => {
    const {santaIntro, finaleShow, celebrate} = await import("../web/js/party-motion.js");
    const untouchable = new Proxy({}, {get: (_, key) => key === "animate" ? () => ({}) : () => { throw new Error(`touched ${String(key)}`); }});
    for (const [calm, reduced] of [["true", false], ["false", true]]) {
        globalThis.document = {documentElement: {dataset: {calm}}};
        globalThis.matchMedia = () => ({matches: reduced});
        try {
            await santaIntro(untouchable, "Santa");
            await finaleShow(untouchable, "Merry");
            celebrate(untouchable, {phase: "confirm", finalists: []}, {phase: "roll", finalists: [0]});
        } finally {
            delete globalThis.document;
            delete globalThis.matchMedia;
        }
    }
});

test("the long spin crawls to the edge, teases, then lands inside the chosen segment", async () => {
    const {spinFrames, landingAngle, crossings, PAST_EDGE} = await import("../web/js/party-motion.js");
    for (let count = 2; count <= 24; count++) {
        const step = 360 / count;
        for (let position = 0; position < count; position++) {
            const angle = landingAngle(position, count) - (0.5 - PAST_EDGE) * step;
            const frames = spinFrames(angle, step);
            const turns = frames.map(frame => +frame.transform.match(/-?[\d.]+/)[0]);
            assert.ok(turns[1] < 0, "wind-up");
            for (let i = 2; i < turns.length; i++) assert.ok(turns[i] >= turns[i - 1], "never spins backwards after the wind-up");
            // Still one segment short at 95% of the spin, over the line only at the end.
            const target = crossings(landingAngle(position, count), count);
            assert.equal(crossings(turns.at(-2), count), target - 1);
            assert.equal(crossings(turns.at(-1), count), target);
            assert.equal(turns.at(-1), angle);
        }
    }
});
