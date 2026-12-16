const empty = {revision: 0, names: [], events: []};
const reversible = new Set(["open", "settle", "confirm"]);
const faces = [null, "left", "free", "right", "previous", "next", "sabotage"];

function requireValid(condition) {
    if (!condition) throw new Error("Invalid game transition");
}

const trimName = name => name.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, "");

function validate(names) {
    for (const name of names) {
        requireValid(typeof name === "string" && name && name === trimName(name) && !/[\x00-\x1f\x7f]/.test(name));
    }
    requireValid(names.length >= 2);
}

// Seats are the identity; names are display text. People who share a name
// (ignoring case) are told apart by their seat number everywhere on screen.
export function seatLabels(names) {
    const counts = new Map();
    for (const name of names) counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + 1);
    return names.map((name, seat) => counts.get(name.toLowerCase()) > 1 ? `${name} (#${seat + 1})` : name);
}

function ruleFor(face, opened, count) {
    if (face === null) return null;
    if (face === 5 && opened === count) return "neighbor";
    if (face === 6 && opened < 3) return "free"; // sabotage fallback, the die still shows 6
    return faces[face];
}

// Face 4's decider: the person drawn just before the roller in the main round,
// or the roller's cyclic predecessor in the original draw order during the finale.
function predecessor(order, finalists, seat) {
    const index = order.indexOf(seat);
    if (!finalists.length) return index > 0 ? order[index - 1] : null;
    return order.length > 1 ? order[(index + order.length - 1) % order.length] : null;
}

export function project(game = empty) {
    const {names, events, revision} = game;
    requireValid(Array.isArray(names) && Array.isArray(events));
    const count = names.length;
    requireValid(Number.isSafeInteger(revision) && revision >= events.length + (count ? 1 : 0));
    if (count) validate(names);
    const order = [], finalists = [], history = [];
    const mainSeats = new Set(), finalSeats = new Set();
    let phase = count ? "draw" : "setup";
    let pending = null, face = null;
    for (const event of events) {
        if (event.type === "undo") {
            requireValid(reversible.has(history.at(-1)?.phase));
            const prior = history.pop();
            ({phase, pending, face} = prior);
            finalists.length = prior.finalCount;
            if (!finalists.length) finalSeats.clear();
            continue;
        }
        requireValid(event.type === phase);
        if (reversible.has(phase)) history.push({phase, pending, face, finalCount: finalists.length});
        else history.length = 0;
        switch (phase) {
            case "draw": {
                const seats = finalists.length ? finalSeats : mainSeats;
                const id = event.player;
                requireValid(Number.isInteger(id) && id >= 0 && id < count && !seats.has(id));
                seats.add(id);
                (finalists.length ? finalists : order).push(id);
                phase = finalists.length ? "roll" : "open";
                break;
            }
            case "open":
                phase = order.length === 1 ? "draw" : pending === null ? "roll" : "settle";
                break;
            case "settle":
                pending = null;
                phase = "roll";
                break;
            case "roll":
                face = event.face;
                requireValid(Number.isInteger(face) && face >= 1 && face <= 6);
                phase = "confirm";
                break;
            case "confirm":
                if (ruleFor(face, order.length, count) === "next") pending = order.at(-1);
                face = null;
                if (order.length === count && !finalists.length) {
                    finalists.push(order[0]);
                    finalSeats.add(order[0]);
                    phase = "roll";
                } else {
                    phase = finalists.length === Math.min(3, count) ? "finished" : "draw";
                }
                break;
            default:
                throw new Error("Unexpected game event");
        }
    }
    const active = !["setup", "draw", "finished"].includes(phase);
    const current = active ? (finalists.at(-1) ?? order.at(-1)) : null;
    const previous = active ? predecessor(order, finalists, current) : null;
    const rule = ruleFor(face, order.length, count);
    const right = rule === "neighbor" ? (current + 1) % count : null;
    return {revision, names, events, phase, order, finalists, current, previous, pending, face, rule, right,
        canUndo: reversible.has(history.at(-1)?.phase)};
}

function randomWord() {
    return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function sample(size, word = randomWord) {
    requireValid(Number.isInteger(size) && size > 0 && size <= 2 ** 32);
    const limit = 2 ** 32 - (2 ** 32 % size);
    let value;
    do value = word(); while (value >= limit);
    return value % size;
}

export function play(game = empty, command, choose = sample) {
    const {type} = command;
    const revision = game.revision + 1;
    requireValid(Number.isSafeInteger(revision));
    if (type === "reset") return {...empty, revision};
    const view = project(game);
    if (type === "replay") {
        // Same seats, brand-new session: no draws, finalists, pending swap or undo.
        requireValid(view.phase !== "setup");
        return {revision, names: game.names, events: []};
    }
    if (type === "start") {
        requireValid(view.phase === "setup");
        const names = command.names.map(trimName);
        validate(names);
        return {revision, names, events: []};
    }
    requireValid(type === "undo" ? view.canUndo : type === view.phase && !["finished", "setup"].includes(type));
    const event = {type};
    if (type === "draw") {
        const used = new Set(view.finalists.length ? view.finalists : view.order);
        const pool = game.names.map((_, i) => i).filter(i => !used.has(i));
        event.player = pool[choose(pool.length)];
    }
    if (type === "roll") event.face = 1 + choose(6);
    return {...game, revision, events: [...game.events, event]};
}
