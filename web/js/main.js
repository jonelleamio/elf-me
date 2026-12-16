import {showParty, hideParty} from "./party.js";
import * as backend from "./bridge.js";
import {startEffects} from "./effects.js";
import {cropHeight, cropZoom, moveCrop, resizeCrop, wholeCrop} from "./crop.js";
import {drawElf, HEIGHT, loadManifest, portraitPath, SCALE, WIDTH} from "./elf.js";
import {translator} from "./i18n.js";
import {countLooks, generateLook, HAT_ROT, HAT_Y, normalizeSeed, randomSeed, resolveLook, seedOf} from "./look.js";
import {buildPrompt} from "./prompt.js";

const $ = (id) => document.getElementById(id);
const store = {
    get: (key, fallback) => localStorage.getItem(`elfme.${key}`) ?? fallback,
    set: (key, value) => localStorage.setItem(`elfme.${key}`, value),
};

const HEAD_START = {x: 270, y: 205, scale: 1.35, rot: 0};
const state = {
    lang: store.get("lang", navigator.language?.startsWith("fr") ? "fr" : "en"),
    seed: store.get("seed", randomSeed()),
    history: [],
    look: null,
    locks: new Set(),
    skin: store.get("skin", "#f6c89f"),
    head: {...HEAD_START},
    photo: null, // original image of the selected photo
    cutout: null, // background-removed canvas, when active
    crop: null,
    selected: null,
    inbox: [],
    planche: [],
    archive: [],
    urls: new Map(), // "kind/name/modified" -> data URL
};
let t = translator(state.lang);
let manifest;
const canvas = $("studioCanvas");

function element(tag, props = {}, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
}

let toastTimer;

function toast(message) {
    $("toast").textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").textContent = ""), 5000);
}

const fail = (error) => toast(t("failed", {error: error?.message ?? error}));

function confirmDelete(message) {
    const dialog = $("confirmDialog");
    $("confirmText").textContent = message;
    dialog.returnValue = "cancel";
    dialog.showModal();
    return new Promise((resolve) => dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), {once: true}));
}

/* ---------- drawing ---------- */
const optionsFor = (slot) => manifest.slots[slot] ?? manifest.colors[slot];
// Manifest phrases read well in prompts ("a ruffled collar"); menus drop the article.
const menuLabel = (text) => text.replace(/^(an?|une?|des) /i, "").replace(/^./, (c) => c.toUpperCase());
const labelOf = (slot, id) => optionsFor(slot).find((o) => o.id === id)?.[state.lang] ?? id;
const elfName = () => $("nameInput").value.trim();

const photoSource = () => state.cutout ?? state.photo;
let framed = {source: null, crop: null, canvas: null};

function framedPhoto() {
    const source = photoSource();
    if (!source || !state.crop) return source;
    if (framed.source !== source || framed.crop !== state.crop) {
        const {x, y, w} = state.crop;
        const h = cropHeight(state.crop);
        const frame = element("canvas", {width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h))});
        frame.getContext("2d").drawImage(source, x, y, w, h, 0, 0, frame.width, frame.height);
        framed = {source, crop: state.crop, canvas: frame};
    }
    return framed.canvas;
}

function headState() {
    return {...state.head, image: framedPhoto(), soft: $("softInput").checked, placeholder: t("photoHere")};
}

let drawing = Promise.resolve();

function render() {
    const look = resolveLook(manifest, state.look);
    for (const select of document.querySelectorAll("select[data-slot]")) {
        const slot = select.dataset.slot;
        select.value = slot === "skin" ? state.skin : look[slot];
    }
    // Outfit rules can force or forbid a part; reflect that in the controls.
    const torso = manifest.slots.torso.find((p) => p.id === look.torso);
    const hat = manifest.slots.hat.find((p) => p.id === look.hat);
    const forced = {collar: torso.collar, belt: torso.noBelt, emblem: torso.noEmblem, trim: hat.noTrim};
    for (const [slot, off] of Object.entries(forced)) document.querySelector(`select[data-slot="${slot}"]`).disabled = Boolean(off);

    const description = ["torso", "hat", "arms", "accessory", "buddy"].map((slot) => labelOf(slot, look[slot])).join(", ");
    canvas.setAttribute("aria-label", t("canvasLabel", {look: description}));
    for (const input of document.querySelectorAll("input[data-range]")) {
        const [target, key] = input.dataset.range.split(".");
        input.value = target === "head" ? state.head[key] : state.look[key];
        input.nextElementSibling.textContent = input.dataset.range === "head.scale" ? Number(input.value).toFixed(2) : Math.round(input.value);
    }
    updatePrompt(look);
    drawing = drawElf(canvas, manifest, look, headState(), {skin: state.skin, name: elfName()}).catch(fail);
    return drawing;
}

function updatePrompt(look) {
    // The prompt describes a photo on a body, so it needs a photo.
    const ready = Boolean(state.photo);
    $("promptBox").value = ready ? buildPrompt(manifest, look, $("promptLang").value, elfName()) : t("needPhoto");
    $("copyPromptBtn").disabled = !ready;
}

/* ---------- seeds ---------- */
function showSeed(seed) {
    state.seed = seedOf(manifest, seed, state.look);
    store.set("seed", state.seed);
    $("seedInput").value = state.seed;
}

function applySeed(seed, {remember = true} = {}) {
    const next = normalizeSeed(seed) || randomSeed();
    if (remember && state.look && next !== state.seed) state.history.push(state.seed);
    const look = generateLook(manifest, next);
    for (const slot of state.locks) {
        if (slot !== "skin") look[slot] = state.look[slot];
    }
    state.look = look;
    showSeed(next);
    $("prevBtn").disabled = state.history.length === 0;
    return render();
}

/* ---------- controls ---------- */
function buildControls() {
    for (const group of document.querySelectorAll("[data-slots]")) {
        group.replaceChildren(...group.dataset.slots.split(" ").map((slot) => {
            const select = element("select", {id: `slot-${slot}`});
            select.dataset.slot = slot;
            select.append(...optionsFor(slot).filter((o) => !o.auto || slot === "collar")
                .map((o) => element("option", {value: o.id, textContent: menuLabel(o[state.lang]), disabled: Boolean(o.auto)})));
            select.addEventListener("change", () => {
                if (slot === "skin") {
                    state.skin = select.value;
                    store.set("skin", state.skin);
                } else {
                    state.look[slot] = select.value;
                    showSeed(state.seed);
                }
                render();
            });
            const field = element("label", {className: "field"}, element("span", {textContent: t(slot)}), select);
            if (slot === "skin") return element("div", {className: "choice"}, field);

            const lock = element("button", {type: "button", className: "lock"});
            const paint = () => {
                const on = state.locks.has(slot);
                lock.setAttribute("aria-pressed", String(on));
                lock.setAttribute("aria-label", t("lock", {name: t(slot)}));
                lock.title = lock.getAttribute("aria-label");
                lock.textContent = on ? "🔒" : "🔓";
            };
            lock.addEventListener("click", () => {
                if (!state.locks.delete(slot)) state.locks.add(slot);
                paint();
            });
            paint();
            return element("div", {className: "choice"}, field, lock);
        }));
    }

    const slider = (range, label, min, max, step) => {
        const input = element("input", {type: "range", min, max, step});
        input.dataset.range = range;
        input.addEventListener("input", () => {
            const [target, key] = range.split(".");
            (target === "head" ? state.head : state.look)[key] = Number(input.value);
            if (target === "look") showSeed(state.seed);
            render();
        });
        const output = element("output");
        return element("label", {className: "slider"}, element("span", {textContent: `${t(label)} `}), input, output);
    };
    $("hatSliders").replaceChildren(slider("look.hatY", "hatY", HAT_Y.min, HAT_Y.max, 1), slider("look.hatRot", "hatRot", HAT_ROT.min, HAT_ROT.max, 1));
    $("photoSliders").replaceChildren(
        slider("head.scale", "headScale", 0.75, 2.1, 0.01),
        slider("head.rot", "headRot", -25, 25, 1),
        slider("head.x", "headX", 120, 420, 1),
        slider("head.y", "headY", 90, 330, 1),
    );
}

function applyLanguage() {
    t = translator(state.lang);
    document.documentElement.lang = state.lang;
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = t(el.dataset.i18nPlaceholder);
    for (const el of document.querySelectorAll("[data-i18n-label]")) el.setAttribute("aria-label", t(el.dataset.i18nLabel));
    const other = state.lang === "en" ? "Français" : "English";
    $("langBtn").textContent = other;
    $("langBtn").lang = state.lang === "en" ? "fr" : "en";
    $("lookCount").textContent = t("looks", {n: new Intl.NumberFormat(state.lang, {notation: "compact", compactDisplay: "long"}).format(countLooks(manifest))});
    applyTheme(document.documentElement.dataset.theme);
    updateProgress();
    buildControls();
    renderPhotos();
    renderSheet();
    renderArchive();
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    // The button names the theme you switch to.
    $("themeBtn").textContent = t(theme === "dark" ? "themeLight" : "themeDark");
}

function applyCalm(calm) {
    document.documentElement.dataset.calm = String(calm);
    $("calmBtn").setAttribute("aria-pressed", String(calm));
}

function updateProgress() {
    const boxes = [...document.querySelectorAll("[data-step]")];
    const done = boxes.filter((b) => b.checked).length;
    $("progress").value = done;
    $("progressText").textContent = t("progress", {done, total: boxes.length});
}

/* ---------- photos ---------- */
const readAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
});

const prettyName = (filename) => filename.replace(/(-\d+)?\.(png|jpe?g|webp)$/i, "");
const keyOf = (kind, item) => `${kind}/${item.name}/${item.modified_ms}`;

async function urlOf(kind, item) {
    const key = keyOf(kind, item);
    if (!state.urls.has(key)) state.urls.set(key, await backend.readMedia(kind, item.name));
    return state.urls.get(key);
}

let signature = "";

async function refresh() {
    const media = await backend.listMedia();
    const next = JSON.stringify([media.inbox, media.planche, media.archive].map((list) => list.map((i) => [i.name, i.modified_ms])));
    if (next === signature) return;
    state.inbox = media.inbox;
    // Oldest first, so new elves are appended to the end of the sheet.
    state.planche = [...media.planche].sort((a, b) => a.modified_ms - b.modified_ms);
    state.archive = media.archive;
    await Promise.all([
        ...state.inbox.map((i) => urlOf("inbox", i)),
        ...state.planche.map((i) => urlOf("planche", i)),
        ...state.archive.map((i) => urlOf("archive", i)),
    ]);
    signature = next;
    renderPhotos();
    renderSheet();
    renderArchive();
    if (!state.selected && state.inbox.length) await selectPhoto(state.inbox[0]);
}

function renderPhotos() {
    const list = $("photoList");
    // Re-rendering must not throw keyboard users back to the top of the page.
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    list.replaceChildren(...state.inbox.map((item) => {
        const name = prettyName(item.name);
        const pick = element("button", {type: "button", className: "pick"},
            element("img", {src: state.urls.get(keyOf("inbox", item)) ?? "", alt: ""}),
            element("span", {textContent: name}));
        pick.setAttribute("aria-pressed", String(state.selected === item.name));
        pick.dataset.key = `pick:${item.name}`;
        pick.addEventListener("click", () => selectPhoto(item));
        const remove = element("button", {type: "button", className: "remove", textContent: "✕"});
        remove.setAttribute("aria-label", t("deletePhoto", {name}));
        remove.dataset.key = `remove:${item.name}`;
        remove.addEventListener("click", () => deletePhoto(item));
        return element("li", {}, pick, remove);
    }));
    if (!state.inbox.length) list.append(element("li", {className: "muted", textContent: t("noPhotos")}));
    if (focused) list.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus();
}

function clearPhoto() {
    state.selected = null;
    state.photo = null;
    state.cutout = null;
    state.crop = null;
    $("bgBtn").setAttribute("aria-pressed", "false");
}

async function selectPhoto(item) {
    const image = new Image();
    image.src = await urlOf("inbox", item);
    await image.decode();
    clearPhoto();
    state.selected = item.name;
    state.photo = image;
    state.head = {...HEAD_START};
    const name = prettyName(item.name);
    $("nameInput").value = ["elf", "photo"].includes(name) ? "" : name;
    renderPhotos();
    await render();
}

async function deletePhoto(item) {
    if (!(await confirmDelete(t("confirmDeletePhoto", {name: prettyName(item.name)})))) return;
    await backend.deleteMedia("inbox", item.name);
    if (state.selected === item.name) {
        clearPhoto();
        render();
    }
    await refresh();
    $("addFileBtn").focus();
}

async function importFiles(files) {
    let added;
    for (const file of files) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) continue;
        added = await backend.importImage(file.name.replace(/\.\w+$/, ""), await readAsDataUrl(file));
    }
    if (!added) return;
    await refresh();
    const item = state.inbox.find((i) => i.name === added);
    if (item) await selectPhoto(item);
    toast(t("captured"));
}

async function pasteFromClipboard() {
    let added;
    try {
        added = await backend.grabClipboard(null);
    } catch {
        toast(t("noClipboard"));
        return;
    }
    await refresh();
    const item = state.inbox.find((i) => i.name === added);
    if (item) await selectPhoto(item);
    toast(t("captured"));
}

// Flood fill from the corners to drop a plain wall behind the hair.
function removeBackground() {
    if (!state.photo) return toast(t("needPhoto"));
    if (state.cutout) {
        state.cutout = null;
        $("bgBtn").setAttribute("aria-pressed", "false");
        toast(t("restored"));
        return render();
    }
    const {width: w, height: h} = state.photo;
    const tmp = element("canvas", {width: w, height: h});
    const g = tmp.getContext("2d");
    g.drawImage(state.photo, 0, 0);
    const pixels = g.getImageData(0, 0, w, h);
    const data = pixels.data;
    const side = Math.min(h - 1, Math.floor(h * 0.35));
    const seeds = [0, w - 1, side * w, side * w + w - 1];
    const colors = seeds.map((p) => [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]]);
    const isBackground = (i) => colors.some(([r, gr, b]) => Math.abs(data[i] - r) + Math.abs(data[i + 1] - gr) + Math.abs(data[i + 2] - b) < 88);
    const visited = new Uint8Array(w * h);
    const queue = [];
    const visit = (p) => {
        if (!visited[p]) {
            visited[p] = 1;
            queue.push(p);
        }
    };
    seeds.forEach(visit);
    for (let head = 0; head < queue.length; head++) {
        const p = queue[head];
        if (!isBackground(p * 4)) continue;
        data[p * 4 + 3] = 0;
        const x = p % w;
        if (x > 0) visit(p - 1);
        if (x + 1 < w) visit(p + 1);
        if (p >= w) visit(p - w);
        if (p + w < w * h) visit(p + w);
    }
    g.putImageData(pixels, 0, 0);
    state.cutout = tmp;
    $("bgBtn").setAttribute("aria-pressed", "true");
    toast(t("bgRemoved"));
    return render();
}

/* ---------- A4 sheet ---------- */
function renderSheet() {
    const perPage = Number($("perPage").value);
    const cols = perPage === 9 ? 3 : 2;
    const rows = Math.ceil(perPage / cols);
    const total = Math.ceil(state.planche.length / perPage);
    $("sheetCount").textContent = state.planche.length;
    $("sheetEmpty").hidden = state.planche.length > 0;
    $("printBtn").disabled = state.planche.length === 0;
    $("pages").replaceChildren(...Array.from({length: total}, (_, page) => {
        const sheet = element("section", {className: "a4"});
        sheet.setAttribute("aria-label", t("page", {n: page + 1, total}));
        sheet.style.setProperty("--cols", cols);
        sheet.style.setProperty("--rows", rows);
        sheet.append(...state.planche.slice(page * perPage, (page + 1) * perPage).map((item) => {
            const name = prettyName(item.name);
            const remove = element("button", {type: "button", className: "remove", textContent: "✕"});
            remove.setAttribute("aria-label", t("removeElf", {name}));
            remove.addEventListener("click", async () => {
                if (!(await confirmDelete(t("confirmDeleteElf", {name})))) return;
                await backend.deleteMedia("planche", item.name);
                await refresh();
                $("sheetFileBtn").focus();
            });
            const archive = element("button", {type: "button", className: "archive", textContent: t("archiveAction")});
            archive.setAttribute("aria-label", t("archiveElf", {name}));
            archive.addEventListener("click", () => moveSheetImage(item, false).catch(fail));
            return element("div", {className: "slot"}, element("img", {src: state.urls.get(keyOf("planche", item)) ?? "", alt: name}), archive, remove);
        }));
        return sheet;
    }));
}

function renderArchive() {
    $("archiveCount").textContent = state.archive.length;
    const list = $("archiveList");
    list.replaceChildren(...state.archive.map((item) => {
        const name = prettyName(item.name);
        const restore = element("button", {type: "button", className: "pick"},
            element("img", {src: state.urls.get(keyOf("archive", item)) ?? "", alt: ""}),
            element("span", {textContent: name}));
        restore.setAttribute("aria-label", t("restoreElf", {name}));
        restore.addEventListener("click", () => moveSheetImage(item, true).catch(fail));
        return element("li", {}, restore);
    }));
    if (!state.archive.length) list.append(element("li", {className: "muted", textContent: t("archiveEmpty")}));
}

async function moveSheetImage(item, restore) {
    await backend.moveSheetImage(item.name, restore);
    await refresh();
    toast(t(restore ? "sheetRestored" : "archived"));
    (restore ? $("sheetArchive").querySelector("summary") : $("sheetFileBtn")).focus();
}

async function addFilesToSheet(files) {
    for (const file of files) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) continue;
        await backend.savePlanche(file.name.replace(/\.\w+$/, ""), await readAsDataUrl(file));
    }
    await refresh();
}

async function addCurrentToSheet() {
    await render();
    await backend.savePlanche(elfName() || state.seed, canvas.toDataURL("image/png"));
    await refresh();
    toast(t("added"));
}

// One page of random elves wearing the current photo.
async function fillSheet() {
    const button = $("fillBtn");
    button.disabled = true;
    const original = {seed: state.seed, look: state.look};
    try {
        for (let i = 0; i < Number($("perPage").value); i++) {
            await applySeed(randomSeed(), {remember: false});
            await backend.savePlanche(elfName() || state.seed, canvas.toDataURL("image/png"));
        }
        await refresh();
        toast(t("added"));
    } finally {
        state.seed = original.seed;
        state.look = original.look;
        $("seedInput").value = original.seed;
        store.set("seed", original.seed);
        button.disabled = false;
        render();
    }
}

/* ---------- events ---------- */
const tabs = ["studio", "sheet", "party"];

function selectTab(name, focus = false) {
    if (!$("panel-party").hidden && name !== "party") hideParty();
    for (const tab of tabs) {
        const on = tab === name;
        const button = $(`tab-${tab}`);
        button.setAttribute("aria-selected", String(on));
        button.tabIndex = on ? 0 : -1;
        $(`panel-${tab}`).hidden = !on;
        if (on && focus) button.focus();
    }
    $("demoNote").hidden = backend.isDesktop || name === "party";
    if (name === "party") showParty();
}

function dropTarget(el, handle) {
    el.addEventListener("dragover", (e) => {
        e.preventDefault();
        el.classList.add("dragover");
    });
    el.addEventListener("dragleave", (e) => {
        if (!el.contains(e.relatedTarget)) el.classList.remove("dragover");
    });
    el.addEventListener("drop", (e) => {
        e.preventDefault();
        el.classList.remove("dragover");
        handle(e.dataTransfer.files).catch(fail);
    });
}

function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: ((e.clientX - rect.left) / rect.width) * (canvas.width / SCALE),
        y: ((e.clientY - rect.top) / rect.height) * (canvas.height / SCALE),
    };
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function moveHead(change) {
    const head = state.head;
    head.x = clamp(change.x ?? head.x, 0, WIDTH);
    head.y = clamp(change.y ?? head.y, 0, HEIGHT);
    head.scale = clamp(change.scale ?? head.scale, 0.75, 2.1);
    head.rot = clamp(change.rot ?? head.rot, -25, 25);
    render();
}

const overHead = (p) => Math.hypot(p.x - state.head.x, p.y - state.head.y) < 135;

function bindCanvas() {
    let grab = null;
    canvas.addEventListener("pointerdown", (e) => {
        const p = canvasPoint(e);
        if (!overHead(p)) return;
        grab = {x: p.x - state.head.x, y: p.y - state.head.y};
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
        if (!grab) return;
        const p = canvasPoint(e);
        moveHead({x: p.x - grab.x, y: p.y - grab.y});
    });
    for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => (grab = null));
    canvas.addEventListener("wheel", (e) => {
        // Only capture the wheel over the head, so the page still scrolls elsewhere.
        if (!overHead(canvasPoint(e))) return;
        e.preventDefault();
        moveHead({scale: state.head.scale - e.deltaY * 0.001});
    }, {passive: false});
    canvas.addEventListener("keydown", (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const {x, y, scale, rot} = state.head;
        const step = e.shiftKey ? 12 : 3;
        const change = {
            ArrowLeft: {x: x - step}, ArrowRight: {x: x + step}, ArrowUp: {y: y - step}, ArrowDown: {y: y + step},
            "+": {scale: scale + 0.05}, "=": {scale: scale + 0.05}, "-": {scale: scale - 0.05},
            "[": {rot: rot - 2}, "]": {rot: rot + 2},
        }[e.key];
        if (!change) return;
        e.preventDefault();
        moveHead(change);
    });
}

/* ---------- crop ---------- */
let cropDraft = null;

function drawCrop() {
    const source = photoSource();
    const view = $("cropCanvas");
    const g = view.getContext("2d");
    const k = view.width / source.width;
    const {x, y, w} = cropDraft;
    const h = cropHeight(cropDraft);
    g.clearRect(0, 0, view.width, view.height);
    g.drawImage(source, 0, 0, view.width, view.height);
    g.fillStyle = "rgb(8 8 28 / 0.6)";
    g.beginPath();
    g.rect(0, 0, view.width, view.height);
    g.rect(x * k, y * k, w * k, h * k);
    g.fill("evenodd");
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2;
    g.strokeRect(x * k, y * k, w * k, h * k);
    g.save();
    g.translate((x + w / 2) * k, (y + h / 2) * k);
    portraitPath(g, w * k, h * k);
    g.setLineDash([10, 7]);
    g.strokeStyle = "#ffd34d";
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    $("cropZoom").value = cropZoom(cropDraft, source.width, source.height);
}

function changeCrop(next) {
    cropDraft = next;
    drawCrop();
}

function openCrop() {
    if (!state.photo) return toast(t("needPhoto"));
    const source = photoSource();
    const fit = Math.min(1, 900 / Math.max(source.width, source.height));
    $("cropCanvas").width = Math.max(1, Math.round(source.width * fit));
    $("cropCanvas").height = Math.max(1, Math.round(source.height * fit));
    cropDraft = state.crop ?? wholeCrop(source.width, source.height);
    drawCrop();
    $("cropDialog").returnValue = "cancel";
    $("cropDialog").showModal();
}

function bindCrop() {
    const view = $("cropCanvas");
    const size = () => [photoSource().width, photoSource().height];
    const toPhoto = (e) => {
        const rect = view.getBoundingClientRect();
        const [width, height] = size();
        return {x: ((e.clientX - rect.left) / rect.width) * width, y: ((e.clientY - rect.top) / rect.height) * height};
    };
    let last = null;
    view.addEventListener("pointerdown", (e) => {
        last = toPhoto(e);
        view.setPointerCapture(e.pointerId);
    });
    view.addEventListener("pointermove", (e) => {
        if (!last) return;
        const p = toPhoto(e);
        changeCrop(moveCrop(cropDraft, p.x - last.x, p.y - last.y, ...size()));
        last = p;
    });
    for (const type of ["pointerup", "pointercancel"]) view.addEventListener(type, () => (last = null));
    view.addEventListener("wheel", (e) => {
        e.preventDefault();
        changeCrop(resizeCrop(cropDraft, cropDraft.w * (1 + e.deltaY * 0.001), ...size()));
    }, {passive: false});
    view.addEventListener("keydown", (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const step = cropDraft.w * (e.shiftKey ? 0.1 : 0.02);
        const move = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]}[e.key];
        const zoom = {"+": 0.95, "=": 0.95, "-": 1.05}[e.key];
        if (!move && !zoom) return;
        e.preventDefault();
        changeCrop(move ? moveCrop(cropDraft, ...move, ...size()) : resizeCrop(cropDraft, cropDraft.w * zoom, ...size()));
    });
    $("cropZoom").addEventListener("input", (e) => {
        const [width, height] = size();
        const whole = wholeCrop(width, height);
        changeCrop(resizeCrop(cropDraft, whole.w / Number(e.target.value), width, height));
    });
    $("cropResetBtn").addEventListener("click", () => changeCrop(wholeCrop(...size())));
    $("cropDialog").addEventListener("close", () => {
        if ($("cropDialog").returnValue !== "ok") return;
        state.crop = cropDraft;
        render();
    });
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        toast(t("copied"));
    } catch {
        toast(t("copyFailed"));
    }
}

function bindEvents() {
    const on = (id, type, handler) => $(id).addEventListener(type, (e) => Promise.resolve(handler(e)).catch(fail));

    for (const tab of tabs) on(`tab-${tab}`, "click", () => selectTab(tab));
    document.querySelector("[role=tablist]").addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        const index = tabs.findIndex(tab => !$("panel-" + tab).hidden);
        const delta = e.key === "ArrowRight" ? 1 : -1;
        const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (index + delta + tabs.length) % tabs.length;
        selectTab(tabs[next], true);
    });

    on("themeBtn", "click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        store.set("theme", next);
        applyTheme(next);
    });
    on("calmBtn", "click", () => {
        const calm = document.documentElement.dataset.calm !== "true";
        store.set("calm", String(calm));
        applyCalm(calm);
        if (!$("panel-party").hidden) showParty();
    });
    on("langBtn", "click", () => {
        state.lang = state.lang === "en" ? "fr" : "en";
        store.set("lang", state.lang);
        $("promptLang").value = state.lang;
        applyLanguage();
        if (!$("panel-party").hidden) showParty();
        render();
    });
    on("helpBtn", "click", () => $("helpDialog").showModal());
    for (const box of document.querySelectorAll("[data-step]")) box.addEventListener("change", updateProgress);

    on("rerollBtn", "click", () => applySeed(randomSeed()));
    on("prevBtn", "click", () => {
        const previous = state.history.pop();
        if (previous) return applySeed(previous, {remember: false});
    });
    on("seedInput", "change", () => applySeed($("seedInput").value));
    on("copySeedBtn", "click", () => copyText(state.seed));
    on("nameInput", "input", render);
    on("softInput", "change", render);
    on("promptLang", "change", render);
    on("copyPromptBtn", "click", () => copyText($("promptBox").value));

    on("bgBtn", "click", removeBackground);
    on("cropBtn", "click", openCrop);
    on("copyImageBtn", "click", async () => {
        await render();
        // Flattened on white: some AI tools turn transparent pixels black.
        const flat = element("canvas", {width: canvas.width, height: canvas.height});
        const g = flat.getContext("2d");
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, flat.width, flat.height);
        g.drawImage(canvas, 0, 0);
        await backend.copyImage(flat.toDataURL("image/png"));
        toast(t("copied"));
    });
    on("savePngBtn", "click", async () => {
        await render();
        const path = await backend.exportPng(elfName() || state.seed, canvas.toDataURL("image/png"));
        toast(t("saved", {path}));
    });
    on("addSheetBtn", "click", addCurrentToSheet);

    on("pasteBtn", "click", pasteFromClipboard);
    on("addFileBtn", "click", () => $("photoFile").click());
    on("photoFile", "change", async (e) => {
        await importFiles(e.target.files);
        e.target.value = "";
    });
    dropTarget($("photoPanel"), importFiles);
    document.addEventListener("paste", (e) => {
        if (e.target.matches("input, textarea") || $("panel-studio").hidden) return;
        e.preventDefault();
        const files = [...(e.clipboardData?.files ?? [])];
        (files.length ? importFiles(files) : pasteFromClipboard()).catch(fail);
    });
    // A file dropped outside a drop zone must not navigate away from the app.
    for (const type of ["dragover", "drop"]) window.addEventListener(type, (e) => e.preventDefault());

    on("sheetFileBtn", "click", () => $("sheetFile").click());
    on("sheetFile", "change", async (e) => {
        await addFilesToSheet(e.target.files);
        e.target.value = "";
    });
    dropTarget($("dropzone"), addFilesToSheet);
    on("perPage", "change", renderSheet);
    on("fillBtn", "click", fillSheet);
    on("printBtn", "click", backend.printPage);

    bindCanvas();
    bindCrop();
}

async function start() {
    const prefers = (query) => matchMedia(query).matches;
    document.documentElement.dataset.theme = store.get("theme", prefers("(prefers-color-scheme: dark)") ? "dark" : "light");
    applyCalm(store.get("calm", String(prefers("(prefers-reduced-motion: reduce)"))) === "true");
    manifest = await loadManifest();
    // The hosted demo has no Rust backend: say so and hide what needs it.
    $("demoNote").hidden = backend.isDesktop;
    $("pasteBtn").hidden = !backend.isDesktop;
    $("promptLang").value = state.lang;
    state.look = generateLook(manifest, state.seed);
    applyLanguage();
    bindEvents();
    startEffects($("sky"));
    await applySeed(state.seed, {remember: false});
    await refresh();
    // Picks up photos added from the command line while the app is open.
    setInterval(() => refresh().catch(() => {}), 2500);
}

start().catch(fail);

if (!backend.isDesktop && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("./offline.js").catch(() => toast(t("offlineUnavailable")));
}
