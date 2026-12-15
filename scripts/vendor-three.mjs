#!/usr/bin/env node
// Rebuilds web/vendor/three.min.js from the three.js version pinned in package-lock.json.
// Usage: npm ci && node scripts/vendor-three.mjs
import {build} from "esbuild";
import {copyFileSync, readFileSync} from "node:fs";

const {version} = JSON.parse(readFileSync("node_modules/three/package.json", "utf8"));
await build({
    entryPoints: ["scripts/three-entry.mjs"],
    bundle: true,
    minify: true,
    format: "esm",
    target: "es2020",
    legalComments: "none",
    banner: {js: `/* three.js r${version.split(".")[1]} (${version}), MIT License, https://threejs.org. Bundled by scripts/vendor-three.mjs. */`},
    outfile: "web/vendor/three.min.js",
});
copyFileSync("node_modules/three/LICENSE", "web/vendor/three.LICENSE");
console.log(`web/vendor/three.min.js ← three ${version}`);
