#!/usr/bin/env node
// Stamps a built copy of web/ with a content hash so its service worker caches
// one complete, versioned build. Usage: node scripts/stamp-offline.mjs <demo-dir>
import {createHash} from "node:crypto";
import {readdirSync, readFileSync, writeFileSync} from "node:fs";
import {join, relative, sep} from "node:path";

export function buildHash(root) {
    const files = [];
    const walk = dir => {
        for (const entry of readdirSync(dir, {withFileTypes: true})) {
            const path = join(dir, entry.name);
            if (entry.isDirectory()) walk(path);
            else if (entry.isFile() && entry.name !== "offline.js") files.push(path);
        }
    };
    walk(root);
    const hash = createHash("sha256");
    for (const file of files.map(file => relative(root, file).split(sep).join("/")).sort()) {
        hash.update(file).update("\0").update(readFileSync(join(root, file))).update("\0");
    }
    return hash.digest("hex").slice(0, 16);
}

export function stamp(root) {
    const worker = join(root, "offline.js");
    const source = readFileSync(worker, "utf8");
    if (!source.includes('const BUILD = "__BUILD__";')) throw new Error(`${worker} is already stamped`);
    const build = buildHash(root);
    writeFileSync(worker, source.replace('const BUILD = "__BUILD__";', `const BUILD = "${build}";`));
    return build;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    if (!process.argv[2]) throw new Error("Usage: node scripts/stamp-offline.mjs <demo-dir>");
    console.log(stamp(process.argv[2]));
}
