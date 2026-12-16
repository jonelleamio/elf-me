#!/usr/bin/env node
// Builds web/assets/party/elf.glb, the 3D elf who pushes the party wheel.
//
// Sources (both CC0 1.0, see web/assets/party/ELF-LICENSE.txt):
//   - KayKit Adventurers Character Pack 1.0 by Kay Lousberg: the hooded Rogue model,
//     its texture, and its Unarmed_Idle and Cheer clips.
//     https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
//   - Universal Animation Library (standard, free) by Quaternius: the Push_Loop clip,
//     retargeted onto the KayKit rig here.
//     https://quaternius.com/packs/universalanimationlibrary.html
//     (glTF copy: https://github.com/J-Ponzo/gltf-universal-animation-library)
//
// Usage:
//   node scripts/build-elf.mjs <KayKit Characters/gltf folder> <UAL glTF folder>
//
// The retargeting runs in Playwright's Chromium with the pinned three.js, so the
// bone maths is the same three.js the app ships. Both rigs are in a T-pose in their
// reference clips, so each source bone's world rotation relative to its T-pose is
// applied to the matching KayKit bone relative to the KayKit T-pose.
import {chromium} from "playwright";
import {NodeIO} from "@gltf-transform/core";
import {dedup, prune} from "@gltf-transform/functions";
import {mkdirSync, readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";

const [kaykit, ual] = process.argv.slice(2).map(path => path && resolve(path));
if (!kaykit || !ual) {
    console.error("usage: node scripts/build-elf.mjs <KayKit Characters/gltf folder> <UAL glTF folder>");
    process.exit(2);
}
const MODEL = join(kaykit, "Rogue_Hooded.glb");
const LIBRARY = join(ual, "AnimationLibrary_Godot_Standard.gltf");
const OUT = "web/assets/party/elf.glb";
const KEEP_CLIPS = {Unarmed_Idle: "Idle", Cheer: "Cheer"};
const KEEP_MESHES = new Set(["Rogue_Cape", "Rogue_ArmLeft", "Rogue_ArmRight", "Rogue_Body", "Rogue_Head_Hooded", "Rogue_LegLeft", "Rogue_LegRight"]);
const FPS = 30;

// KayKit bone ← Universal Animation Library bone.
const BONES = {
    hips: "DEF-hips", spine: "DEF-spine.001", chest: "DEF-spine.003", head: "DEF-head",
    "upperarm.l": "DEF-upper_arm.L", "lowerarm.l": "DEF-forearm.L", "wrist.l": "DEF-hand.L",
    "upperarm.r": "DEF-upper_arm.R", "lowerarm.r": "DEF-forearm.R", "wrist.r": "DEF-hand.R",
    "upperleg.l": "DEF-thigh.L", "lowerleg.l": "DEF-shin.L", "foot.l": "DEF-foot.L", "toes.l": "DEF-toe.L",
    "upperleg.r": "DEF-thigh.R", "lowerleg.r": "DEF-shin.R", "foot.r": "DEF-foot.R", "toes.r": "DEF-toe.R",
};

const page = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
window.retarget = async (bones, fps) => {
    const loader = new GLTFLoader();
    const [source, target] = await Promise.all([loader.loadAsync("/ual/library.gltf"), loader.loadAsync("/model.glb")]);
    const name = THREE.PropertyBinding.sanitizeNodeName;
    const sourceBone = key => source.scene.getObjectByName(name(bones[key]));
    const targetBone = key => target.scene.getObjectByName(name(key));
    const mixers = [new THREE.AnimationMixer(source.scene), new THREE.AnimationMixer(target.scene)];
    const pose = (which, gltf, clip, time) => {
        mixers[which].stopAllAction();
        mixers[which].clipAction(gltf.animations.find(c => c.name === clip)).play();
        mixers[which].setTime(time);
        gltf.scene.updateMatrixWorld(true);
    };
    const world = node => node.getWorldQuaternion(new THREE.Quaternion());
    const keys = Object.keys(bones);
    pose(0, source, "A_TPose", 0);
    pose(1, target, "T-Pose", 0);
    const sourceRest = Object.fromEntries(keys.map(key => [key, world(sourceBone(key))]));
    const targetRest = Object.fromEntries(keys.map(key => [key, world(targetBone(key))]));
    const sourceHips = sourceBone("hips").getWorldPosition(new THREE.Vector3());
    const targetHips = targetBone("hips").getWorldPosition(new THREE.Vector3());
    const scale = targetHips.y / sourceHips.y;
    const clip = source.animations.find(c => c.name === "Push_Loop");
    const frames = Math.round(clip.duration * fps);
    const out = {times: [], rotations: Object.fromEntries(keys.map(key => [key, []])), hips: []};
    for (let frame = 0; frame <= frames; frame++) {
        const time = frame / fps;
        out.times.push(time);
        pose(0, source, "Push_Loop", time);
        pose(1, target, "T-Pose", 0);
        for (const key of keys) {
            const wanted = world(sourceBone(key)).multiply(sourceRest[key].clone().invert()).multiply(targetRest[key]);
            const bone = targetBone(key);
            bone.quaternion.copy(world(bone.parent).invert().multiply(wanted));
            bone.updateMatrixWorld(true);
            out.rotations[key].push(...bone.quaternion.toArray());
        }
        const offset = sourceBone("hips").getWorldPosition(new THREE.Vector3()).sub(sourceHips).multiplyScalar(scale);
        const parent = new THREE.Matrix4().copy(targetBone("hips").parent.matrixWorld).invert();
        out.hips.push(...targetHips.clone().add(offset).applyMatrix4(parent).toArray());
    }
    return out;
};
window.ready = true;
</script>`;

async function retarget() {
    const files = {"/three/": resolve("node_modules/three") + "/", "/ual/": ual + "/"};
    const browser = await chromium.launch();
    try {
        const tab = await browser.newPage();
        await tab.route("http://elf.build/**", route => {
            let path = new URL(route.request().url()).pathname;
            if (path === "/") return route.fulfill({body: page, contentType: "text/html"});
            if (path === "/model.glb") return route.fulfill({body: readFileSync(MODEL), contentType: "model/gltf-binary"});
            if (path === "/ual/library.gltf") path = "/ual/AnimationLibrary_Godot_Standard.gltf";
            const prefix = Object.keys(files).find(key => path.startsWith(key));
            if (!prefix) return route.fulfill({status: 404});
            const file = files[prefix] + path.slice(prefix.length);
            return route.fulfill({body: readFileSync(file), contentType: file.endsWith(".js") ? "text/javascript" : "application/octet-stream"});
        });
        await tab.goto("http://elf.build/");
        await tab.waitForFunction("window.ready");
        return await tab.evaluate(([bones, fps]) => window.retarget(bones, fps), [BONES, FPS]);
    } finally {
        await browser.close();
    }
}

const push = await retarget();
const io = new NodeIO();
const document = await io.read(MODEL);
const root = document.getRoot();

for (const node of root.listNodes()) {
    if (node.getMesh() && !KEEP_MESHES.has(node.getName())) node.dispose();
}
for (const animation of root.listAnimations()) {
    if (KEEP_CLIPS[animation.getName()]) animation.setName(KEEP_CLIPS[animation.getName()]);
    else {
        // Dispose the samplers too, so prune() sees their keyframes as unused
        // (several clips can share one time accessor, so never dispose accessors here).
        for (const channel of animation.listChannels()) channel.dispose();
        for (const sampler of animation.listSamplers()) sampler.dispose();
        animation.dispose();
    }
}

const buffer = root.listBuffers()[0];
const nodes = new Map(root.listNodes().map(node => [node.getName(), node]));
const animation = document.createAnimation("Push");
const input = document.createAccessor().setType("SCALAR").setArray(new Float32Array(push.times)).setBuffer(buffer);
const channel = (key, path, values, type) => {
    const sampler = document.createAnimationSampler()
        .setInput(input)
        .setOutput(document.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer))
        .setInterpolation("LINEAR");
    animation.addSampler(sampler).addChannel(document.createAnimationChannel().setTargetNode(nodes.get(key)).setTargetPath(path).setSampler(sampler));
};
for (const [key, values] of Object.entries(push.rotations)) channel(key, "rotation", values, "VEC4");
channel("hips", "translation", push.hips, "VEC3");

await document.transform(prune(), dedup());
mkdirSync(dirname(OUT), {recursive: true});
await io.write(OUT, document);
console.log(`${OUT}: ${root.listAnimations().map(a => a.getName()).join(", ")}`);
