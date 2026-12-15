export function wheelSeats({names, order, finalists}) {
    const drawn = new Set(finalists.length ? finalists : order);
    return names.map((_, seat) => seat).filter((seat) => !drawn.has(seat));
}

export const landingAngle = (index, count) => 1080 - index * 360 / count;
export const diePose = (face) => [[0, 0], [0, 90], [90, 0], [-90, 0], [0, -90], [0, 180]][face - 1];
const turn = (x, y) => `rotateX(${x}deg) rotateY(${y}deg)`;
const palette = ["#9a2341", "#006356", "#392c66", "#b93445", "#064956", "#484284"];

function svg(tag, attributes = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
}

export function gift() {
    const box = svg("svg", {viewBox: "-42 -42 84 84", class: "party-gift"});
    box.append(
        svg("path", {d: "M-28 -8H28V30Q28 34 24 34H-24Q-28 34 -28 30Z", fill: "#d63357"}),
        svg("path", {d: "M-28 0H28V8L-28 4Z", fill: "#94193c"}),
        svg("path", {d: "M-33 -12H33V1H-33Z", fill: "#ff6980"}),
        svg("path", {d: "M-5 -12H5V34H-5Z", fill: "#ffe394"}),
        svg("path", {d: "M0 -12C-38 -11 -17 -53 0 -12C38 -11 17 -53 0 -12Z", fill: "none", stroke: "#ffe394", "stroke-width": 6})
    );
    return box;
}

export function wheel(names, seats) {
    const dial = svg("svg", {viewBox: "-205 -214 410 419", class: "party-wheel"});
    // An invisible full circle keeps the rotor's bounding box centred on the hub,
    // so it turns around the hub whatever the label lengths.
    const rotor = svg("g", {class: "party-rotor"});
    rotor.append(svg("circle", {r: 192, fill: "none"}));
    const count = seats.length || 12;
    const half = Math.PI / count;
    const x = 172 * Math.sin(half);
    const y = -172 * Math.cos(half);
    dial.append(
        svg("circle", {r: 192, fill: "#502d23", stroke: "#ffda8b", "stroke-width": 5}),
        svg("circle", {r: 183, fill: "#0f253e", stroke: "#fff1bd", "stroke-dasharray": "1 17", "stroke-linecap": "round", "stroke-width": 5}),
        rotor
    );
    for (let i = 0; i < count; i++) {
        const segment = svg("g", {transform: `rotate(${i * 360 / count})`});
        const fill = palette[i % palette.length];
        segment.append(count === 1 ? svg("circle", {r: 172, fill}) :
            svg("path", {d: `M0 0L${-x} ${y}A172 172 0 0 1 ${x} ${y}Z`, fill, stroke: "#ffda8b", "stroke-width": count > 100 ? 0 : 1}));
        if (count <= 64) {
            const size = Math.min(20, 380 / count);
            const label = svg("text", {y: -119, fill: "#fff9e6", "font-size": size, "text-anchor": "middle", "font-weight": 750});
            const name = names[seats[i]];
            const limit = count <= 2 ? 9 : Math.min(9, 1.65 * x / size);
            label.textContent = !name ? "✦" : Array.from(name).length > limit ? `#${seats[i] + 1}` : name;
            segment.append(label);
        }
        rotor.append(segment);
    }
    const hub = gift();
    for (const attr of ["x", "y"]) hub.setAttribute(attr, -41);
    for (const attr of ["width", "height"]) hub.setAttribute(attr, 82);
    dial.append(
        svg("circle", {r: 172, fill: "none", stroke: "#ffe394", "stroke-width": 4}),
        svg("circle", {r: 56, fill: "#112441", stroke: "#ffd272", "stroke-width": 6}),
        svg("circle", {r: 47, fill: "none", stroke: "#ffe394"}),
        hub,
        svg("path", {d: "M-16 -205H16L0 -165Z", class: "party-pointer", fill: "#ffcf65", stroke: "#fff4d7", "stroke-width": 4, "stroke-linejoin": "round"})
    );
    return dial;
}

export function die(face) {
    const cube = document.createElement("div");
    cube.className = "party-cube";
    cube.style.transform = face ? turn(...diePose(face)) : turn(-22, 32);
    ["5", "19", "159", "1379", "13579", "134679"].forEach((dots, i) => {
        const side = document.createElement("div");
        const [x, y] = diePose(i + 1);
        side.style.transform = `${turn(-x, -y)} translateZ(var(--radius))`;
        for (const position of dots) {
            const pip = document.createElement("i");
            pip.style.gridArea = `${Math.ceil(position / 3)} / ${1 + (position - 1) % 3}`;
            side.append(pip);
        }
        cube.append(side);
    });
    return cube;
}

// Runs a DOM update inside a native View Transition when the browser has one and
// motion is allowed. Otherwise (no support, Calm mode, reduced motion, hidden
// document) it updates directly. Always resolves with the update's result.
export async function transition(update) {
    const fallback = () => ({result: update(), animated: false, finished: Promise.resolve()});
    if (quiet() || typeof document.startViewTransition !== "function" || document.hidden) return fallback();
    let result, ran = false;
    try {
        const view = document.startViewTransition(() => {
            ran = true;
            result = update();
        });
        await view.updateCallbackDone;
        return {result, animated: true, finished: view.finished.catch(() => {})};
    } catch (error) {
        if (ran) throw error;
        return fallback();
    }
}

export function quiet() {
    return document.documentElement.dataset.calm === "true" || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

let audio;
export function enableSound(enabled) {
    try {
        if (!enabled || quiet()) {
            audio?.close().catch(() => {});
            audio = null;
            return false;
        }
        audio ??= new AudioContext();
        audio.resume().catch(() => {});
        chime([660]);
        return true;
    } catch {
        return false;
    }
}

function chime(notes, options) {
    sound(() => tone(notes, options));
}

// Audio is decoration: any Web Audio failure turns sound off instead of breaking a turn.
function sound(play) {
    if (!audio || quiet()) return;
    try {
        play();
    } catch {
        enableSound(false);
    }
}

function tone(notes, {gap = 0.095, length = 0.38, level = 0.055, delay = 0, attack = 0.01} = {}) {
    notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime + delay + gap * index;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(level, start + attack);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + length + 0.02);
    });
}

// Sleigh bells: quick bright double-strikes with a fixed, slightly swung rhythm.
function bells(delay = 0) {
    [0, .11, .2, .34, .45, .54, .68, .79, .88, 1.02, 1.13, 1.22, 1.4, 1.58].forEach((at, i) =>
        chime([2637 + (i % 3) * 140, 3520], {gap: 0.012, length: 0.16, level: 0.03, delay: delay + at}));
}

function play(node, frames, options) {
    try {
        return node.animate(frames, {fill: "both", ...options}).finished.catch(() => {});
    } catch {
        return Promise.resolve();
    }
}

// The sleigh's flight path across the stage, as percentages (t from 0 to 1).
const flight = t => ({left: -18 + 128 * t, top: 72 - 92 * t + 58 * t * t});

// "Santa's Last Chance": a night sky, Santa's sleigh crossing with a sparkle
// trail and bells, then the title lands letter by letter. Purely decorative
// (aria-hidden, no pointer events): the game itself is already on screen.
export function santaIntro(stage, title) {
    if (quiet() || !stage?.animate) return Promise.resolve();
    const scene = document.createElement("div");
    scene.className = "party-santa";
    scene.setAttribute("aria-hidden", "true");
    const moon = document.createElement("i");
    moon.className = "party-santa-moon";
    scene.append(moon);
    const motions = [play(scene, [{opacity: 0}, {opacity: 1, offset: .09}, {opacity: 1, offset: .82}, {opacity: 0}], {duration: 3800})];
    for (let i = 0; i < 26; i++) {
        const star = document.createElement("i");
        star.className = "party-santa-star";
        star.style.left = `${(i * 37 + 11) % 100}%`;
        star.style.top = `${(i * 53 + 7) % 70}%`;
        scene.append(star);
        motions.push(play(star, [{opacity: 0, transform: "scale(.3)"}, {opacity: 1, transform: "scale(1)"}, {opacity: .4, transform: "scale(.7)"}],
            {duration: 900, delay: 150 + (i % 9) * 120, iterations: 3, direction: "alternate"}));
    }
    const sleigh = document.createElement("img");
    sleigh.className = "party-santa-sleigh";
    sleigh.src = "./assets/deco/santa.svg";
    sleigh.alt = "";
    scene.append(sleigh);
    const path = Array.from({length: 11}, (_, k) => {
        const {left, top} = flight(k / 10);
        return {left: `${left}%`, top: `${top}%`, transform: `rotate(${-14 + 22 * k / 10}deg)`};
    });
    motions.push(play(sleigh, path, {duration: 2500, delay: 200, easing: "cubic-bezier(.35,.1,.45,1)"}));
    for (let k = 1; k < 22; k++) {
        const {left, top} = flight(k / 22);
        const spark = document.createElement("i");
        spark.className = "party-santa-spark";
        spark.style.left = `${left + 3}%`;
        spark.style.top = `${top + 8}%`;
        scene.append(spark);
        motions.push(play(spark, [{opacity: 0, transform: "scale(0)"}, {opacity: 1, transform: "scale(1.2)", offset: .15},
            {opacity: 0, transform: "translateY(60px) scale(.2)"}], {duration: 1200, delay: 200 + 2500 * k / 22}));
    }
    const heading = document.createElement("div");
    heading.className = "party-santa-title";
    Array.from(title).forEach((letter, i) => {
        const glyph = document.createElement("span");
        glyph.textContent = letter;
        heading.append(glyph);
        motions.push(play(glyph, [
            {opacity: 0, transform: "translateY(40px) scale(.3) rotate(-20deg)"},
            {opacity: 1, transform: "translateY(-8px) scale(1.15) rotate(4deg)", offset: .7},
            {opacity: 1, transform: "none"},
        ], {duration: 560, delay: 1100 + i * 38, easing: "cubic-bezier(.2,.8,.3,1.3)"}));
    });
    scene.append(heading);
    stage.append(scene);
    bells(0.2);
    chime([392, 494, 587, 784, 988], {gap: 0.06, length: 1.6, level: 0.04, delay: 1.1, attack: 0.25});
    return Promise.all(motions).then(() => scene.remove());
}

// End of game: firework bursts, a gift shower and a rising fanfare.
export function finaleShow(stage, title) {
    if (quiet() || !stage?.animate) return Promise.resolve();
    const show = document.createElement("div");
    show.className = "party-fireworks";
    show.setAttribute("aria-hidden", "true");
    stage.append(show);
    const motions = [];
    const colors = ["#ffda78", "#ff6788", "#72f6c1", "#9fc4ff", "#fff3c4"];
    [[22, 30, 0], [74, 24, 450], [48, 16, 900], [30, 52, 1350], [70, 50, 1700], [50, 34, 2150]].forEach(([x, y, delay], burst) => {
        for (let i = 0; i < 18; i++) {
            const spark = document.createElement("i");
            spark.className = "party-firework";
            spark.style.left = `${x}%`;
            spark.style.top = `${y}%`;
            spark.style.background = colors[(burst + i) % colors.length];
            show.append(spark);
            const angle = i * Math.PI / 9;
            const reach = 90 + (i % 3) * 30;
            motions.push(play(spark, [
                {opacity: 0, transform: "translate(0, 0) scale(.4)"},
                {opacity: 1, transform: "translate(0, 0) scale(1.4)", offset: .08},
                {opacity: .9, transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) scale(1)`, offset: .6},
                {opacity: 0, transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach + 50}px) scale(.3)`},
            ], {duration: 1300, delay, easing: "cubic-bezier(.1,.7,.3,1)"}));
        }
        chime([1568, 2093], {gap: 0.03, length: 0.5, level: 0.025, delay: delay / 1000});
    });
    for (let i = 0; i < 14; i++) {
        const present = gift();
        present.classList.add("party-falling-gift");
        present.style.left = `${(i * 29 + 5) % 92}%`;
        show.append(present);
        motions.push(play(present, [
            {transform: "translateY(-120px) rotate(0deg)", opacity: 1},
            {transform: `translateY(110vh) rotate(${i % 2 ? 300 : -300}deg)`, opacity: 1},
        ], {duration: 2600 + (i % 5) * 300, delay: 300 + i * 160, easing: "cubic-bezier(.4,0,.8,.6)"}));
    }
    const heading = stage.querySelector(".party-instruction h2");
    if (heading && title) {
        heading.replaceChildren(...Array.from(title).map((letter, i) => {
            const glyph = document.createElement("span");
            glyph.className = "party-wave";
            glyph.textContent = letter;
            motions.push(play(glyph, [{transform: "translateY(0)"}, {transform: "translateY(-14px)"}, {transform: "translateY(0)"}],
                {duration: 700, delay: 200 + i * 55, iterations: 3}));
            return glyph;
        }));
        heading.setAttribute("aria-label", title);
    }
    chime([523, 659, 784, 1047, 784, 1047, 1319, 1568], {gap: 0.13, length: 0.6, level: 0.05});
    chime([262, 330, 392, 523], {gap: 0, length: 2.2, level: 0.03, delay: 1.05, attack: 0.3});
    return Promise.all(motions).then(() => show.remove());
}

export const SPIN_MS = 7200;
export const PAST_EDGE = 0.25; // where the pointer rests, in segments past the edge

// The wheel's script: a small wind-up, a fast whirl, a long slow crawl through the
// last segments and a tease right at the edge before it tips over onto the result.
// Each keyframe's easing shapes the move to the next one.
export function spinFrames(angle, step) {
    const at = (offset, rotation, easing) => ({offset, transform: `rotate(${rotation}deg)`, easing});
    const edge = angle - PAST_EDGE * step; // boundary into the chosen segment
    return [
        at(0, 0, "ease-in-out"),
        at(0.05, -14, "cubic-bezier(.4,0,.2,1)"),
        at(0.42, angle - 2.6 * step, "cubic-bezier(.25,.6,.35,1)"),
        at(0.76, edge - 0.32 * step, "cubic-bezier(.3,.3,.4,1)"),
        at(0.9, edge - 0.04 * step, "ease-in-out"),
        at(0.95, edge - 0.03 * step, "ease-in"),
        at(1, angle),
    ];
}

// A short wooden "tick" for each wheel segment that passes the pointer.
function tick(pitch = 1) {
    sound(() => {
        const start = audio.currentTime;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(1500 * pitch, start);
        oscillator.frequency.exponentialRampToValueAtTime(420, start + 0.035);
        gain.gain.setValueAtTime(0.07, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.045);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.05);
    });
}

// Segment boundaries sit half a segment either side of each label, so the
// number of boundaries that have passed the pointer after turning `degrees` is:
export const crossings = (degrees, count) => Math.floor(degrees / (360 / Math.max(count, 1)) + 0.5);

async function animate(node, frames, duration, easing = "ease-out") {
    if (!node?.animate || quiet()) return;
    try {
        await node.animate(frames, {duration, easing}).finished;
    } catch {
        return;
    }
}

export async function reveal(stage, before, after) {
    if (quiet()) return;
    if (before.phase === "draw") {
        const seats = wheelSeats(before);
        if (seats.length < 2) return; // the last person is simply called, no spin
        const step = 360 / seats.length;
        // Stop just past the chosen segment's leading edge, so the pointer creeps over
        // the line at the very end.
        const angle = landingAngle(seats.indexOf(after.current), seats.length) - (0.5 - PAST_EDGE) * step;
        const rotor = stage.querySelector(".party-rotor");
        const pointer = stage.querySelector(".party-pointer");
        const stop = `rotate(${angle}deg)`;
        rotor.style.transform = stop;
        if (!rotor?.animate) return;
        const spin = rotor.animate(spinFrames(angle, step), {duration: SPIN_MS});
        // Follow the real rotation frame by frame: one tick (and pointer flick) per segment crossing.
        let turned = 0, heading = 0, passed = 0;
        const follow = () => {
            if (spin.playState === "finished" || spin.playState === "idle") return;
            const matrix = getComputedStyle(rotor).transform.match(/matrix\(([^,]+),\s*([^,]+)/);
            if (matrix) {
                const now = Math.atan2(+matrix[2], +matrix[1]) * 180 / Math.PI;
                turned += ((now - heading + 540) % 360) - 180;
                heading = now;
                const crossed = crossings(turned, seats.length);
                if (crossed > passed) {
                    passed = crossed;
                    tick(0.9 + (crossed % 3) * 0.08);
                    pointer?.animate?.([{transform: "rotate(-16deg)"}, {transform: "rotate(0)"}], {duration: 150, easing: "ease-out"});
                }
            }
            requestAnimationFrame(follow);
        };
        if (typeof getComputedStyle === "function") requestAnimationFrame(follow);
        try {
            await spin.finished;
        } catch {
            return;
        }
    } else if (before.phase === "roll") {
        const [x, y] = diePose(after.face);
        const cube = stage.querySelector(".party-cube");
        cube.style.transform = turn(x, y);
        // Anticipation, a high tumble with rattles, a squash on landing, then the impact.
        await animate(cube, [
            {transform: turn(-22, 32)},
            {transform: `scale(.9) ${turn(-30, 24)}`, offset: 0.4},
            {transform: `scale(.92) ${turn(-14, 40)}`, offset: 0.7},
            {transform: `scale(.88) ${turn(-26, 30)}`},
        ], 260, "ease-in-out");
        [0.12, 0.3, 0.45, 0.58, 0.68, 0.76, 0.83].forEach(at => setTimeout(() => tick(0.7), at * 1500));
        await animate(cube, [
            {transform: `scale(.88) ${turn(-26, 30)}`},
            {transform: `translateY(-48%) scale(1.08) ${turn(300, 400)}`, offset: 0.4},
            {transform: `translateY(-6%) ${turn(x + 700, y + 1060)}`, offset: 0.74},
            {transform: `translateY(0) scale(1.06, .86) ${turn(x + 720, y + 1080)}`, offset: 0.84},
            {transform: `translateY(-7%) scale(.97, 1.04) ${turn(x + 722, y + 1078)}`, offset: 0.92},
            {transform: turn(x + 720, y + 1080)},
        ], 1500, "cubic-bezier(.3,.1,.3,1)");
        // Hold on the landed die so the impact is seen before the turn moves on.
        if (impact(stage.querySelector(".party-art"), cube)) await new Promise(resolve => setTimeout(resolve, 520));
    }
}

function impact(art, cube) {
    if (quiet() || !art?.animate || typeof document.createElement !== "function") return false;
    thud();
    cube.classList?.add("party-landed");
    animate(art, [
        {transform: "translate(0, 0)"}, {transform: "translate(-6px, 3px)"}, {transform: "translate(5px, -2px)"},
        {transform: "translate(-3px, 1px)"}, {transform: "translate(0, 0)"},
    ], 280, "linear");
    const ring = document.createElement("i");
    ring.className = "party-impact";
    art.append(ring);
    animate(ring, [{transform: "scale(.2)", opacity: .95}, {transform: "scale(2.6)", opacity: 0}], 700).then(() => ring.remove());
    for (let i = 0; i < 12; i++) {
        const spark = document.createElement("i");
        spark.className = "party-impact-spark";
        const angle = i * Math.PI / 6 + 0.3;
        art.append(spark);
        animate(spark, [
            {transform: "translate(-50%, -50%) scale(1)", opacity: 1},
            {transform: `translate(calc(-50% + ${Math.cos(angle) * 170}px), calc(-50% + ${Math.sin(angle) * 170}px)) scale(.2)`, opacity: 0},
        ], 650 + (i % 4) * 70, "cubic-bezier(.1,.7,.3,1)").then(() => spark.remove());
    }
    return true;
}

function thud() {
    sound(() => {
        const start = audio.currentTime;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.frequency.setValueAtTime(150, start);
        oscillator.frequency.exponentialRampToValueAtTime(48, start + 0.22);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.32);
    });
}

const ruleMotions = [
    ["translateX(140%)", "translateX(0)"],
    ["rotateY(180deg)", "rotateY(0)"],
    ["translateX(-140%)", "translateX(0)"],
    ["scale(.4)", "scale(1.25)", "scale(1)"],
    ["translateY(-95%)", "translateY(12%)", "translateY(0)"],
    ["rotate(-18deg)", "rotate(18deg)", "rotate(-12deg)", "rotate(12deg)", "rotate(0)"],
];

function spotlight(art) {
    const rays = svg("svg", {viewBox: "-100 -100 200 200"});
    Object.assign(rays.style, {position: "absolute", width: "120%", pointerEvents: "none"});
    for (let i = 0; i < 16; i++) {
        rays.append(svg("path", {d: "M0 0L-8 -95L8 -95Z", transform: `rotate(${i * 22.5})`, fill: "#ffda8b"}));
    }
    art.prepend(rays);
    animate(rays, [
        {opacity: 0, transform: "scale(.4) rotate(-30deg)"},
        {opacity: .3, transform: "scale(.88) rotate(-15deg)", offset: .35},
        {opacity: 0, transform: "scale(1.35) rotate(5deg)"}
    ], 1800).then(() => rays.remove());
}

export function celebrate(stage, before, after, transitioned = false, titles = {}) {
    if (quiet() || !stage.animate) return;
    const entering = !before.finalists.length && after.finalists.length > 0;
    const ending = before.phase !== "finished" && after.phase === "finished";
    const finale = entering || ending;
    if (entering) santaIntro(stage, titles.finale ?? "");
    if (ending) finaleShow(stage, titles.finished);
    const rule = stage.querySelector(".party-rule");
    if (rule) animate(rule, {transform: ruleMotions[after.face - 1]}, 620);
    if (!transitioned) animate(stage.querySelector(".party-instruction"), [
        {opacity: 0, transform: finale ? "scale(.68)" : "translateY(14px)"},
        {opacity: 1, transform: "none"},
    ], finale ? 840 : 340);
    if (!finale && !rule && before.phase !== "draw") return;
    if (finale) spotlight(stage.querySelector(".party-art"));
    if (!finale) chime([659, 880]); // the intro and the end show bring their own music
    for (let i = 0; i < (finale ? 60 : 16); i++) {
        const spark = document.createElement("i");
        spark.className = "party-particle";
        spark.style.left = `${(i * 37) % 100}%`;
        spark.style.background = ["#ffda78", "#ff6788", "#72f6c1"][i % 3];
        stage.append(spark);
        animate(spark, [
            {transform: "translateY(0)", opacity: 1},
            {transform: `translate(${i % 2 ? 48 : -48}px, 64vh) rotate(540deg)`, opacity: 0}
        ], (finale ? 1900 : 900) + i % 7 * 90, "ease-in").then(() => spark.remove());
    }
}
