#!/usr/bin/env node
// Generates tests/fixtures/dice-parity.json: deterministic command scripts with
// the exact entropy words each step consumes and the expected projection.
// The Rust engine (src/dice.rs tests) and the JS engine (tests/dice.test.mjs)
// must both reproduce every step. Regenerate with:
//   node scripts/dice-parity.mjs > tests/fixtures/dice-parity.json
import {play, project, sample} from "../web/js/dice.js";

// xorshift32: fixed seed, so the fixture is reproducible byte for byte.
function prng(seed) {
    let state = seed >>> 0 || 1;
    return () => {
        state ^= state << 13; state >>>= 0;
        state ^= state >>> 17;
        state ^= state << 5; state >>>= 0;
        return state;
    };
}

const slim = ({events, names, ...view}) => ({...view, events: events.length});

export function generate() {
    const next = prng(0xD1CE2026);
    const scenarios = [];
    const rosters = [
        ["Ana", "Ben"], ["Thomas", "Léa", "thomas"], ["A", "B", "C", "D"], ["Sky", "Robin", "Noël", "River", "Kit", "Sage"],
        ["Thomas", "Thomas", "Thomas", "Thomas", "Thomas"], ...Array.from({length: 7}, (_, i) => Array.from({length: i + 2}, (_, j) => `P${j}`)),
    ];
    for (let index = 0; index < 30; index++) {
        const names = rosters[index % rosters.length];
        const steps = [];
        let game = play(undefined, {type: "start", names});
        steps.push({command: {type: "start", names}, words: [], view: slim(project(game))});
        let replays = 0;
        for (let turn = 0; turn < 80; turn++) {
            const view = project(game);
            if (view.phase === "finished" && replays >= 1) break;
            const roll = next() % 100;
            let type = view.phase;
            if (view.phase === "finished" || (roll < 2 && replays < 1)) { type = "replay"; replays++; }
            else if (roll < 12 && view.canUndo) type = "undo";
            else if (roll < 16) type = ["draw", "open", "settle", "roll", "confirm", "undo"][next() % 6];
            const words = [];
            // Occasionally feed words from the rejected tail to exercise rejection sampling.
            const word = () => { const w = next() % 23 === 0 ? 0xFFFFFFFF : next(); words.push(w); return w; };
            try {
                game = play(game, {type}, size => sample(size, word));
                steps.push({command: {type}, words, view: slim(project(game))});
            } catch {
                steps.push({command: {type}, words, error: true});
            }
        }
        scenarios.push({names, steps, final: project(game)});
    }
    return {generator: "scripts/dice-parity.mjs", seed: "0xD1CE2026", scenarios};
}

if (import.meta.url === `file://${process.argv[1]}`) {
    process.stdout.write(JSON.stringify(generate()) + "\n");
}
