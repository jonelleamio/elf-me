// The 3D elf who pushes the party wheel, drawn with the vendored three.js bundle.
//
// web/assets/party/elf.glb is built by scripts/build-elf.mjs from two CC0 packs:
// the KayKit hooded Rogue with its Idle and Cheer clips, and the Quaternius
// Universal Animation Library push, retargeted onto the same rig.
//
// One renderer and one elf are shared by every wheel the party draws; mounting
// moves the canvas to the newest wheel. The canvas follows an invisible
// .party-elf-spot rectangle in the wheel's SVG, so it scales with the wheel.
import {
    AnimationMixer, DirectionalLight, GLTFLoader, HemisphereLight, LoopOnce, LoopRepeat, PerspectiveCamera,
    SRGBColorSpace, Scene, WebGLRenderer,
} from "../vendor/three.min.js";

const MODEL = new URL("../assets/party/elf.glb", import.meta.url).href;

// The camera frames the whole spot from straight ahead, so the elf stands clear
// of the rim with room to crouch, stretch and cheer, and the face stays visible.
export const VIEW = {fov: 24, position: [0.21, 2.0, 9.86], target: [0.21, 2.0, 0], heading: Math.PI / 2 - 0.55};

// How the push follows the force the player locked on the meter, in [0, 1]:
// a harder push is faster and lasts a little longer.
export function pushTiming(force) {
    const f = Math.min(1, Math.max(0, Number(force) || 0));
    return {speed: 0.85 + 1.35 * f, seconds: 0.9 + 1.1 * f};
}

let world;
let loading;

function build() {
    if (world !== undefined) return world;
    try {
        const canvas = document.createElement("canvas");
        canvas.className = "party-elf3d";
        canvas.setAttribute("aria-hidden", "true");
        const renderer = new WebGLRenderer({canvas, alpha: true, antialias: true});
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        const scene = new Scene();
        scene.add(new HemisphereLight(0xfff4dc, 0x2a3350, 2.4));
        const sun = new DirectionalLight(0xffffff, 2.2);
        sun.position.set(3, 6, 5);
        scene.add(sun);
        const camera = new PerspectiveCamera(VIEW.fov, 1, 0.1, 50);
        camera.position.set(...VIEW.position);
        camera.lookAt(...VIEW.target);
        world = {canvas, renderer, scene, camera, elf: null, mixer: null, actions: null, spot: null, art: null, still: false, last: 0, timers: []};
    } catch {
        world = null; // no WebGL: the wheel simply spins without its elf
    }
    return world;
}

function load() {
    loading ??= new GLTFLoader().loadAsync(MODEL).then(gltf => {
        const elf = gltf.scene;
        elf.rotation.y = VIEW.heading;
        const mixer = new AnimationMixer(elf);
        const clip = name => gltf.animations.find(animation => animation.name === name);
        const actions = {idle: mixer.clipAction(clip("Idle")), push: mixer.clipAction(clip("Push")), cheer: mixer.clipAction(clip("Cheer"))};
        actions.idle.setLoop(LoopRepeat).play();
        actions.push.setLoop(LoopRepeat);
        actions.cheer.setLoop(LoopOnce);
        actions.cheer.clampWhenFinished = true;
        mixer.addEventListener("finished", event => {
            if (event.action === actions.cheer) toIdle(0.5);
        });
        world.scene.add(elf);
        Object.assign(world, {elf, mixer, actions});
        return true;
    }).catch(() => false);
    return loading;
}

// Shows the elf beside a freshly drawn wheel. Resolves false when there is no
// WebGL or the model cannot load; the wheel then works on its own.
export async function mount(art, spot, {still = false} = {}) {
    if (!build() || !art?.isConnected || !spot) return false;
    if (!(await load()) || !art.isConnected) return false;
    world.art = art;
    world.spot = spot;
    world.still = still;
    for (const timer of world.timers.splice(0)) clearTimeout(timer);
    for (const action of Object.values(world.actions)) {
        action.stop();
        action.setEffectiveWeight(1).setEffectiveTimeScale(1);
        action.paused = false;
    }
    world.actions.idle.play();
    world.mixer.setTime(0.4);
    art.append(world.canvas);
    world.last = performance.now();
    if (still) frame();
    else requestAnimationFrame(loop);
    return true;
}

function loop(now) {
    if (!world?.canvas.isConnected || world.still) return;
    world.mixer.update(Math.min(0.1, (now - world.last) / 1000));
    world.last = now;
    frame();
    requestAnimationFrame(loop);
}

function frame() {
    const {canvas, renderer, camera, scene, art, spot} = world;
    const box = spot.getBoundingClientRect();
    const host = art.getBoundingClientRect();
    if (!box.width || !box.height) return;
    canvas.style.left = `${box.left - host.left}px`;
    canvas.style.top = `${box.top - host.top}px`;
    canvas.style.width = `${box.width}px`;
    canvas.style.height = `${box.height}px`;
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.round(box.width * ratio), height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
        renderer.setSize(width, height, false);
        camera.aspect = box.width / box.height;
        camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
}

function ready() {
    return Boolean(world?.actions && world.canvas.isConnected && !world.still);
}

function toIdle(seconds) {
    const {idle, push, cheer} = world.actions;
    idle.reset().setEffectiveWeight(1).play();
    for (const action of [push, cheer]) if (action.isRunning()) action.crossFadeTo(idle, seconds, false);
}

// While the power meter runs: the elf sets its feet and leans into the rim,
// deeper the higher the meter. value is in [0, 1].
export function windup(value) {
    if (!ready()) return;
    const {idle, push} = world.actions;
    if (!push.isRunning()) {
        push.reset().play();
        push.paused = true;
        push.time = 0.3;
    }
    push.setEffectiveWeight(0.25 + 0.75 * value);
    idle.setEffectiveWeight(1 - 0.75 * value);
}

// The shove: the retargeted push plays at a speed and for a time set by the
// force, then the elf eases back to idle while the wheel coasts.
export function push(force) {
    if (!ready()) return;
    const {idle, push: shove} = world.actions;
    const {speed, seconds} = pushTiming(force);
    shove.paused = false;
    shove.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).play();
    shove.time = 0.3;
    idle.setEffectiveWeight(0);
    world.timers.push(setTimeout(() => ready() && toIdle(0.45), seconds * 1000));
}

// The wheel has stopped: the elf celebrates once, then goes back to idle.
export function cheer() {
    if (!ready()) return;
    const {idle, push: shove, cheer: party} = world.actions;
    shove.stop();
    party.reset().setEffectiveWeight(1).play();
    idle.crossFadeTo(party, 0.25, false);
}
