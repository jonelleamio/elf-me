// A real 3D die for Dice of Destiny, drawn with the vendored three.js bundle.
//
// The roll is a scripted performance, not a physics simulation: the result is
// already recorded before it starts, so every frame is computed from the time
// and the recorded face. It always ends with that face on top.
import {
    CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFSoftShadowMap,
    PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, RoundedBoxGeometry, SRGBColorSpace, Scene,
    ShadowMaterial, Vector3, WebGLRenderer,
} from "../vendor/three.min.js";

const SIZE = 1.6;
const ROUND = 0.22;
const YAW = 0.42; // final heading, so two side faces show as well as the top
const PIP_COLOR = "#9a2341";
const deg = Math.PI / 180;

// BoxGeometry face order is +x, -x, +y, -y, +z, -z. Opposite faces sum to 7.
const FACES = [3, 4, 1, 6, 2, 5];
// Rotation that brings each value to the top (+y), as [axis, angle].
const UP = {1: ["x", 0], 6: ["x", 180], 2: ["x", -90], 5: ["x", 90], 3: ["z", 90], 4: ["z", -90]};

// Timeline in seconds.
export const T = {
    shake: 3.2,        // shaken in a cup while the room shouts
    throw: 3.2,        // leaves the hand
    contacts: [4.35, 5.15, 5.7, 6.05, 6.3], // bounces, each lower
    rolled: 9.4,       // stops tumbling, balanced on an edge
    teeter: 11.0,      // done wobbling, falls flat
    end: 11.35,
};

// Framed so every pose of the throw, bounces and tumble stays inside the canvas
// (tests/dice3d.test.mjs checks it). Narrow, phone-shaped canvases zoom out.
export const CAMERA = {fov: 36, position: [0, 8.5, 9.8], target: [0, 1, 0], zoom: aspect => Math.min(1, aspect / 1.2)};

const axis = {x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1)};
const turn = (name, radians) => new Quaternion().setFromAxisAngle(axis[name], radians);
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = u => u * u * (3 - 2 * u);
const wave = (t, f, phase = 0) => Math.sin(t * f * 2 * Math.PI + phase);

const TUMBLE = 1350; // degrees of rolling between the throw and the edge (15 faces)

// Rolling angle (degrees about the die's own z): starts at 45 + TUMBLE, slows
// down like a heavy die and ends balanced on an edge (45). Then it rocks and
// falls flat (0). Each multiple of 90 crossed on the floor is a face clack.
export function roll(t) {
    if (t <= T.throw) return 45 + TUMBLE;
    if (t <= T.rolled) {
        const u = (t - T.throw) / (T.rolled - T.throw);
        return 45 + TUMBLE * (1 - u) ** 1.8;
    }
    if (t <= T.teeter) {
        // Teeter on the edge: lean back, lean over, back again, then let go.
        const u = (t - T.rolled) / (T.teeter - T.rolled);
        const keys = [[0, 45], [0.22, 57], [0.45, 38], [0.66, 51], [0.84, 42], [1, 41]];
        for (let i = 1; i < keys.length; i++) {
            if (u <= keys[i][0]) {
                const [a, from] = keys[i - 1];
                const [b, to] = keys[i];
                return from + (to - from) * smooth((u - a) / (b - a));
            }
        }
    }
    const u = clamp((t - T.teeter) / (T.end - T.teeter));
    return 41 * (1 - u * u); // gravity: slow start, fast finish
}

// Height of the die's centre when its lowest point touches the floor, for any
// orientation: the lowest of the eight rounded corners, plus the corner radius.
const corner = new Vector3();
export function contact(q) {
    const half = SIZE / 2 - ROUND;
    let lowest = Infinity;
    for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? half : -half, i & 2 ? half : -half, i & 4 ? half : -half).applyQuaternion(q);
        lowest = Math.min(lowest, corner.y);
    }
    return ROUND - lowest;
}

// Extra height in the air: the throw arc, then a parabola between each bounce.
export function air(t) {
    if (t <= T.throw) return 0;
    const points = [T.throw, ...T.contacts];
    const peaks = [1.7, 0.9, 0.42, 0.18, 0.06];
    for (let i = 0; i < peaks.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        if (t <= b) {
            const v = (t - a) / (b - a);
            const start = i === 0 ? 1.0 : 0;
            return start * (1 - v) + 4 * peaks[i] * v * (1 - v);
        }
    }
    return 0;
}

// The die's full state at time t (seconds) for a recorded face.
export function frame(t, face) {
    const heading = turn("y", YAW);
    const rolling = roll(t);
    // Spin about a second axis while airborne so it tumbles, not just rolls.
    const flight = clamp((T.contacts[1] - t) / (T.contacts[1] - T.throw));
    const twist = t < T.throw ? 0 : 720 * deg * flight ** 2;
    const [name, angle] = UP[face];
    const q = heading.clone()
        .multiply(turn("z", -rolling * deg))
        .multiply(turn("x", twist))
        .multiply(turn(name, angle * deg));
    // Travel: from the left back to the centre, in step with the roll.
    const travelled = 1 - (rolling - 45) / TUMBLE;
    const forward = t <= T.rolled ? -1.6 * (1 - smooth(clamp(travelled))) : 0;
    let x = forward * Math.cos(YAW);
    let z = -forward * Math.sin(YAW) - 0.2;
    let y = contact(q) + air(t);
    if (t < T.throw) {
        // Shaking in the cup: held up at the left, jitter growing with excitement.
        const grow = 0.35 + 0.65 * clamp(t / T.shake);
        x = -1.6 * Math.cos(YAW) + 0.28 * grow * wave(t, 7.3);
        z = 1.6 * Math.sin(YAW) - 0.2 + 0.18 * grow * wave(t, 5.1, 1);
        q.multiply(turn("x", 0.5 * grow * wave(t, 6.1))).multiply(turn("y", 0.6 * grow * wave(t, 4.3, 2)));
        y = 1.0 + contact(q) + 0.22 * grow * Math.abs(wave(t, 9.7));
    }
    return {x, y, z, q};
}

// Moments the table should hear: bounce thuds and the clack of each face on the floor.
export function cues() {
    const list = T.contacts.map((at, i) => ({at, kind: "bounce", level: 1 - i * 0.18}));
    let last = Math.floor((roll(T.contacts.at(-1)) - 45) / 90);
    for (let t = T.contacts.at(-1); t <= T.rolled; t += 1 / 120) {
        const now = Math.floor((roll(t) - 45) / 90);
        if (now < last) list.push({at: t, kind: "clack", level: 0.4});
        last = now;
    }
    list.push({at: T.end, kind: "land", level: 1});
    return list.sort((a, b) => a.at - b.at);
}

function faceTexture(value) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff7e4";
    g.fillRect(0, 0, 256, 256);
    const spots = {1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9]}[value];
    for (const spot of spots) {
        const cx = 56 + ((spot - 1) % 3) * 72;
        const cy = 56 + Math.floor((spot - 1) / 3) * 72;
        const pip = g.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 24);
        pip.addColorStop(0, "#c23a5a");
        pip.addColorStop(1, PIP_COLOR);
        g.fillStyle = pip;
        g.beginPath();
        g.arc(cx, cy, value === 1 ? 30 : 23, 0, 2 * Math.PI);
        g.fill();
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

let world;

// One renderer for the whole page: each turn re-attaches the same canvas, so the
// browser never runs out of WebGL contexts.
function build() {
    const renderer = new WebGLRenderer({antialias: true, alpha: true, powerPreference: "low-power"});
    renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.className = "party-die3d";
    renderer.domElement.setAttribute("aria-hidden", "true");
    const scene = new Scene();
    const camera = new PerspectiveCamera(CAMERA.fov, 1, 0.1, 100);
    camera.position.set(...CAMERA.position);
    camera.lookAt(...CAMERA.target);
    scene.add(new HemisphereLight(new Color("#fff1d6"), new Color("#2a1a3a"), 1.4));
    const sun = new DirectionalLight(new Color("#fff4dc"), 2.6);
    sun.position.set(-3, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7});
    sun.shadow.radius = 6;
    scene.add(sun);
    const glow = new PointLight(new Color("#ff7a9a"), 0, 9);
    glow.position.set(0, 2.4, 1.5);
    scene.add(glow);
    const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({opacity: 0.38}));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const materials = FACES.map(value => new MeshStandardMaterial({map: faceTexture(value), roughness: 0.38, metalness: 0.02}));
    const die = new Mesh(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 5, ROUND), materials);
    die.castShadow = true;
    scene.add(die);
    return {renderer, scene, camera, die, glow, run: 0};
}

export function available() {
    try {
        const probe = document.createElement("canvas");
        return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
    } catch {
        return false;
    }
}

function place(state) {
    world.die.position.set(state.x, state.y, state.z);
    world.die.quaternion.copy(state.q);
}

function draw() {
    const {renderer, camera} = world;
    // Size from the canvas itself: CSS lets it extend past its holder.
    const width = Math.max(1, renderer.domElement.clientWidth);
    const height = Math.max(1, renderer.domElement.clientHeight);
    const ratio = renderer.getPixelRatio();
    const canvas = renderer.domElement;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.zoom = CAMERA.zoom(camera.aspect);
    camera.updateProjectionMatrix();
    renderer.render(world.scene, camera);
}

// Shows the die at rest in `host`: idle before a roll, or showing `face` after one.
// Returns false when WebGL isn't available, so the caller keeps its CSS die.
export function mount(host, face = null) {
    if (!available()) return false;
    try {
        world ??= build();
    } catch {
        return false;
    }
    world.run++; // stops any roll still drawing into an old stage
    world.glow.intensity = 0;
    host.append(world.renderer.domElement);
    if (face) place({...frame(T.end, face)});
    else {
        const q = turn("y", YAW).multiply(turn("x", -18 * deg)).multiply(turn("z", 12 * deg));
        place({x: 0, y: contact(q), z: -0.2, q});
    }
    draw();
    return true;
}

// Where the die hovers while the player lets it tumble: up at the throwing spot,
// bobbing and spinning on three changing axes (s = seconds since it started).
export function hover(s) {
    const q = turn("y", YAW)
        .multiply(turn("x", s * 7.3 + 0.6 * wave(s, 0.31)))
        .multiply(turn("z", s * 5.1))
        .multiply(turn("y", s * 3.7));
    return {
        x: -0.9 * Math.cos(YAW) + 0.12 * wave(s, 0.9),
        y: 1.0 + contact(q) + 0.15 * wave(s, 1.3),
        z: 0.9 * Math.sin(YAW) - 0.2,
        q,
    };
}

// Keeps the die tumbling in mid-air until land() is called: the player decides
// when to stop it, and only then is the result drawn. `cue("rattle")` fires
// a few times a second. Returns false when no 3D die is mounted in `host`.
export function tumble(host, {cue = () => {}} = {}) {
    if (!world || world.renderer.domElement.parentNode !== host) return false;
    const run = ++world.run;
    const start = performance.now();
    let rattles = 0;
    world.held = null;
    const step = now => {
        if (run !== world.run) return;
        const s = (now - start) / 1000;
        world.held = hover(s);
        place(world.held);
        draw();
        if (s > (rattles + 1) * 0.17) {
            rattles++;
            cue("rattle", 0.5);
        }
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return true;
}

// Plays the roll in the mounted canvas. `cue(kind, level)` lets the caller add
// sound at bounces, face clacks and the landing; `cancelled()` is checked every
// frame (Calm mode). After tumble(), the throw starts from wherever the die is
// and blends into the landing; otherwise it starts with the shake. Resolves when
// the die has landed, is cancelled, or another mount took the canvas.
export function play(host, face, {cue = () => {}, cancelled = () => false} = {}) {
    if (!world || world.renderer.domElement.parentNode !== host) return Promise.resolve();
    const run = ++world.run;
    const held = world.held;
    world.held = null;
    const offset = held ? T.throw : 0;
    const pending = cues().filter(item => item.at >= offset);
    const blend = 0.45;
    return new Promise(resolve => {
        const start = performance.now();
        const step = now => {
            if (run !== world.run || cancelled()) return resolve();
            const t = Math.min(T.end, offset + (now - start) / 1000);
            while (pending.length && pending[0].at <= t) {
                const {kind, level} = pending.shift();
                cue(kind, level);
            }
            const state = frame(t, face);
            if (held && t - offset < blend) {
                const k = smooth((t - offset) / blend);
                state.q = held.q.clone().slerp(state.q, k);
                for (const key of ["x", "y", "z"]) state[key] = held[key] + (state[key] - held[key]) * k;
            }
            place(state);
            world.glow.intensity = t >= T.teeter ? 3 * clamp((t - T.teeter) / (T.end - T.teeter)) : 0;
            draw();
            if (t >= T.end) return resolve();
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}
