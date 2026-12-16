// All backend access goes through here. Inside Tauri it calls Rust commands; opened in a
// plain browser (UI development only) it keeps media in memory and the game in IndexedDB.
import {savedGame} from "./game-store.js";
const invoke = window.__TAURI__?.core?.invoke;
export const isDesktop = Boolean(invoke);

const memory = {inbox: [], planche: [], archive: []};
let counter = 0;

function remember(kind, label, dataUrl) {
    const name = `${(label || "elf").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}-${Date.now()}${counter++}.png`;
    memory[kind].unshift({name, modified_ms: Date.now(), dataUrl});
    return name;
}

const preview = {
    get_game: () => savedGame(),
    play_game: savedGame,
    list_media: async () => memory,
    read_media: async ({kind, name}) => memory[kind].find((i) => i.name === name).dataUrl,
    grab_clipboard: async () => {
        throw new Error("Clipboard capture needs the desktop app");
    },
    import_image: async ({label, dataUrl}) => remember("inbox", label, dataUrl),
    save_planche: async ({label, dataUrl}) => remember("planche", label, dataUrl),
    delete_media: async ({kind, name}) => {
        memory[kind] = memory[kind].filter((i) => i.name !== name);
    },
    move_sheet_image: async ({name, restore}) => {
        const from = restore ? "archive" : "planche";
        const to = restore ? "planche" : "archive";
        const index = memory[from].findIndex((item) => item.name === name);
        if (index < 0) throw new Error("Sheet image not found");
        if (memory[to].some((item) => item.name === name)) throw new Error("Sheet image already exists");
        memory[to].unshift(...memory[from].splice(index, 1));
    },
    export_png: async ({label, dataUrl}) => {
        const link = document.createElement("a");
        link.download = `${label || "elf"}.png`;
        link.href = dataUrl;
        link.click();
        return link.download;
    },
    copy_image: async ({dataUrl}) => {
        const blob = await (await fetch(dataUrl)).blob();
        await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]);
    },
    print_page: async () => window.print(),
};

const call = (command, args = {}) => (invoke ? invoke(command, args) : preview[command](args));

export const listMedia = () => call("list_media");
export const readMedia = (kind, name) => call("read_media", {kind, name});
export const grabClipboard = (label) => call("grab_clipboard", {label});
export const importImage = (label, dataUrl) => call("import_image", {label, dataUrl});
export const savePlanche = (label, dataUrl) => call("save_planche", {label, dataUrl});
export const deleteMedia = (kind, name) => call("delete_media", {kind, name});
export const moveSheetImage = (name, restore) => call("move_sheet_image", {name, restore});
export const exportPng = (label, dataUrl) => call("export_png", {label, dataUrl});
export const copyImage = (dataUrl) => call("copy_image", {dataUrl});
export const printPage = () => call("print_page");

export const getGame = () => call("get_game");
export const playGame = (revision, command) => call("play_game", {revision, command});
