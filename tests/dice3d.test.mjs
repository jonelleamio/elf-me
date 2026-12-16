import assert from "node:assert/strict";
import {test} from "node:test";
import {Vector3} from "../web/vendor/three.min.js";
import {T, cues, frame, roll} from "../web/js/dice3d.js";

// Local face normals in BoxGeometry order and the values printed on them.
const normals = [[1, 0, 0, 3], [-1, 0, 0, 4], [0, 1, 0, 1], [0, -1, 0, 6], [0, 0, 1, 2], [0, 0, -1, 5]];
const top = q => normals.map(([x, y, z, value]) => [new Vector3(x, y, z).applyQuaternion(q).y, value]).sort((a, b) => b[0] - a[0])[0];

test("the 3D roll always lands flat with the recorded face on top", () => {
    for (let face = 1; face <= 6; face++) {
        const [up, value] = top(frame(T.end, face).q);
        assert.equal(value, face);
        assert.ok(up > 0.9999, "flat on the table");
        // Mid-roll it is genuinely tumbling, not already showing the result.
        const tilted = [0.3, 0.7, 1.1, 1.5].filter(dt => top(frame(T.throw + dt, face).q)[0] < 0.99);
        assert.ok(tilted.length >= 3);
    }
});

test("the 3D roll slows down, balances on an edge, then falls flat", () => {
    let previous = Infinity;
    for (let t = T.throw; t <= T.rolled; t += 0.05) {
        const angle = roll(t);
        assert.ok(angle <= previous + 1e-9, "never rolls backwards before the teeter");
        previous = angle;
    }
    assert.equal(roll(T.rolled), 45);
    assert.equal(roll(T.end), 0);
    // The last face changes come further and further apart: the "tick, tick… tick" ending.
    const clacks = cues().filter(cue => cue.kind === "clack").map(cue => cue.at);
    assert.ok(clacks.length >= 4);
    const gaps = clacks.slice(1).map((at, i) => at - clacks[i]);
    gaps.slice(1).forEach((gap, i) => assert.ok(gap > gaps[i], "each clack comes later than the last"));
    assert.ok(T.end >= 10, "long enough for the table to shout");
});

test("the die never sinks into the table, in the air or rolling", async () => {
    const {contact} = await import("../web/js/dice3d.js");
    for (let face = 1; face <= 6; face++) {
        for (let t = 0; t <= T.end; t += 0.01) {
            const {y, q} = frame(t, face);
            assert.ok(y >= contact(q) - 1e-9, `face ${face} at ${t.toFixed(2)} s`);
        }
    }
});

test("while the player lets it tumble the die stays in the air and keeps turning", async () => {
    const {hover, contact} = await import("../web/js/dice3d.js");
    const seen = new Set();
    for (let s = 0; s < 30; s += 0.05) {
        const {y, q} = hover(s);
        assert.ok(y - contact(q) > 0.8, "clear of the table");
        seen.add(top(q)[1]);
    }
    assert.equal(seen.size, 6, "every face comes up while it tumbles");
});

test("every pose of the roll and the tumble stays inside the canvas, wide or narrow", async () => {
    const {CAMERA, hover} = await import("../web/js/dice3d.js");
    const {PerspectiveCamera} = await import("../web/vendor/three.min.js");
    for (const aspect of [0.6, 0.8, 1, 1.4, 2]) {
        const camera = new PerspectiveCamera(CAMERA.fov, aspect, 0.1, 100);
        camera.position.set(...CAMERA.position);
        camera.lookAt(...CAMERA.target);
        camera.zoom = CAMERA.zoom(aspect);
        camera.updateMatrixWorld();
        camera.updateProjectionMatrix();
        const poses = [];
        for (let t = 0; t <= T.end; t += 0.02) for (let face = 1; face <= 6; face++) poses.push(frame(t, face));
        for (let s = 0; s < 20; s += 0.05) poses.push(hover(s));
        for (const {x, y, z, q} of poses) {
            for (let i = 0; i < 8; i++) {
                const p = new Vector3(i & 1 ? 0.8 : -0.8, i & 2 ? 0.8 : -0.8, i & 4 ? 0.8 : -0.8)
                    .applyQuaternion(q).add(new Vector3(x, y, z)).project(camera);
                assert.ok(Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97, `aspect ${aspect}: corner out of frame`);
            }
        }
    }
});
