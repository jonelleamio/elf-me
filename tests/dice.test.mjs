import assert from "node:assert/strict";
import {test} from "node:test";
import {play, project, sample, seatLabels} from "../web/js/dice.js";

const start = (...names) => play(undefined, {type: "start", names});
const step = (game, type, value = 0) => play(game, {type}, () => value);
const drawSeat = (game, seat) => {
    const view = project(game);
    const used = new Set(view.finalists.length ? view.finalists : view.order);
    const pool = game.names.map((_, i) => i).filter(i => !used.has(i));
    return play(game, {type: "draw"}, () => pool.indexOf(seat));
};

test("only non-empty seats can start a game, and duplicate names are allowed", () => {
    for (const names of [[], ["A"], ["A", ""], ["A", "B\nC"]]) {
        assert.throws(() => start(...names));
    }
    assert.deepEqual(start(" A ", "B").names, ["A", "B"]);
});

test("sampling discards the incomplete final bucket and fails closed", () => {
    const words = [4294967295, 4294967292, 11];
    assert.equal(sample(6, () => words.shift()), 5);
    assert.deepEqual(words, []);
    assert.throws(() => sample(0));
    assert.throws(() => sample(6, () => { throw Error("offline"); }));
});

test("next exchange follows opening, undo never unlocks a random event", () => {
    let game = start("A", "B", "C");
    for (const type of ["draw","open","draw","open"]) game = step(game, type);
    game = step(game, "roll", 4);
    assert.throws(() => step(game, "undo"));
    assert.equal(project(game).rule, "next");
    game = step(step(game, "confirm"), "draw");
    assert.throws(() => step(game, "undo"));
    game = step(game, "open");
    assert.equal(project(game).pending, 1);
    assert.throws(() => step(game, "roll"));
    game = step(step(game, "settle"), "undo");
    assert.equal(project(game).phase, "settle");
    game = step(step(game, "settle"), "roll", 4);
    assert.equal(project(game).right, 0);
    game = step(step(game, "confirm"), "undo");
    assert.equal(project(game).face, 5);
    assert.throws(() => step(game, "roll"));
});

test("complete games survive replay at every step and draw without replacement", () => {
    for (let n = 2; n <= 24; n++) {
        let game = start(...Array.from({length:n}, (_, i) => String(i)));
        for (let i = 0; i < 6*n + 12; i++) {
            const view = project(JSON.parse(JSON.stringify(game)));
            if (view.phase === "finished") break;
            if (view.phase === "confirm") {
                if (view.face === 6 && view.order.length < 3) { assert.equal(view.rule, "free"); assert.equal(view.face, 6); }
                if (view.face === 5 && view.order.length === n) {
                    assert.equal(view.rule, "neighbor");
                    assert.equal(view.right, (view.current + 1) % n);
                }
            }
            game = play(game, {type: view.phase});
        }
        const end = project(game);
        assert.equal(end.phase, "finished");
        assert.equal(new Set(end.order).size, n);
        assert.equal(end.finalists[0], end.order[0]);
        assert.equal(new Set(end.finalists).size, Math.min(3,n));
        assert.equal(end.events.filter(e => e.type === "roll").length, n - 1 + Math.min(n,3));
        assert.equal(step(game, "reset").revision, game.revision + 1);
    }
});

test("corrupt histories fail closed and first finale undo stays in the finale", () => {
    const game = start("A", "B");
    assert.equal(project(game).rule, null);
    for (const invalid of [{names: "AB"}, {events: {}}, {revision: 0},
        {revision: 2, events: [{type: "draw", player: 3}]}]) {
        assert.throws(() => project({...game, ...invalid}));
    }
    const turns = ["draw", "open", "draw", "open", "roll", "confirm", "roll", "confirm", "undo"];
    const view = project(turns.reduce((current, type) => step(current, type), game));
    assert.deepEqual(view.finalists, [0]);
    assert.equal(view.current, 0);
    assert.equal(view.previous, 1);
    assert.equal(view.phase, "confirm");
});

test("face 4 asks the previous opener, and the finale uses the cyclic original draw order", () => {
    let game = start("A", "B", "C", "D");
    const draws = [2, 0, 3, 1];
    for (const [i, seat] of draws.entries()) {
        game = drawSeat(game, seat);
        game = step(game, "open");
        if (i === 0) continue;
        game = step(game, "roll", 3);
        const view = project(game);
        assert.equal(view.rule, "previous");
        assert.equal(view.previous, draws[i - 1]);
        game = step(game, "confirm");
    }
    // Finale: first finalist is the first opener (2), whose predecessor is the last opener (1).
    game = step(game, "roll", 3);
    assert.equal(project(game).previous, 1);
    game = step(game, "confirm");
    game = drawSeat(game, 1);
    game = step(game, "roll", 3);
    let view = project(game);
    assert.equal(view.current, 1);
    assert.equal(view.previous, 3, "predecessor of 1 in the draw order 2,0,3,1");
    game = drawSeat(step(game, "confirm"), 0);
    view = project(step(game, "roll", 3));
    assert.equal(view.current, 0);
    assert.equal(view.previous, 2);
});

test("face 6 with fewer than two other holders keeps the six and resolves to a free exchange", () => {
    let game = start("A", "B", "C");
    for (const type of ["draw", "open", "draw", "open"]) game = step(game, type);
    const view = project(step(game, "roll", 5));
    assert.equal(view.face, 6);
    assert.equal(view.rule, "free");
    game = step(step(step(game, "roll", 5), "confirm"), "draw");
    assert.equal(project(step(step(game, "open"), "roll", 5)).rule, "sabotage");
});

test("duplicate names play a full game and are told apart by seat number", () => {
    let game = start("Thomas", "Léa", "thomas");
    assert.deepEqual(seatLabels(game.names), ["Thomas (#1)", "Léa", "thomas (#3)"]);
    for (let i = 0; i < 40 && project(game).phase !== "finished"; i++) game = play(game, {type: project(game).phase});
    const end = project(game);
    assert.equal(end.phase, "finished");
    assert.deepEqual([...end.order].sort(), [0, 1, 2]);
});

test("replaying with the same people keeps the seats and nothing else", () => {
    assert.throws(() => play(undefined, {type: "replay"}));
    let game = start("A", "B", "C");
    for (const type of ["draw", "open", "draw", "open"]) game = step(game, type);
    game = step(step(game, "roll", 4), "confirm");
    assert.equal(project(game).pending, 1);
    const fresh = play(game, {type: "replay"});
    assert.equal(fresh.revision, game.revision + 1);
    assert.deepEqual(fresh.names, ["A", "B", "C"]);
    assert.deepEqual(fresh.events, []);
    const view = project(fresh);
    assert.equal(view.phase, "draw");
    assert.deepEqual([view.order, view.finalists, view.pending, view.face, view.canUndo], [[], [], null, null, false]);
    assert.throws(() => step(fresh, "undo"));
});
