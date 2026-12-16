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
    const dial = svg("svg", {viewBox: "-330 -214 535 419", class: "party-wheel"});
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
    dial.prepend(elf());
    return dial;
}

// The elf who pushes the wheel: an original little helper on the wheel's lower
// left, hands on the rim. It leans back while the power charges and shoves on Push.
function elf() {
    const group = svg("g", {class: "party-elf"});
    const parts = [
        ["path", {d: "M-300 186 L-282 150 L-262 150 L-250 186 Z", fill: "#0b6b4f"}], // legs
        ["path", {d: "M-306 190 Q-300 180 -288 186 L-288 192 Z M-256 186 Q-244 180 -236 190 L-254 192 Z", fill: "#7a2e1d"}], // curly shoes
        ["path", {d: "M-300 156 Q-302 92 -268 86 Q-236 92 -238 156 Z", fill: "#11845f"}], // tunic
        ["rect", {x: -301, y: 128, width: 64, height: 9, rx: 3, fill: "#9a2341"}], // belt
        ["rect", {x: -275, y: 127, width: 12, height: 11, rx: 2, fill: "#ffd272"}], // buckle
        ["path", {d: "M-250 100 Q-210 104 -152 128", stroke: "#11845f", "stroke-width": 12, "stroke-linecap": "round", fill: "none"}], // arm
        ["path", {d: "M-262 112 Q-214 124 -160 146", stroke: "#0e7352", "stroke-width": 12, "stroke-linecap": "round", fill: "none"}], // arm
        ["circle", {cx: -150, cy: 128, r: 8, fill: "#f1c3a0"}], // hands on the rim
        ["circle", {cx: -158, cy: 147, r: 8, fill: "#f1c3a0"}],
        ["path", {d: "M-296 64 L-312 50 L-292 58 Z M-240 64 L-224 50 L-244 58 Z", fill: "#f1c3a0"}], // pointy ears
        ["circle", {cx: -268, cy: 64, r: 26, fill: "#f6d2b3"}], // face
        ["circle", {cx: -277, cy: 61, r: 3.2, fill: "#2a1a1a"}],
        ["circle", {cx: -259, cy: 61, r: 3.2, fill: "#2a1a1a"}],
        ["path", {d: "M-276 74 Q-268 81 -260 74", stroke: "#9a2341", "stroke-width": 3, fill: "none", "stroke-linecap": "round"}],
        ["circle", {cx: -283, cy: 71, r: 4, fill: "#f2a0a8", opacity: 0.7}],
        ["circle", {cx: -253, cy: 71, r: 4, fill: "#f2a0a8", opacity: 0.7}],
        ["path", {d: "M-296 50 Q-268 30 -240 50 L-252 24 Q-262 -6 -300 -10 Q-276 8 -286 26 Z", fill: "#11845f"}], // hat
        ["path", {d: "M-298 50 Q-268 36 -238 50", stroke: "#fff6e0", "stroke-width": 8, "stroke-linecap": "round", fill: "none"}],
        ["circle", {cx: -301, cy: -10, r: 7, fill: "#fff6e0"}], // pompom
    ];
    for (const [tag, attributes] of parts) group.append(svg(tag, attributes));
    return group;
}

function shove(figure, force) {
    if (!figure?.animate || quiet()) return;
    figure.animate([
        {transform: `translateX(${-6 - 10 * force}px) rotate(${-6 - 8 * force}deg)`},
        {transform: `translateX(${10 + 22 * force}px) rotate(${6 + 8 * force}deg)`, offset: 0.25, easing: "cubic-bezier(.2,.9,.3,1)"},
        {transform: `translateX(${6 + 14 * force}px) rotate(${3 + 4 * force}deg)`, offset: 0.5},
        {transform: "none"},
    ], {duration: 1100, easing: "ease-out"});
}

// Power meter for the push: a bar that rises and falls until the player presses
// Push!. The elf leans back with it. stop() returns the force in [0, 1].
export function charge(stage) {
    if (quiet()) return null;
    const art = stage.querySelector(".party-art");
    const figure = stage.querySelector(".party-elf");
    if (!art || typeof document === "undefined") return null;
    const meter = document.createElement("div");
    meter.className = "party-power";
    meter.setAttribute("aria-hidden", "true");
    const fill = document.createElement("i");
    meter.append(fill);
    art.append(meter);
    const start = performance.now();
    let value = 0, running = true;
    const step = now => {
        if (!running || quiet()) return;
        value = (1 - Math.cos(2 * Math.PI * (now - start) / 1600)) / 2;
        fill.style.height = `${Math.round(value * 100)}%`;
        fill.style.background = `hsl(${120 - 120 * value} 85% 55%)`;
        if (figure) figure.style.transform = `translateX(${-12 * value}px) rotate(${-10 * value}deg)`;
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return {
        stop() {
            running = false;
            if (figure) figure.style.transform = "";
            meter.classList.add("party-power-locked");
            return value;
        },
    };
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
    // The CSS cube is the fallback; when WebGL and the 3D module are available the
    // same spot shows the three.js die instead.
    const holder = document.createElement("div");
    holder.className = "party-dice";
    holder.append(cube);
    requestAnimationFrame(() => upgrade(holder, face));
    return holder;
}

let dice3d;
function upgrade(holder, face) {
    if (!holder.isConnected) return;
    dice3d ??= import("./dice3d.js").catch(() => null);
    dice3d.then(module => {
        if (module && holder.isConnected && module.mount(holder, face)) {
            holder.dice3d = module;
            holder.classList.add("is-3d");
        }
    });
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

// Wheel physics. The push leaves the wheel turning at w0 degrees per second;
// bearing friction (mu, constant) and air drag (DRAG, proportional to speed)
// slow it down:   dw/dt = -mu - DRAG * w
// so it decelerates smoothly and monotonically: no stall, no restart. The
// result is already drawn, so the motion is fitted to it: a stronger push
// spins longer and for more laps, and w0 is tuned so the coast ends exactly
// inside the chosen segment.
export const DRAG = 0.25;
const coast = (w0, mu) => {
    const duration = Math.log(1 + DRAG * w0 / mu) / DRAG;
    const angle = t => ((w0 + mu / DRAG) * (1 - Math.exp(-DRAG * Math.min(t, duration))) - mu * Math.min(t, duration)) / DRAG;
    const speed = t => t >= duration ? 0 : (w0 + mu / DRAG) * Math.exp(-DRAG * t) - mu / DRAG;
    return {w0, mu, duration, angle, speed, total: angle(duration)};
};

// `index`/`count`: the chosen segment; `force` in [0, 1] from the power meter.
export function wheelMotion(index, count, force) {
    const step = 360 / count;
    const strength = Math.min(1, Math.max(0, force));
    const seconds = 12.5 + 5.5 * strength;
    const nominal = 260 + 920 * strength;
    const mu = DRAG * nominal / (Math.exp(DRAG * seconds) - 1);
    // Where in the segment it stops varies with the push, never on a boundary.
    const inside = ((strength * 7919) % 1 - 0.5) * 0.6 * step;
    const base = (((-index * step + inside) % 360) + 360) % 360;
    const laps = Math.max(2, Math.round((coast(nominal, mu).total - base) / 360));
    const total = base + 360 * laps;
    let lo = 1, hi = 1e5;
    for (let i = 0; i < 100; i++) {
        const mid = (lo + hi) / 2;
        if (coast(mid, mu).total < total) lo = mid;
        else hi = mid;
    }
    return {...coast(lo, mu), total};
}

// A short wooden "tick" for each wheel segment that passes the pointer.
function tick(pitch = 1, level = 1) {
    sound(() => {
        const start = audio.currentTime;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(1500 * pitch, start);
        oscillator.frequency.exponentialRampToValueAtTime(420, start + 0.035);
        gain.gain.setValueAtTime(0.07 * level, start);
        gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.045);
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

export async function reveal(stage, before, after, labels = {}) {
    if (quiet()) return;
    if (before.phase === "draw") {
        const seats = wheelSeats(before);
        if (seats.length < 2) return; // the last person is simply called, no spin
        const force = Number(stage.dataset?.force ?? 0.5);
        const motion = wheelMotion(seats.indexOf(after.current), seats.length, force);
        const rotor = stage.querySelector(".party-rotor");
        const pointer = stage.querySelector(".party-pointer");
        const stop = `rotate(${motion.total}deg)`;
        rotor.style.transform = stop;
        if (!rotor?.animate) return;
        shove(stage.querySelector(".party-elf"), force);
        // Sample the physics densely; linear steps between samples read as one smooth curve.
        const samples = 240;
        const frames = Array.from({length: samples + 1}, (_, k) =>
            ({transform: `rotate(${motion.angle(motion.duration * k / samples)}deg)`}));
        const spin = rotor.animate(frames, {duration: motion.duration * 1000, easing: "linear"});
        // Follow the real rotation frame by frame: one tick (and pointer flick) per segment crossing.
        let turned = 0, heading = 0, passed = 0;
        const follow = () => {
            if (spin.playState === "finished" || spin.playState === "idle") return;
            const matrix = getComputedStyle(rotor).transform.match(/matrix\(([^,]+),\s*([^,]+)/);
            if (matrix) {
                const now = Math.atan2(+matrix[2], +matrix[1]) * 180 / Math.PI;
                const before = turned;
                turned += ((now - heading + 540) % 360) - 180;
                heading = now;
                const speed = Math.abs(turned - before); // degrees this frame
                const crossed = crossings(turned, seats.length);
                if (crossed > passed) {
                    passed = crossed;
                    // Loud and snappy at full speed, small soft ticks as it crawls.
                    const level = Math.min(1, Math.max(0.2, speed / 12));
                    tick(0.75 + 0.3 * level, level);
                    pointer?.animate?.([{transform: `rotate(${-6 - 12 * level}deg)`}, {transform: "rotate(0)"}],
                        {duration: 120 + 160 * (1 - level), easing: "ease-out"});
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
        const holder = stage.querySelector(".party-dice");
        if (holder?.dataset) holder.dataset.rolling = "true";
        if (holder?.dice3d) await roll3d(stage, holder, after.face, labels);
        else await rollShow(stage, cube, x, y, after.face, labels);
        // Hold on the landed die so the result is seen before the turn moves on.
        if (impact(stage.querySelector(".party-art"), cube, after.face)) await wait(900);
    }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Comic speech bubble over the die: the room is meant to shout along.
function shout(art, text, tilt) {
    if (!text || typeof document === "undefined" || typeof document.createElement !== "function" || !art?.append) return;
    const bubble = document.createElement("div");
    bubble.className = "party-shout";
    bubble.setAttribute("aria-hidden", "true");
    bubble.style.setProperty("--tilt", `${tilt}deg`);
    bubble.textContent = text;
    art.append(bubble);
    animate(bubble, [
        {opacity: 0, transform: `translate(-50%, 20px) scale(.2) rotate(${tilt}deg)`},
        {opacity: 1, transform: `translate(-50%, 0) scale(1.15) rotate(${-tilt / 2}deg)`, offset: .18},
        {opacity: 1, transform: `translate(-50%, 0) scale(1) rotate(${tilt}deg)`, offset: .3},
        {opacity: 1, transform: `translate(-50%, -4px) scale(1.04) rotate(${tilt}deg)`, offset: .8},
        {opacity: 0, transform: `translate(-50%, -30px) scale(.9) rotate(${tilt}deg)`},
    ], 1150, "ease-out").then(() => bubble.remove());
}

// The three.js roll (about 11 s): shaken in a cup while the bubbles egg the table
// on, thrown, five bounces, a slowing tumble with a clack per face, a teeter on
// an edge, then it falls onto the recorded face.
async function roll3d(stage, holder, face, labels) {
    const art = stage.querySelector(".party-art");
    const shouts = labels.shout ?? ["Shake it…", "Shout your number!", "Roll it good!"];
    const timers = [];
    const later = (ms, cue) => timers.push(setTimeout(() => quiet() || cue(), ms));
    // After a player-stopped tumble the die is thrown straight away; the shouting already happened.
    if (!holder.tumbling) {
        shouts.forEach((text, i) => later(200 + i * 1050, () => shout(art, text, [-7, 6, -4][i % 3])));
        let at = 0;
        for (let i = 0; i < 20; i++) {
            at += 250 - i * 9;
            later(at, () => tick(0.55 + (i % 4) * 0.05));
        }
    }
    holder.tumbling = false;
    try {
        await holder.dice3d.play(holder, face, {
            cancelled: quiet,
            cue: (kind, level) => kind === "bounce" ? thud(level * 0.7) : kind === "clack" ? tick(0.5) : null,
        });
    } finally {
        timers.forEach(clearTimeout);
    }
}

// The roll as a little show, so the table has time to shout:
// 1. shake the die in a cup while three bubbles egg everyone on (about 2.7 s),
// 2. wind up and throw it across the table, three bounces and a clack each time,
// 3. it teeters on an edge, wobbling one way then the other,
// 4. and flops onto the recorded face. The face never changes: only the drama.
// Let the die tumble until the player stops it. Nothing is drawn yet: the
// result is rolled only when they press Stop. Returns false in Calm mode or
// with reduced motion, where the button simply rolls.
export function tumble(stage, labels = {}) {
    if (quiet()) return false;
    const holder = stage.querySelector(".party-dice");
    const art = stage.querySelector(".party-art");
    if (!holder) return false;
    const [first, second] = labels.shout ?? ["Shout your number!", "Hit stop!"];
    shout(art, first, -6);
    setTimeout(() => holder.tumbling && !quiet() && shout(art, second, 5), 1300);
    holder.tumbling = true;
    holder.dataset.tumbling = "true";
    if (holder.dice3d?.tumble(holder, {cue: () => tick(0.5, 0.6)})) return true;
    const cube = holder.querySelector(".party-cube");
    holder.spin = cube?.animate?.([{transform: turn(0, 0)}, {transform: turn(360, 720)}], {duration: 700, iterations: Infinity});
    return true;
}

async function rollShow(stage, cube, x, y, face, labels) {
    const holder = stage.querySelector(".party-dice");
    if (holder?.spin) {
        holder.spin.cancel();
        holder.spin = null;
    }
    const art = stage.querySelector(".party-art");
    const pose = (dx, dy, rx, ry, scale = "") => `translate(${dx}%, ${dy}%) ${scale} ${turn(rx, ry)}`;
    const shouts = labels.shout ?? ["Shake it…", "Shout your number!", "Roll it good!"];
    // Every cue is a timer; whatever hasn't fired when the show ends (or is cut short) is dropped.
    const timers = [];
    const later = (ms, cue) => timers.push(setTimeout(() => quiet() || cue(), ms));
    try {
        await show();
    } finally {
        timers.forEach(clearTimeout);
    }
    async function show() {
        shouts.forEach((text, i) => later(120 + i * 880, () => shout(art, text, [-7, 6, -4][i % 3])));
        // 1. Shaking: growing jitter and an accelerating rattle.
        const jitter = [];
        for (let i = 0; i <= 24; i++) {
            const grow = 0.3 + 0.7 * i / 24;
            const side = i % 2 ? 1 : -1;
            jitter.push({transform: pose(side * 9 * grow, (i % 3 - 1) * 6 * grow, -22 + side * 28 * grow, 32 + side * 40 * grow, `scale(${0.92 + 0.06 * grow})`)});
        }
        jitter.push({transform: pose(0, 0, -22, 32)});
        let at = 0;
        for (let i = 0; i < 18; i++) {
            at += 230 - i * 10;
            later(at, () => tick(0.55 + (i % 4) * 0.05));
        }
        await animate(cube, jitter, 2700, "linear");
        // 2. Wind up, then the throw with three bounces.
        const clacks = [0.38, 0.66, 0.84];
        clacks.forEach(offset => later(300 + offset * 1700, () => thud(0.5)));
        await animate(cube, [
            {transform: pose(0, 0, -22, 32)},
            {transform: pose(-70, -20, -60, 0, "scale(.9)"), offset: .15, easing: "cubic-bezier(.3,0,.2,1)"},
            {transform: pose(-30, -150, 260, 300, "scale(1.12)"), offset: .26, easing: "ease-in"},
            {transform: pose(10, 0, 520, 560, "scale(1.15, .8)"), offset: .38, easing: "ease-out"},
            {transform: pose(30, -70, 700, 760), offset: .52, easing: "ease-in"},
            {transform: pose(42, 0, x + 360 + 60, y + 720 - 40, "scale(1.1, .86)"), offset: .66, easing: "ease-out"},
            {transform: pose(30, -24, x + 360 + 50, y + 720 + 30), offset: .75, easing: "ease-in"},
            {transform: pose(14, 0, x + 360 + 40, y + 720, "scale(1.05, .92)"), offset: .84, easing: "ease-out"},
            {transform: pose(6, 0, x + 360 + 42, y + 720)},
        ], 2000);
        // 3. Teetering on an edge: which way will it fall?
        await animate(cube, [
            {transform: pose(6, 0, x + 360 + 42, y + 720)},
            {transform: pose(5, -2, x + 360 + 38, y + 720), offset: .2},
            {transform: pose(2, -1, x + 360 - 30, y + 720), offset: .45},
            {transform: pose(4, -2, x + 360 + 32, y + 720), offset: .65},
            {transform: pose(1, -1, x + 360 + 8, y + 720), offset: .85},
            {transform: pose(0, 0, x + 360, y + 720, "scale(1.12, .84)")},
        ], 1500, "ease-in-out");
        // 4. Flop onto the face, with a squash and rebound.
        await animate(cube, [
            {transform: pose(0, 0, x + 360, y + 720, "scale(1.12, .84)")},
            {transform: pose(0, -8, x + 360, y + 720, "scale(.94, 1.08)"), offset: .5},
            {transform: turn(x, y)},
        ], 260, "ease-out");
    }
}

function impact(art, cube, face) {
    if (quiet() || !art?.animate || typeof document.createElement !== "function") return false;
    thud();
    if (face) {
        const burst = document.createElement("strong");
        burst.className = "party-face-burst";
        burst.setAttribute("aria-hidden", "true");
        burst.textContent = `${face}!`;
        art.append(burst);
        animate(burst, [
            {opacity: 0, transform: "translate(-50%, -50%) scale(.2) rotate(-25deg)"},
            {opacity: 1, transform: "translate(-50%, -50%) scale(1.35) rotate(8deg)", offset: .25},
            {opacity: 1, transform: "translate(-50%, -50%) scale(1) rotate(-4deg)", offset: .45},
            {opacity: 0, transform: "translate(-50%, -120%) scale(1.1) rotate(-4deg)"},
        ], 1100, "ease-out").then(() => burst.remove());
    }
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

function thud(level = 1) {
    sound(() => {
        const start = audio.currentTime;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.frequency.setValueAtTime(150 + (1 - level) * 120, start);
        oscillator.frequency.exponentialRampToValueAtTime(48, start + 0.22);
        gain.gain.setValueAtTime(0.18 * level, start);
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
