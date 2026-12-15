import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {play, project, sample} from "../web/js/dice.js";
import {generate} from "../scripts/dice-parity.mjs";

const fixture = JSON.parse(readFileSync(new URL("fixtures/dice-parity.json", import.meta.url)));
const slim = ({events, names, ...view}) => ({...view, events: events.length});

test("the committed Rust/JS parity fixture is up to date", () => {
    assert.deepEqual(generate(), fixture, "run: node scripts/dice-parity.mjs > tests/fixtures/dice-parity.json");
});

test("the JS engine replays every parity step with exactly the recorded entropy", () => {
    const seen = new Set();
    for (const {names, steps, final} of fixture.scenarios) {
        let game;
        for (const {command, words, view, error} of steps) {
            const queue = [...words];
            const word = () => { assert.ok(queue.length, "consumed more entropy than recorded"); return queue.shift(); };
            if (error) {
                assert.throws(() => play(game, command, size => sample(size, word)));
                continue;
            }
            game = play(game, command, size => sample(size, word));
            assert.deepEqual(queue, [], "consumed less entropy than recorded");
            assert.deepEqual(slim(project(game)), view);
            if (view.rule) seen.add(`${view.rule}${view.face === 6 && view.rule === "free" ? "6" : ""}${view.finalists.length ? "/finale" : ""}`);
        }
        assert.deepEqual(project(game), final);
        assert.deepEqual(game.names, names);
    }
    for (const rule of ["left", "free", "free6", "right", "previous", "next", "neighbor", "sabotage",
        "left/finale", "free/finale", "right/finale", "previous/finale", "neighbor/finale", "sabotage/finale"]) {
        assert.ok(seen.has(rule), `fixture covers ${rule}`);
    }
});
