import {play, project} from "./dice.js";

function database() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("elfme-party", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("games");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });
}

export async function savedGame(change) {
    const db = await database();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = db.transaction("games", change ? "readwrite" : "readonly");
            const games = transaction.objectStore("games");
            const request = games.get("current");
            let view;
            transaction.onabort = () => reject(transaction.error);
            transaction.oncomplete = () => resolve(view);
            request.onsuccess = () => {
                try {
                    const game = request.result;
                    if (!change) {
                        view = project(game);
                        return;
                    }
                    if (change.revision !== (game?.revision ?? 0)) throw new Error("Stale game revision");
                    const next = play(game, change.command);
                    view = project(next);
                    games.put(next, "current");
                } catch (error) {
                    transaction.abort();
                    reject(error);
                }
            };
        });
    } finally {
        db.close();
    }
}
