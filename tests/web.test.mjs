// Run with: node --test tests/   (Node is only needed for these tests, not to use the app.)
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {STRINGS} from "../web/js/i18n.js";
import {countLooks, generateLook, randomSeed, resolveLook, SLOTS} from "../web/js/look.js";
import {buildPrompt} from "../web/js/prompt.js";

const read = (path) => readFileSync(new URL(`../web/${path}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("assets/elf/manifest.json"));

test("/elf-all forwards the requested folder argument", () => {
    const prompt = readFileSync(new URL("../.github/prompts/elf-all.prompt.md", import.meta.url), "utf8");
    assert.match(prompt, /User input: \$ARGUMENTS/);
});

test("a seed always gives the same elf", () => {
    assert.deepEqual(generateLook(manifest, "Frost Pine"), generateLook(manifest, "frost-pine"));
});

test("random seeds give almost entirely unique elves", () => {
    let n = 0;
    const random = () => ((n = (n * 48271 + 12345) % 2147483647) / 2147483647);
    const looks = new Set(Array.from({length: 2000}, () => JSON.stringify(resolveLook(manifest, generateLook(manifest, randomSeed(random))))));
    assert.ok(looks.size > 1990, `only ${looks.size} unique`);
    assert.ok(countLooks(manifest) > 1e9);
});

test("every part of every slot can be rolled", () => {
    const seen = Object.fromEntries(SLOTS.map((slot) => [slot, new Set()]));
    for (let i = 0; i < 3000; i++) {
        const look = generateLook(manifest, `seed-${i}`);
        for (const slot of SLOTS) seen[slot].add(look[slot]);
    }
    for (const slot of SLOTS) {
        const expected = manifest.slots[slot].filter((p) => !p.auto).length;
        assert.equal(seen[slot].size, expected, slot);
    }
});

test("adding a part only changes elves that roll the new part", () => {
    const bigger = structuredClone(manifest);
    bigger.slots.hat.push({id: "brand-new", en: "x", fr: "x", file: null});
    for (let i = 0; i < 200; i++) {
        const after = generateLook(bigger, `s${i}`).hat;
        if (after !== "brand-new") assert.equal(after, generateLook(manifest, `s${i}`).hat);
    }
});

test("both languages define the same strings, and the page only uses known keys", () => {
    assert.deepEqual(Object.keys(STRINGS.fr).sort(), Object.keys(STRINGS.en).sort());
    for (const [, key] of read("index.html").matchAll(/data-i18n(?:-\w+)?="(\w+)"/g)) assert.ok(STRINGS.en[key], key);
});

test("the AI prompt asks for an edit and names only parts that are present", () => {
    for (let i = 0; i < 300; i++) {
        const look = resolveLook(manifest, generateLook(manifest, `p${i}`));
        const prompt = buildPrompt(manifest, look, "en", "Sam");
        assert.match(prompt, /^Edit the attached image/);
        assert.doesNotMatch(prompt, /turn me|#[0-9a-f]{6}|no (belt|collar|companion|chest|trim)|empty hands|undefined/i);
        assert.equal(prompt.includes('"SAM"'), look.torso === "jersey");
    }
});

/* ---------- WCAG contrast ---------- */
const hex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const luminance = (rgb) => rgb
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
const css = read("styles.css");
const tokens = (selector) => {
    const body = css.slice(css.indexOf(selector + " {")).split("}")[0];
    return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v]));
};

for (const [theme, selector] of [["light", ":root"], ["dark", ':root[data-theme="dark"]']]) {
    test(`${theme} theme meets WCAG AA, even through the glass`, () => {
        const t = tokens(selector);
        const [r, g, b, a] = t.glass.match(/[\d.]+/g).map(Number);
        // Worst-case backdrops: every sky colour, plus white snow and the garland bulbs.
        const behind = [t["sky-1"], t["sky-2"], t["sky-3"], t["sky-base"], "#ffffff", "#ef4444", "#22c55e"].map(hex);
        const surfaces = [...behind.map((under) => under.map((c, i) => [r, g, b][i] * a + c * (1 - a))), hex(t.solid), hex(t.field)];
        for (const surface of surfaces) {
            for (const name of ["text", "muted"]) assert.ok(ratio(hex(t[name]), surface) >= 4.5, `${name} on ${surface}: ${ratio(hex(t[name]), surface)}`);
            for (const name of ["control-border", "focus"]) assert.ok(ratio(hex(t[name]), surface) >= 3, `${name} on ${surface}: ${ratio(hex(t[name]), surface)}`);
        }
        assert.ok(ratio(hex(t["accent-text"]), hex(t.accent)) >= 4.5, "accent button");
        assert.ok(ratio(hex(t["success-text"]), hex(t.success)) >= 4.5, "success button");
    });
}

test("a customized elf gets a seed that reproduces it", async () => {
    const {seedOf} = await import("../web/js/look.js");
    const look = generateLook(manifest, "frost-pine-0421");
    assert.equal(seedOf(manifest, "frost-pine-0421", look), "frost-pine-0421");

    const custom = {...look, hat: "crown", trim: "holly", primary: manifest.colors.primary.at(-1).id, hatY: -70, hatRot: 30};
    const seed = seedOf(manifest, "frost-pine-0421", custom);
    assert.match(seed, /^\d+$/);
    assert.deepEqual(generateLook(manifest, seed), custom);
    assert.deepEqual(generateLook(manifest, ` ${seed} `), custom);
});

test("every part, colour and hat position survives a shared seed", async () => {
    const {seedOf} = await import("../web/js/look.js");
    const base = generateLook(manifest, "base");
    const variants = [{hatY: 40, hatRot: -30}, {hatY: 0, hatRot: 0}];
    for (const slot of SLOTS) for (const part of manifest.slots[slot].filter((p) => !p.auto)) variants.push({[slot]: part.id});
    for (const slot of ["primary", "secondary", "accent", "tights"]) for (const color of manifest.colors[slot]) variants.push({[slot]: color.id});
    for (const change of variants) {
        const look = {...base, ...change};
        assert.deepEqual(generateLook(manifest, seedOf(manifest, "base", look)), look, JSON.stringify(change));
    }
});

test("any number typed as a seed gives a complete, repeatable elf", () => {
    for (const seed of ["0", "7", "42", "123456789", "0042", "9".repeat(24), "31415926535897932384626433832795"]) {
        const look = generateLook(manifest, seed);
        assert.deepEqual(generateLook(manifest, seed), look);
        for (const slot of SLOTS) assert.ok(manifest.slots[slot].some((p) => p.id === look[slot] && !p.auto), `${seed} ${slot}`);
        assert.ok(look.hatY >= -70 && look.hatY <= 40 && look.hatRot >= -30 && look.hatRot <= 30);
    }
    const looks = new Set(Array.from({length: 500}, (_, i) => JSON.stringify(generateLook(manifest, String(i)))));
    assert.ok(looks.size > 495, `only ${looks.size} unique`);
});

test("the photo crop frame starts on the whole photo and stays inside it", async () => {
    const {cropHeight, cropZoom, moveCrop, resizeCrop, wholeCrop} = await import("../web/js/crop.js");
    const wide = wholeCrop(1600, 900);
    assert.deepEqual(wide, {x: 440, y: 0, w: 720});
    assert.equal(cropHeight(wide), 900);
    const tall = wholeCrop(800, 2000);
    assert.deepEqual(tall, {x: 0, y: 500, w: 800});

    const moved = moveCrop(wide, -5000, 300, 1600, 900);
    assert.deepEqual(moved, {x: 0, y: 0, w: 720});

    const zoomed = resizeCrop(wide, 360, 1600, 900);
    assert.deepEqual(zoomed, {x: 620, y: 225, w: 360});
    assert.equal(cropZoom(zoomed, 1600, 900), 2);
    assert.deepEqual(resizeCrop(moveCrop(zoomed, 5000, 5000, 1600, 900), 5000, 1600, 900), {x: 880, y: 0, w: 720});
    assert.equal(resizeCrop(wide, 1, 1600, 900).w, 32);
});
