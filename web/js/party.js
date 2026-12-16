import {getGame, playGame} from "./bridge.js";
import {seatLabels} from "./dice.js";
import {translator} from "./i18n.js";
import {celebrate, charge, die, enableSound, gift, quiet, reveal, transition, tumble, wheel, wheelSeats} from "./party-motion.js";

const panel = document.getElementById("panel-party");
const t = (key, vars) => translator(document.documentElement.lang)("party" + key, vars);
const faces = ["Left", "Free", "Right", "Previous", "NextPlayer", "Sabotage"];
let game;
let busy = false;
let sound = false;
let draft = "";

// Sound is on unless the player turned it off. Browsers only start audio on a
// press, so it begins with the first press in the party panel.
const SOUND = "elfme.partySound";
function soundWanted() {
    try {
        return localStorage.getItem(SOUND) !== "off";
    } catch {
        return true;
    }
}

function rememberSound(wanted) {
    try {
        localStorage.setItem(SOUND, wanted ? "on" : "off");
    } catch {
        return;
    }
}

panel.addEventListener("click", () => {
    if (!sound && soundWanted() && !quiet()) sound = enableSound(true, {chime: false});
}, true);

function node(tag, className = "", text = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

function button(label, action, className = "") {
    const control = node("button", className, t(label));
    control.type = "button";
    control.addEventListener("click", action);
    return control;
}

function rules() {
    const list = node("ol");
    const descriptions = ["LeftHint", "FreeHint", "RightHint", "RulesPrevious", "RulesNext", "RulesSabotage"];
    faces.forEach((face, i) => {
        const rule = node("li");
        rule.append(node("strong", "", t(face)), " · ", t(descriptions[i]));
        list.append(rule);
    });
    return [node("p", "", t("RulesOpen")), list, node("h3", "", t("Finale")), node("p", "", t("RulesFinale")), node("p", "muted", t("RulesUndo"))];
}

function history() {
    const list = node("ol");
    const keys = {draw: "Drawn", open: "Open", settle: "Settle", roll: "Rolled", confirm: "Confirm", undo: "Undone"};
    const names = seatLabels(game.names);
    const rollers = game.order.slice(1).concat(game.finalists);
    let roll = 0;
    for (const event of game.events) {
        let label = t(keys[event.type], {name: names[event.player], n: event.face});
        if (event.type === "roll") {
            const finale = roll >= game.order.length - 1 ? t("Finale") + " · " : "";
            label = `${finale}${names[rollers[roll++]]} · ${label}`;
        }
        list.append(node("li", "", label));
    }
    return [game.events.length ? list : node("p", "", t("Empty")), node("p", "muted", t("RulesUndo"))];
}

function showDialog(kind, content) {
    const dialog = node("dialog", "glass");
    dialog.setAttribute("aria-label", t(kind));
    const heading = node("div", "dialog-head");
    const close = node("button", "", translator(document.documentElement.lang)(kind === "Reset" ? "cancel" : "close"));
    close.onclick = () => dialog.close();
    heading.append(node("h2", "", t(kind)), close);
    dialog.append(heading, ...content);
    if (kind === "Reset") {
        const choice = node("div", "toolbar");
        choice.append(button("Replay", () => {
            dialog.close();
            dispatch({type: "replay"});
        }, "primary"), button("NewPeople", () => {
            dialog.close();
            dispatch({type: "reset"});
        }));
        dialog.append(choice);
    }
    dialog.onclose = () => dialog.remove();
    panel.append(dialog);
    dialog.showModal();
}

function reset() {
    showDialog("Reset", [node("p", "", t("ResetPrompt"))]);
}

function expand(enabled) {
    panel.classList.toggle("expanded", enabled);
    document.querySelector(".topbar").inert = enabled;
    document.querySelector(".skip").inert = enabled;
    panel.querySelector(".party-tools button")?.setAttribute("aria-pressed", String(enabled));
}

function tools() {
    const bar = node("div", "toolbar party-tools");
    const mode = button("Mode", () => {
        expand(!panel.classList.contains("expanded"));
    });
    mode.setAttribute("aria-pressed", String(panel.classList.contains("expanded")));
    bar.append(mode);
    if (!quiet()) {
        const audio = button("Sound", () => {
            const requested = !(sound || soundWanted());
            rememberSound(requested);
            sound = enableSound(requested);
            audio.setAttribute("aria-pressed", String(requested));
            if (requested && !sound) bar.append(node("span", "", t("Unavailable")));
        });
        audio.setAttribute("aria-pressed", String(sound || soundWanted()));
        bar.append(audio);
    }
    bar.append(button("Rules", () => showDialog("Rules", rules())));
    if (game.phase !== "setup") {
        bar.append(button("History", () => showDialog("History", history())));
        if (game.canUndo) bar.append(button("Undo", () => dispatch({type: "undo"})));
        if (game.phase !== "finished") bar.append(button("Reset", reset));
    }
    return bar;
}

function setup(art, copy) {
    const field = node("label", "field", t("Names"));
    const names = node("textarea");
    names.rows = 4;
    names.autocomplete = "off";
    names.spellcheck = false;
    names.value = draft;
    field.append(names);
    const error = node("div");
    error.setAttribute("role", "alert");
    const parse = () => draft.split("\n").map(name => name.trim()).filter(Boolean);
    const count = node("strong");
    const start = button("Start", () => {
        const seats = parse();
        if (seats.length < 2 || seats.some(name => /[\x00-\x1f\x7f]/.test(name))) {
            error.textContent = t("Invalid");
            names.focus();
            return;
        }
        dispatch({type: "start", names: seats});
    }, "party-action");
    names.oninput = () => {
        draft = names.value;
        error.textContent = "";
        const seats = parse();
        count.textContent = t("Seats", {n: seats.length});
        art.replaceChildren(wheel(seatLabels(seats), seats.map((_, seat) => seat)));
    };
    names.oninput();
    const row = node("div", "toolbar");
    row.append(start, count);
    copy.append(node("div", "party-kicker", t("Setup")), node("h2", "", translator(document.documentElement.lang)("tabParty")),
        node("p", "", t("Intro")), field, error, row, node("small", "", t("Local")));
}

function turn(art, copy) {
    const {phase, order, finalists, current, previous, pending, face, rule, right} = game;
    const names = seatLabels(game.names);
    const final = finalists.length > 0;
    const round = final ? finalists : order;
    const total = final ? Math.min(names.length, 3) : names.length;
    const step = round.length + (phase === "draw" ? 1 : 0);
    copy.append(node("div", "party-kicker", `${t(final ? "Finale" : "Round")} · ${step} / ${total}`));
    if (phase === "finished") {
        art.append(gift());
        copy.append(node("h2", "", t("Finished")), node("p", "", t("Keep")), button("PlayAgain", reset, "party-action"));
        return;
    }
    copy.append(node("h2", "", phase === "draw" ? t(order.length ? "Who" : "First") : names[current]));
    let instruction;
    let action;
    switch (phase) {
        case "draw": {
            const seats = wheelSeats(game);
            const last = seats.length === 1;
            // With one person left there is nothing to spin: name them and move on.
            art.append(last ? gift() : wheel(names, seats));
            const pool = last ? t("LastOne", {name: names[seats[0]]}) : t("Pool", {n: seats.length});
            instruction = pending === null ? pool : `${t("Waiting", {name: names[pending]})} ${pool}`;
            action = last ? "LastDraw" : "Draw";
            break;
        }
        case "open":
            art.append(gift());
            instruction = t(order.length === 1 ? "NoRoll" : "Opening");
            action = "Open";
            break;
        case "settle":
            art.append(gift());
            instruction = t("Swap", {name: names[pending]});
            action = "Settle";
            break;
        case "roll":
            art.append(die());
            instruction = t("Ready");
            action = "Roll";
            break;
        case "confirm": {
            art.append(die(face));
            const fallback = face === 6 && rule === "free";
            const title = rule === "neighbor" ? "Neighbor" : fallback ? "Free" : faces[face - 1];
            copy.append(node("h3", "party-rule", `${t("Face", {n: face})} · ${t(title)}`));
            const hint = rule === "next" ? "NextHint" : fallback ? "SabotageFallback" : title + "Hint";
            instruction = t(hint, {name: names[right ?? previous]});
            action = rule === "next" ? "Next" : "Confirm";
            break;
        }
    }
    const hint = node("p", "", instruction);
    let tumbling = false;
    let meter = null;
    const go = button(action, () => {
        if (phase === "draw") {
            // With motion on, the first press starts the power meter; Push! locks
            // the strength (animation only) and then draws, like any other draw.
            const stage = go.closest(".party-stage");
            if (meter) {
                stage.dataset.force = String(meter.stop());
                return dispatch({type: "draw"});
            }
            if (!stage?.querySelector(".party-rotor") || !(meter = charge(stage))) return dispatch({type: "draw"});
            go.textContent = t("Push");
            go.classList.add("party-stop");
            hint.textContent = t("PushHint");
            return;
        }
        if (phase !== "roll" || tumbling) return dispatch({type: phase});
        // First press sets the die tumbling; the second press stops it and only
        // then rolls (with secure randomness, so timing can't pick the result).
        const stage = go.closest(".party-stage");
        if (!stage || !tumble(stage, {shout: [t("ShoutIt"), t("HitStop")]})) return dispatch({type: "roll"});
        tumbling = true;
        go.textContent = t("Stop");
        go.classList.add("party-stop");
        hint.textContent = t("StopHint");
    }, "party-action");
    copy.append(hint, go);
}

function roster() {
    const section = node("div", "glass card party-roster");
    const names = seatLabels(game.names);
    const rows = [["Seats", game.names.map((_, i) => i)], ["Round", game.order], ["Finale", game.finalists]];
    for (const [label, ids] of rows) {
        if (!ids.length) continue;
        const row = node("div");
        row.append(node("h3", "", t(label, {n: ids.length})));
        const seats = node("ol");
        ids.forEach((id, position) => {
            const person = node("li", "", `${position + 1} · ${names[id]}`);
            if (id === game.current) person.setAttribute("aria-current", "true");
            seats.append(person);
        });
        row.append(seats);
        section.append(row);
    }
    return section;
}

function render() {
    const stage = node("div", "party-stage");
    const art = node("div", "party-art");
    art.setAttribute("aria-hidden", "true");
    const copy = node("div", "party-instruction");
    if (game.phase === "setup") setup(art, copy);
    else {
        turn(art, copy);
        const description = [...copy.querySelectorAll(".party-kicker, h2, h3, p")];
        description.forEach((element, index) => element.id = "party-step-" + index);
        copy.querySelector("button").setAttribute("aria-describedby", description.map(element => element.id).join(" "));
    }
    stage.append(art, copy);
    stage.classList.toggle("party-finale", game.finalists.length > 0);
    panel.replaceChildren(tools(), stage);
    if (game.phase !== "setup") panel.append(roster());
    return stage;
}

function failed() {
    const warning = node("div", "glass card");
    warning.setAttribute("role", "alert");
    warning.append(node("p", "", t("Failed")), button("Reload", showParty));
    expand(false);
    panel.replaceChildren(warning);
    if (!panel.hidden) warning.querySelector("button").focus();
}

async function dispatch(command) {
    if (busy) return;
    busy = true;
    const before = game;
    const stage = panel.querySelector(".party-stage");
    const focus = panel.contains(document.activeElement);
    panel.setAttribute("aria-busy", "true");
    panel.querySelectorAll("button, textarea").forEach(control => control.disabled = true);
    try {
        game = await playGame(before.revision, command);
        if (command.type === "reset" || command.type === "start") draft = "";
        if (!panel.hidden && ["draw", "roll"].includes(command.type)) await reveal(stage, before, game, {shout: [t("Shake"), t("ShoutIt"), t("RollIt")]});
        const {result: next, animated, finished} = panel.hidden ? {result: render()} : await transition(render);
        if (!panel.hidden) {
            if (focus && (document.activeElement === document.body || panel.contains(document.activeElement))) {
                next.querySelector(".party-action").focus();
            }
            if (!["undo", "reset"].includes(command.type)) finished.then(() => celebrate(next, before, game, animated, {finale: t("Finale"), finished: t("Finished")}));
        }
    } catch {
        failed();
    } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
    }
}

function silence() {
    panel.getAnimations?.({subtree: true}).forEach(animation => animation.cancel());
    sound = enableSound(false);
}

export function hideParty() {
    silence();
    expand(false);
}

export async function showParty() {
    if (quiet()) silence();
    if (busy) return;
    busy = true;
    try {
        game = await getGame();
        render();
    } catch {
        failed();
    } finally {
        busy = false;
    }
}

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && panel.classList.contains("expanded") && !panel.querySelector("dialog[open]")) {
        expand(false);
    }
});
