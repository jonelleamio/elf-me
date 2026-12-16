// The 3D elf who spins the party wheel, drawn with the vendored three.js bundle.
//
// web/assets/party/elf.glb is the CC0 KayKit hooded Rogue with its Idle and
// Cheer clips (scripts/build-elf.mjs). The spin is posed on top of Idle, the way
// a game-show host spins a wheel: the elf crouches and grips the rim low on the
// wheel's left with its near hand, then heaves it upward (the wheel turns
// clockwise, so its left side rises), the hand following the rim until it lets
// go. The arm and legs are placed with two-bone inverse kinematics.
//
// One renderer and one elf are shared by every wheel the party draws; mounting
// moves the canvas to the newest wheel. The canvas follows an invisible
// .party-elf-spot rectangle in the wheel's SVG, so it scales with the wheel.
import {
    AnimationMixer, DirectionalLight, GLTFLoader, HemisphereLight, LoopOnce, LoopRepeat, PerspectiveCamera,
    Quaternion, SRGBColorSpace, Scene, Vector3, WebGLRenderer,
} from "../vendor/three.min.js";
import {PULL} from "./party-motion.js";

const MODEL = new URL("../assets/party/elf.glb", import.meta.url).href;

// The camera frames the spot from straight ahead; the elf stands at the world
// origin facing the viewer, turned a little towards the wheel (+x).
export const VIEW = {fov: 24, position: [0.21, 2.0, 9.86], target: [0.21, 2.0, 0], heading: 0.35};

// Where the hand grips the rim, in degrees clockwise from the top of the wheel,
// and the rim radius in the wheel's SVG units.
export const GRAB = 238;
export const RIM = 190;

// A point on the rim of the wheel (centred on the SVG origin) at `degrees`
// clockwise from the top, as SVG [x, y].
export function rimPoint(degrees, radius = RIM) {
    const angle = degrees * Math.PI / 180;
    return [radius * Math.sin(angle), -radius * Math.cos(angle)];
}

// Two-bone inverse kinematics: where the middle joint goes so a limb rooted at
// `root` with segment lengths `upper` and `lower` reaches `target`, bending
// towards `pole`. Out-of-reach targets give a straight limb pointing at them.
export function elbow(root, target, pole, upper, lower) {
    const toTarget = target.clone().sub(root);
    const distance = Math.min(Math.max(toTarget.length(), Math.abs(upper - lower) + 1e-4), upper + lower - 1e-4);
    const along = toTarget.normalize();
    const side = pole.clone().sub(root);
    side.sub(along.clone().multiplyScalar(side.dot(along)));
    if (side.lengthSq() < 1e-10) side.set(0, -1, 0).sub(along.clone().multiplyScalar(-along.y));
    side.normalize();
    const cos = (upper * upper + distance * distance - lower * lower) / (2 * upper * distance);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    return root.clone().add(along.multiplyScalar(upper * cos)).add(side.multiplyScalar(upper * sin));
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
        world = {canvas, renderer, scene, camera, elf: null, mixer: null, actions: null, bones: null, spot: null, art: null,
            still: false, looping: false, last: 0, spin: null};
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
        const actions = {idle: mixer.clipAction(clip("Idle")), cheer: mixer.clipAction(clip("Cheer"))};
        actions.idle.setLoop(LoopRepeat).play();
        actions.cheer.setLoop(LoopOnce);
        actions.cheer.clampWhenFinished = true;
        mixer.addEventListener("finished", event => {
            if (event.action === actions.cheer) actions.cheer.crossFadeTo(actions.idle.reset().play(), 0.5, false);
        });
        const bone = name => elf.getObjectByName(name);
        const limb = (top, middle, end) => ({top: bone(top), middle: bone(middle), end: bone(end)});
        const bones = {
            hips: bone("hips"), spine: bone("spine"), chest: bone("chest"),
            arms: {right: limb("upperarmr", "lowerarmr", "wristr"), left: limb("upperarml", "lowerarml", "wristl")},
            legs: {right: limb("upperlegr", "lowerlegr", "footr"), left: limb("upperlegl", "lowerlegl", "footl")},
        };
        const posed = [bones.hips, bones.spine, bones.chest, ...[bones.arms, bones.legs].flatMap(Object.values).flatMap(limb => [limb.top, limb.middle, limb.end])];
        world.scene.add(elf);
        Object.assign(world, {elf, mixer, actions, bones, posable: posed, posed: []});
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
    world.spin = null;
    for (const action of Object.values(world.actions)) {
        action.stop();
        action.setEffectiveWeight(1).setEffectiveTimeScale(1);
    }
    world.actions.idle.play();
    world.mixer.setTime(0.4);
    art.append(world.canvas);
    world.last = performance.now();
    if (still) frame();
    else if (!world.looping) {
        world.looping = true;
        requestAnimationFrame(loop);
    }
    return true;
}

function loop(now) {
    if (!world?.canvas.isConnected || world.still) {
        if (world) world.looping = false;
        return;
    }
    const seconds = Math.min(0.1, (now - world.last) / 1000);
    world.last = now;
    unpose();
    world.mixer.update(seconds);
    pose(seconds);
    frame();
    requestAnimationFrame(loop);
}

// The mixer only writes a bone when its clip value changes, so the bones the
// pose moved are put back to the clip's values before the next update.
function unpose() {
    for (const [bone, position, quaternion] of world.posed.splice(0)) {
        bone.position.copy(position);
        bone.quaternion.copy(quaternion);
    }
}

function place() {
    const {canvas, renderer, camera, art, spot} = world;
    const box = spot.getBoundingClientRect();
    const host = art.getBoundingClientRect();
    if (!box.width || !box.height) return false;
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
    return true;
}

function frame() {
    if (place()) world.renderer.render(world.scene, world.camera);
}

function ready() {
    return Boolean(world?.actions && world.canvas.isConnected && !world.still);
}

// The world point at depth `z` that the camera sees at SVG point [x, y] of the wheel.
function svgToWorld([x, y], z) {
    const {spot, camera} = world;
    const box = {x: +spot.getAttribute("x"), y: +spot.getAttribute("y"), w: +spot.getAttribute("width"), h: +spot.getAttribute("height")};
    const through = new Vector3(2 * (x - box.x) / box.w - 1, 1 - 2 * (y - box.y) / box.h, 0.5).unproject(camera);
    const direction = through.sub(camera.position);
    return camera.position.clone().add(direction.multiplyScalar((z - camera.position.z) / direction.z));
}

const worldPosition = node => node.getWorldPosition(new Vector3());

// Turns `bone` by the world-space rotation `turn`, keeping its parent fixed.
function rotate(bone, turn) {
    const parent = bone.parent.getWorldQuaternion(new Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
    bone.updateMatrixWorld(true);
}

function aim(bone, child, at) {
    const from = worldPosition(child).sub(worldPosition(bone)).normalize();
    const to = at.clone().sub(worldPosition(bone)).normalize();
    rotate(bone, new Quaternion().setFromUnitVectors(from, to));
}

function reach({top, middle, end}, target, pole, stretch = 1) {
    let root = worldPosition(top), joint = worldPosition(middle), tip = worldPosition(end);
    const length = root.distanceTo(joint) + joint.distanceTo(tip);
    const scale = Math.min(stretch, Math.max(1, root.distanceTo(target) / length * 1.02));
    if (scale > 1) {
        middle.position.multiplyScalar(scale);
        end.position.multiplyScalar(scale);
        top.updateMatrixWorld(true);
        joint = worldPosition(middle);
        tip = worldPosition(end);
    }
    aim(top, middle, elbow(root, target, pole, root.distanceTo(joint), joint.distanceTo(tip)));
    aim(middle, end, target);
}

const approach = (value, goal, rate, seconds) => value + (goal - value) * (1 - Math.exp(-rate * seconds));
const ease = t => t * t * (3 - 2 * t);

// The pose on top of the Idle clip: grip blends the hand from the clip to the
// rim, crouch lowers the hips with the feet planted and rise lifts the elf onto
// its toes as it heaves.
function pose(seconds) {
    const spin = world.spin;
    if (!spin) return;
    const now = performance.now() / 1000;
    let hold = GRAB, radius = RIM, crouch = 0, rise = 0, grip = 1, swing = 0;
    if (spin.stage === "windup") {
        crouch = 0.75 + 0.25 * spin.value;
        grip = Math.min(1, (now - spin.since) / 0.35);
    } else {
        const turned = spin.clock();
        if (turned < spin.motion.pull) {
            const progress = spin.motion.angle(turned) / PULL;
            hold = GRAB + PULL * progress;
            crouch = spin.from * (1 - ease(progress));
            rise = ease(progress);
        } else {
            const after = Math.max(0, turned - spin.motion.pull);
            swing = 1 - Math.exp(-after / 0.15);
            hold = GRAB + PULL + 30 * swing;
            radius = RIM + 25 * swing;
            rise = Math.max(0, 1 - after / 0.6);
            grip = Math.max(0, 1 - after / 0.7);
            if (after > 0.7) {
                world.spin = null;
                return;
            }
        }
    }
    spin.crouch = spin.stage === "windup" ? approach(spin.crouch, crouch, 10, seconds) : crouch;
    applyPose(rimPoint(hold, radius), 0.3 * swing, spin.crouch, rise, grip);
}

function applyPose(hand, ahead, crouch, rise, grip) {
    const {elf, bones} = world;
    world.posed = world.posable.map(bone => [bone, bone.position.clone(), bone.quaternion.clone()]);
    elf.updateMatrixWorld(true);
    const forward = new Vector3(Math.sin(VIEW.heading), 0, Math.cos(VIEW.heading));
    const left = new Vector3(Math.cos(VIEW.heading), 0, -Math.sin(VIEW.heading));
    const feet = Object.values(bones.legs).map(leg => worldPosition(leg.end));
    bones.hips.position.y -= 0.3 * crouch - 0.07 * rise;
    bones.hips.updateMatrixWorld(true);
    rotate(bones.spine, new Quaternion().setFromAxisAngle(left, 0.18 * crouch));
    Object.values(bones.legs).forEach((leg, index) => {
        const foot = feet[index].add(new Vector3(0, 0.08 * rise, 0));
        reach(leg, foot, worldPosition(leg.middle).add(forward.clone().multiplyScalar(2)));
    });
    if (grip <= 0) return;
    const arm = bones.arms.left;
    const shoulder = worldPosition(arm.top);
    const held = svgToWorld(hand, shoulder.z + ahead);
    const target = worldPosition(arm.end).lerp(held, grip);
    const pole = shoulder.clone().add(new Vector3(0, -0.8, 0)).sub(forward.clone().multiplyScalar(0.5));
    reach(arm, target, pole, 1.6);
}

// While the power meter runs: the elf crouches and grips the rim low on the
// wheel's left, lower the higher the meter. value is in [0, 1].
export function windup(value) {
    if (!ready()) return;
    if (world.spin?.stage !== "windup") {
        world.actions.cheer.stop();
        world.actions.idle.play();
        world.spin = {stage: "windup", since: performance.now() / 1000, crouch: 0, value};
    }
    world.spin.value = value;
}

// The heave: `motion` is the wheel's motion (party-motion.js wheelMotion) and
// `clock` the seconds the rotor has turned for, so the hand stays on the rim
// while it accelerates. The elf rises with it, lets go at full speed and
// relaxes back to idle while the wheel coasts.
export function spin(motion, clock) {
    if (!ready()) return;
    world.spin = {stage: "heave", motion, clock, from: world.spin?.crouch ?? 0, crouch: world.spin?.crouch ?? 0};
}

// The wheel has stopped: the elf celebrates once, then goes back to idle.
export function cheer() {
    if (!ready()) return;
    world.spin = null;
    const {idle, cheer: party} = world.actions;
    party.reset().setEffectiveWeight(1).play();
    idle.crossFadeTo(party, 0.25, false);
}
