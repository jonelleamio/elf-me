#!/usr/bin/env node
// Builds web/assets/party/elf.glb, the 3D elf who spins the party wheel.
//
// Source (CC0 1.0, see web/assets/party/ELF-LICENSE.txt):
//   KayKit Adventurers Character Pack 1.0 by Kay Lousberg: the hooded Rogue model,
//   its texture, and its Unarmed_Idle and Cheer clips.
//   https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
//
// The spin itself is posed in the app (web/js/elf3d.js), so no other clip is needed.
//
// Usage:
//   node scripts/build-elf.mjs <KayKit Characters/gltf folder>
import {NodeIO} from "@gltf-transform/core";
import {dedup, prune} from "@gltf-transform/functions";
import {mkdirSync} from "node:fs";
import {dirname, join, resolve} from "node:path";

const [kaykit] = process.argv.slice(2).map(path => path && resolve(path));
if (!kaykit) {
    console.error("usage: node scripts/build-elf.mjs <KayKit Characters/gltf folder>");
    process.exit(2);
}
const MODEL = join(kaykit, "Rogue_Hooded.glb");
const OUT = "web/assets/party/elf.glb";
const KEEP_CLIPS = {Unarmed_Idle: "Idle", Cheer: "Cheer"};
const KEEP_MESHES = new Set(["Rogue_Cape", "Rogue_ArmLeft", "Rogue_ArmRight", "Rogue_Body", "Rogue_Head_Hooded", "Rogue_LegLeft", "Rogue_LegRight"]);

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

await document.transform(prune(), dedup());
mkdirSync(dirname(OUT), {recursive: true});
await io.write(OUT, document);
console.log(`${OUT}: ${root.listAnimations().map(a => a.getName()).join(", ")}`);
