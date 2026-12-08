// White die-cut border, dashed cutting line and scissors around the whole silhouette
// (distance field + marching squares). Draws in 540x650 logical coordinates.
const GRID_W = 270;
const GRID_H = 325;
const maskCanvas = document.createElement("canvas");
maskCanvas.width = GRID_W;
maskCanvas.height = GRID_H;
const maskCtx = maskCanvas.getContext("2d", {willReadFrequently: true});

function extractIsoLoops(distField, W, H, iso) {
    const hCount = W * H;
    const coords = new Map();
    const adj = new Map();

    function addLink(a, b) {
        let listA = adj.get(a);
        if (!listA) {
            listA = [];
            adj.set(a, listA);
        }
        listA.push(b);

        let listB = adj.get(b);
        if (!listB) {
            listB = [];
            adj.set(b, listB);
        }
        listB.push(a);
    }

    function interp(v1, v2) {
        const denom = v2 - v1;
        if (Math.abs(denom) < 1e-5) return 0.5;
        return Math.max(0, Math.min(1, (iso - v1) / denom));
    }

    for (let y = 0; y < H - 1; y++) {
        const row = y * W;
        const nextRow = (y + 1) * W;
        for (let x = 0; x < W - 1; x++) {
            const vTL = distField[row + x];
            const vTR = distField[row + x + 1];
            const vBR = distField[nextRow + x + 1];
            const vBL = distField[nextRow + x];

            const idx =
                (vTL <= iso ? 8 : 0) |
                (vTR <= iso ? 4 : 0) |
                (vBR <= iso ? 2 : 0) |
                (vBL <= iso ? 1 : 0);

            if (idx === 0 || idx === 15) continue;

            const eTop = row + x;
            const eBottom = nextRow + x;
            const eLeft = hCount + y * (W + 1) + x;
            const eRight = hCount + y * (W + 1) + (x + 1);

            if ((idx & 8) !== ((idx & 4) << 1)) {
                if (!coords.has(eTop)) coords.set(eTop, [(x + interp(vTL, vTR)) * 2, y * 2]);
            }
            if (((idx & 4) >> 2) !== ((idx & 2) >> 1)) {
                if (!coords.has(eRight)) coords.set(eRight, [(x + 1) * 2, (y + interp(vTR, vBR)) * 2]);
            }
            if (((idx & 1)) !== ((idx & 2) >> 1)) {
                if (!coords.has(eBottom)) coords.set(eBottom, [(x + interp(vBL, vBR)) * 2, (y + 1) * 2]);
            }
            if (((idx & 8) >> 3) !== (idx & 1)) {
                if (!coords.has(eLeft)) coords.set(eLeft, [x * 2, (y + interp(vTL, vBL)) * 2]);
            }

            // Enregistrement sûr des coordonnées des arêtes utilisées
            const ensureEdge = (id) => {
                if (coords.has(id)) return;
                if (id === eTop) coords.set(id, [(x + interp(vTL, vTR)) * 2, y * 2]);
                else if (id === eRight) coords.set(id, [(x + 1) * 2, (y + interp(vTR, vBR)) * 2]);
                else if (id === eBottom) coords.set(id, [(x + interp(vBL, vBR)) * 2, (y + 1) * 2]);
                else if (id === eLeft) coords.set(id, [x * 2, (y + interp(vTL, vBL)) * 2]);
            };

            const seg = (a, b) => {
                ensureEdge(a);
                ensureEdge(b);
                addLink(a, b);
            };

            switch (idx) {
                case 1:
                case 14:
                    seg(eLeft, eBottom);
                    break;
                case 2:
                case 13:
                    seg(eBottom, eRight);
                    break;
                case 3:
                case 12:
                    seg(eLeft, eRight);
                    break;
                case 4:
                case 11:
                    seg(eTop, eRight);
                    break;
                case 6:
                case 9:
                    seg(eTop, eBottom);
                    break;
                case 7:
                case 8:
                    seg(eTop, eLeft);
                    break;
                case 5: {
                    const center = 0.25 * (vTL + vTR + vBR + vBL);
                    if (center <= iso) {
                        seg(eTop, eLeft);
                        seg(eBottom, eRight);
                    } else {
                        seg(eTop, eRight);
                        seg(eLeft, eBottom);
                    }
                    break;
                }
                case 10: {
                    const center = 0.25 * (vTL + vTR + vBR + vBL);
                    if (center <= iso) {
                        seg(eTop, eRight);
                        seg(eLeft, eBottom);
                    } else {
                        seg(eTop, eLeft);
                        seg(eBottom, eRight);
                    }
                    break;
                }
            }
        }
    }

    const visited = new Set();
    const loops = [];

    for (const startId of adj.keys()) {
        if (visited.has(startId)) continue;
        const pts = [];
        let curr = startId;
        let prev = -1;

        while (curr !== undefined && !visited.has(curr)) {
            visited.add(curr);
            const pt = coords.get(curr);
            if (pt) pts.push(pt);
            const neighbors = adj.get(curr) || [];
            let next = undefined;
            for (const nb of neighbors) {
                if (nb !== prev && !visited.has(nb)) {
                    next = nb;
                    break;
                }
            }
            prev = curr;
            curr = next;
        }

        if (pts.length >= 12) {
            // Léger lissage pour une courbe de découpe ultra-propre
            const smoothed = pts.map((p, i) => {
                const pPrev = pts[(i - 1 + pts.length) % pts.length];
                const pNext = pts[(i + 1) % pts.length];
                return [
                    0.25 * pPrev[0] + 0.5 * p[0] + 0.25 * pNext[0],
                    0.25 * pPrev[1] + 0.5 * p[1] + 0.25 * pNext[1]
                ];
            });
            loops.push(smoothed);
        }
    }

    return loops;
}

function drawScissorsIcon(g, x, y, angleRad) {
    g.save();
    g.translate(x, y);
    g.rotate(angleRad);
    g.strokeStyle = "#64748b";
    g.fillStyle = "#64748b";
    g.lineWidth = 1.7;
    g.lineCap = "round";

    // Lames des ciseaux
    g.beginPath();
    g.moveTo(-3, 2);
    g.lineTo(11, -4);
    g.moveTo(-3, -2);
    g.lineTo(11, 4);
    g.stroke();

    // Anneaux des ciseaux
    g.beginPath();
    g.arc(-7, -4.5, 3.6, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(-7, 4.5, 3.6, 0, Math.PI * 2);
    g.stroke();

    g.restore();
}

export function drawStickerBackdrop(mainCtx, sourceCanvas) {
    maskCtx.clearRect(0, 0, GRID_W, GRID_H);
    maskCtx.drawImage(sourceCanvas, 0, 0, GRID_W, GRID_H);

    let alphaData;
    try {
        alphaData = maskCtx.getImageData(0, 0, GRID_W, GRID_H).data;
    } catch (_) {
        return;
    }

    const INF = 9999;
    const rowSq = new Float32Array(GRID_W * GRID_H);
    const dist = new Float32Array(GRID_W * GRID_H);

    // Passe 1 : distance horizontale exacte
    const d1 = new Float32Array(GRID_W);
    for (let y = 0; y < GRID_H; y++) {
        const off = y * GRID_W;
        for (let x = 0; x < GRID_W; x++) {
            const isBorder = x <= 1 || x >= GRID_W - 2 || y <= 1 || y >= GRID_H - 2;
            const solid = !isBorder && alphaData[(off + x) * 4 + 3] > 24;
            d1[x] = solid ? 0 : (x > 0 ? d1[x - 1] + 1 : INF);
        }
        for (let x = GRID_W - 2; x >= 0; x--) {
            if (d1[x + 1] + 1 < d1[x]) d1[x] = d1[x + 1] + 1;
        }
        for (let x = 0; x < GRID_W; x++) {
            rowSq[off + x] = d1[x] * d1[x];
        }
    }

    // Passe 2 : distance euclidienne 2D (rayon jusqu'à 13 cellules = 26px)
    const MAX_R = 13;
    for (let x = 0; x < GRID_W; x++) {
        for (let y = 0; y < GRID_H; y++) {
            if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) {
                dist[y * GRID_W + x] = 99;
                continue;
            }
            let best = INF;
            const y0 = Math.max(0, y - MAX_R);
            const y1 = Math.min(GRID_H - 1, y + MAX_R);
            for (let ny = y0; ny <= y1; ny++) {
                const dy = y - ny;
                const val = rowSq[ny * GRID_W + x] + dy * dy;
                if (val < best) best = val;
            }
            dist[y * GRID_W + x] = Math.sqrt(best);
        }
    }

    const whiteLoops = extractIsoLoops(dist, GRID_W, GRID_H, 7.2); // ~14.4px de bordure blanche
    const dashLoops = extractIsoLoops(dist, GRID_W, GRID_H, 10.2); // ~20.4px ligne pointillée

    // 1. Fond sticker blanc uni avec ombre douce
    mainCtx.save();
    mainCtx.shadowColor = "rgba(28, 25, 23, 0.16)";
    mainCtx.shadowBlur = 14;
    mainCtx.shadowOffsetY = 5;
    mainCtx.fillStyle = "#ffffff";
    mainCtx.beginPath();
    for (const loop of whiteLoops) {
        mainCtx.moveTo(loop[0][0], loop[0][1]);
        for (let i = 1; i < loop.length; i++) mainCtx.lineTo(loop[i][0], loop[i][1]);
        mainCtx.closePath();
    }
    mainCtx.fill();
    mainCtx.restore();

    // 2. Fine ligne de découpe en pointillés tout autour + icône ciseaux alignée
    mainCtx.save();
    mainCtx.strokeStyle = "#64748b";
    mainCtx.lineWidth = 1.5;
    mainCtx.setLineDash([6, 5]);
    mainCtx.beginPath();
    let mainLoop = null;
    for (const loop of dashLoops) {
        if (!mainLoop || loop.length > mainLoop.length) mainLoop = loop;
        mainCtx.moveTo(loop[0][0], loop[0][1]);
        for (let i = 1; i < loop.length; i++) mainCtx.lineTo(loop[i][0], loop[i][1]);
        mainCtx.closePath();
    }
    mainCtx.stroke();
    mainCtx.setLineDash([]);

    // Positionne les petits ciseaux sur le flanc gauche de la ligne de découpe
    if (mainLoop && mainLoop.length > 20) {
        let bestIdx = 0;
        let bestScore = Infinity;
        for (let i = 0; i < mainLoop.length; i++) {
            const [px, py] = mainLoop[i];
            if (px < 245) {
                const score = Math.abs(py - 235) + px * 0.35;
                if (score < bestScore) {
                    bestScore = score;
                    bestIdx = i;
                }
            }
        }
        const pA = mainLoop[(bestIdx - 3 + mainLoop.length) % mainLoop.length];
        const pB = mainLoop[(bestIdx + 3) % mainLoop.length];
        const [sx, sy] = mainLoop[bestIdx];
        const ang = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
        drawScissorsIcon(mainCtx, sx - 10, sy, ang);
    }
    mainCtx.restore();
}
