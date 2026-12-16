// Procedural elf generator. Pure functions: no DOM, so it runs under `node --test`.
//
// A "look" is derived entirely from a seed string. Each slot is picked by rendezvous
// hashing (highest hash of seed+slot+option wins), so adding a new part to the manifest
// only changes the seeds where that new part wins; every other elf stays the same.

export const SLOTS = ["torso", "arms", "hat", "trim", "collar", "belt", "emblem", "legs", "boots", "accessory", "buddy"];
export const COLOR_SLOTS = ["primary", "secondary", "accent", "tights"];

export function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

function pick(seed, slot, options) {
    let best = options[0];
    let bestScore = -1;
    for (const option of options) {
        const score = hash(`${seed}|${slot}|${option.id}`);
        if (score > bestScore) {
            best = option;
            bestScore = score;
        }
    }
    return best.id;
}

const between = (seed, key, min, max) => min + (hash(`${seed}|${key}`) % (max - min + 1));

export function normalizeSeed(seed) {
    return String(seed).trim().toLowerCase().replace(/\s+/g, "-").slice(0, 48);
}

export const HAT_Y = {min: -70, max: 40};
export const HAT_ROT = {min: -30, max: 30};
const PART_CAPACITY = 16;
const CHECK_DIGITS = 2;
const hatSpan = (range) => BigInt(range.max - range.min + 1);
const CODE_SLOTS = [...SLOTS, ...COLOR_SLOTS];
const CODE_LIMIT = BigInt(PART_CAPACITY) ** BigInt(CODE_SLOTS.length) * hatSpan(HAT_Y) * hatSpan(HAT_ROT);
const PAYLOAD_DIGITS = String(CODE_LIMIT - 1n).length;
const codeOptions = (manifest, slot) => (manifest.slots[slot] ?? manifest.colors[slot]).filter((o) => !o.auto);
const checkOf = (payload) => String(hash(`look|${payload}`) % 10 ** CHECK_DIGITS).padStart(CHECK_DIGITS, "0");

export function encodeLook(manifest, look) {
    let index = 0n;
    for (const slot of CODE_SLOTS) {
        const position = codeOptions(manifest, slot).findIndex((o) => o.id === look[slot]);
        if (position < 0 || position >= PART_CAPACITY) throw new Error(`Cannot share ${slot} "${look[slot]}" in a seed`);
        index = index * BigInt(PART_CAPACITY) + BigInt(position);
    }
    for (const [key, range] of [["hatY", HAT_Y], ["hatRot", HAT_ROT]]) {
        const value = Math.min(range.max, Math.max(range.min, Math.round(look[key])));
        index = index * hatSpan(range) + BigInt(value - range.min);
    }
    const payload = String(index).padStart(PAYLOAD_DIGITS, "0");
    return payload + checkOf(payload);
}

function decodeLook(manifest, seed) {
    if (seed.length !== PAYLOAD_DIGITS + CHECK_DIGITS || !/^\d+$/.test(seed)) return null;
    const payload = seed.slice(0, PAYLOAD_DIGITS);
    let index = BigInt(payload);
    if (index >= CODE_LIMIT || seed.slice(PAYLOAD_DIGITS) !== checkOf(payload)) return null;
    const look = {};
    for (const [key, range] of [["hatRot", HAT_ROT], ["hatY", HAT_Y]]) {
        look[key] = Number(index % hatSpan(range)) + range.min;
        index /= hatSpan(range);
    }
    for (const slot of [...CODE_SLOTS].reverse()) {
        const options = codeOptions(manifest, slot);
        const position = Number(index % BigInt(PART_CAPACITY));
        index /= BigInt(PART_CAPACITY);
        look[slot] = options[position]?.id ?? pick(seed, slot, options);
    }
    return look;
}

const sameLook = (a, b) => [...CODE_SLOTS, "hatY", "hatRot"].every((key) => a[key] === b[key]);

export function seedOf(manifest, seed, look) {
    return sameLook(generateLook(manifest, seed), look) ? normalizeSeed(seed) : encodeLook(manifest, look);
}

export function generateLook(manifest, rawSeed) {
    const seed = normalizeSeed(rawSeed);
    const shared = decodeLook(manifest, seed);
    if (shared) return shared;
    const look = {};
    for (const slot of SLOTS) {
        // "auto" parts (the hoodie's hood) are only applied by resolveLook.
        look[slot] = pick(seed, slot, manifest.slots[slot].filter((p) => !p.auto));
    }
    for (const slot of COLOR_SLOTS) look[slot] = pick(seed, slot, manifest.colors[slot]);
    if (look.secondary === look.primary) {
        look.secondary = pick(seed, "secondary", manifest.colors.secondary.filter((c) => c.id !== look.primary));
    }
    look.hatY = between(seed, "hatY", -6, 7);
    look.hatRot = between(seed, "hatRot", -9, 9);
    return look;
}

// Applies "this outfit has no belt"-style rules without losing the user's choices.
export function resolveLook(manifest, look) {
    const out = {...look};
    const torso = manifest.slots.torso.find((p) => p.id === out.torso) ?? manifest.slots.torso[0];
    if (torso.collar) out.collar = torso.collar;
    if (torso.noBelt) out.belt = "none";
    if (torso.noEmblem) out.emblem = "none";
    if (manifest.slots.hat.find((p) => p.id === out.hat)?.noTrim) out.trim = "none";
    return out;
}

const WORDS_A = ["frost", "ginger", "jolly", "merry", "snowy", "cocoa", "velvet", "twinkle", "cozy", "sugar", "starry", "mistle", "cinder", "pepper", "aurora", "nutmeg"];
const WORDS_B = ["pine", "bell", "sprout", "mitten", "comet", "clover", "ember", "pickle", "button", "juniper", "waffle", "pebble", "robin", "biscuit", "lantern", "acorn"];

export function randomSeed(random = Math.random) {
    const word = (list) => list[Math.floor(random() * list.length)];
    return `${word(WORDS_A)}-${word(WORDS_B)}-${String(Math.floor(random() * 10000)).padStart(4, "0")}`;
}

// Number of visibly different part/colour combinations (ignores small hat nudges).
export function countLooks(manifest) {
    const colors = COLOR_SLOTS.reduce((n, slot) => n * manifest.colors[slot].length, 1);
    const n = (slot) => manifest.slots[slot].filter((p) => !p.auto).length;
    let total = 0;
    for (const torso of manifest.slots.torso) {
        let collar = torso.collar ? 1 : n("collar");
        let belt = torso.noBelt ? 1 : n("belt");
        let emblem = torso.noEmblem ? 1 : n("emblem");
        total += collar * belt * emblem;
    }
    const heads = manifest.slots.hat.reduce((sum, hat) => sum + (hat.noTrim ? 1 : n("trim")), 0);
    return total * heads * n("arms") * n("legs") * n("boots") * n("accessory") * n("buddy") * colors;
}
