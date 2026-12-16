// Composes an elf on a canvas from the SVG parts in assets/elf plus the user's photo.
import {drawStickerBackdrop} from "./sticker.js";

export const WIDTH = 540;
export const HEIGHT = 650;
// Canvases are rendered at 2x so printed cutouts stay sharp.
export const SCALE = 2;

const BASE = "./assets/elf/";
const sources = new Map(); // file -> SVG text
const images = new Map(); // file + colours -> Promise<HTMLImageElement>

export async function loadManifest() {
    const manifest = await (await fetch(BASE + "manifest.json")).json();
    const files = Object.values(manifest.slots).flat().map((p) => p.file).filter(Boolean);
    await Promise.all(files.map(async (file) => {
        const res = await fetch(BASE + file);
        if (!res.ok) throw new Error(`Missing elf part ${file}`);
        sources.set(file, await res.text());
    }));
    return manifest;
}

function loadPart(file, colors) {
    // Substitute `var(--name,fallback)` tokens, then rasterize at 2x.
    const svg = sources.get(file)
        .replace(/var\(--([a-z-]+),\s*(#[0-9a-fA-F]+)\)/g, (_, name, fallback) => colors[name] ?? fallback)
        .replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${w * SCALE}" height="${h * SCALE}"`);
    const key = file + Object.values(colors).join();
    let cached = images.get(key);
    if (!cached) {
        cached = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Cannot draw ${file}`));
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
        });
        if (images.size > 400) images.clear();
        images.set(key, cached);
    }
    return cached;
}

function canvasOf(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
}

const art = canvasOf(WIDTH * SCALE, HEIGHT * SCALE);

export function portraitPath(g, w, h) {
    const hw = w * 0.49;
    const hh = h * 0.49;
    g.beginPath();
    g.moveTo(0, -hh);
    g.bezierCurveTo(hw * 0.95, -hh, hw, -hh * 0.45, hw * 0.96, hh * 0.25);
    g.bezierCurveTo(hw * 0.9, hh * 0.78, hw * 0.46, hh, 0, hh);
    g.bezierCurveTo(-hw * 0.46, hh, -hw * 0.9, hh * 0.78, -hw * 0.96, hh * 0.25);
    g.bezierCurveTo(-hw, -hh * 0.45, -hw * 0.95, -hh, 0, -hh);
    g.closePath();
}

function drawPhoto(g, head) {
    g.save();
    g.translate(head.x, head.y);
    g.rotate((head.rot * Math.PI) / 180);
    if (!head.image) {
        g.fillStyle = "#fde6c4";
        g.strokeStyle = "#261c1a";
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(0, 8, 66, 76, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#4a3f3a";
        g.font = "600 14px system-ui, sans-serif";
        g.textAlign = "center";
        g.fillText(head.placeholder, 0, 14);
        g.restore();
        return;
    }
    const w = 158 * head.scale;
    const h = w * (head.image.height / Math.max(1, head.image.width));
    if (head.soft) {
        // Generous portrait shape: room for hair on top and sides, narrower toward the collar.
        portraitPath(g, w, h);
        g.clip();
    }
    g.drawImage(head.image, -w / 2, -h / 2, w, h);
    g.restore();
}

let latest = 0;

/**
 * Draws one elf into `canvas` (sized WIDTH*SCALE x HEIGHT*SCALE).
 * Returns false when a newer call superseded this one.
 */
export async function drawElf(canvas, manifest, look, head, {skin, name}) {
    const ticket = ++latest;
    const split = manifest.slots.torso.find((p) => p.id === look.torso)?.splitSleeves;
    const [tightsA, tightsB] = look.tights.split("|");
    const colors = {
        primary: look.primary,
        secondary: look.secondary,
        accent: look.accent,
        skin,
        "sleeve-left": split ? look.secondary : look.primary,
        "sleeve-right": split ? look.accent : look.primary,
        "tights-a": tightsA,
        "tights-b": tightsB,
    };
    const part = (slot) => manifest.slots[slot].find((p) => p.id === look[slot]);
    const slots = Object.keys(manifest.slots);
    const loaded = Object.fromEntries(await Promise.all(slots.map(async (slot) => {
        const file = part(slot)?.file;
        return [slot, file ? await loadPart(file, colors) : null];
    })));
    if (ticket !== latest) return false;

    const g = art.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, art.width, art.height);
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const body = (slot) => loaded[slot] && g.drawImage(loaded[slot], 0, 0, WIDTH, HEIGHT);

    for (const slot of ["buddy", "legs", "boots", "arms", "torso", "emblem", "belt"]) body(slot);

    if (part("torso")?.name && name) {
        g.fillStyle = "#ffffff";
        g.strokeStyle = "#261c1a";
        g.lineWidth = 4;
        g.font = "800 22px system-ui, sans-serif";
        g.textAlign = "center";
        const text = name.toUpperCase().slice(0, 9);
        g.strokeText(text, 270, 372);
        g.fillText(text, 270, 372);
    }

    if (loaded.accessory) {
        const [x, y] = part("arms").hold;
        const [vx, vy, vw, vh] = manifest.viewBox.held.split(" ").map(Number);
        g.drawImage(loaded.accessory, x + vx, y + vy, vw, vh);
    }

    drawPhoto(g, head);
    body("collar");

    g.save();
    g.translate(head.x, head.y - 56 * head.scale + look.hatY);
    g.rotate(((head.rot + look.hatRot) * Math.PI) / 180);
    g.scale(head.scale, head.scale);
    const [hx, hy, hw, hh] = manifest.viewBox.hat.split(" ").map(Number);
    for (const slot of ["hat", "trim"]) {
        if (loaded[slot]) g.drawImage(loaded[slot], hx, hy, hw, hh);
    }
    g.restore();

    const out = canvas.getContext("2d");
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.clearRect(0, 0, canvas.width, canvas.height);
    out.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    drawStickerBackdrop(out, art);
    out.drawImage(art, 0, 0, WIDTH, HEIGHT);
    return true;
}
