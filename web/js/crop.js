export const CROP_ASPECT = 4 / 5;
const MIN_WIDTH = 32;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const widest = (width, height, aspect) => Math.min(width, height * aspect);

export function cropHeight(crop, aspect = CROP_ASPECT) {
    return crop.w / aspect;
}

export function fitCrop(crop, width, height, aspect = CROP_ASPECT) {
    const max = widest(width, height, aspect);
    const w = clamp(crop.w, Math.min(MIN_WIDTH, max), max);
    const h = w / aspect;
    return {x: clamp(crop.x, 0, width - w), y: clamp(crop.y, 0, height - h), w};
}

export function wholeCrop(width, height, aspect = CROP_ASPECT) {
    const w = widest(width, height, aspect);
    return {x: (width - w) / 2, y: (height - w / aspect) / 2, w};
}

export function moveCrop(crop, dx, dy, width, height, aspect = CROP_ASPECT) {
    return fitCrop({...crop, x: crop.x + dx, y: crop.y + dy}, width, height, aspect);
}

export function resizeCrop(crop, w, width, height, aspect = CROP_ASPECT) {
    const next = fitCrop({...crop, w}, width, height, aspect);
    const centerX = crop.x + crop.w / 2;
    const centerY = crop.y + cropHeight(crop, aspect) / 2;
    return fitCrop({w: next.w, x: centerX - next.w / 2, y: centerY - cropHeight(next, aspect) / 2}, width, height, aspect);
}

export function cropZoom(crop, width, height, aspect = CROP_ASPECT) {
    return widest(width, height, aspect) / crop.w;
}
