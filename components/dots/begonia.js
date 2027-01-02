// The window on the Writing page: an old Taiwanese casement with begonia glass, a town at night behind it.
// Everything is in lattice cells. glass.js lays the real glass over the same window.
const { sin, cos, abs, min, max, hypot, floor, round, exp, atan2, PI } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const hash = (n) => {
    const s = sin(n * 127.1) * 43758.5453;
    return s - floor(s);
};
const FRAME = 8,
    SILL = 7,
    LAMPS = 20;

/** Where the window stands, or null when the words leave no room for it. wood is the width of a sash's own frame, pane the side of a square pane. */
export function place({ W, H, top, narrow }) {
    const rows = narrow ? 2 : 3,
        wood = narrow ? 5 : 6,
        room = narrow ? H - top - 1 : H - 10,
        tall = (room - SILL - 2 * FRAME - (rows + 1) * wood) / rows,
        // on a wide page the list has the left half
        wide =
            ((narrow ? W - 14 : W * 0.42 - 12) - 2 * FRAME - 4 * wood - 1) / 2,
        pane = max(2, floor(min(tall, wide) / 2) * 2), // two flowers across
        w = 2 * pane + 2 * FRAME + 4 * wood + 1,
        h = rows * pane + 2 * FRAME + (rows + 1) * wood,
        x = round((narrow ? W / 2 : W * 0.755) - w / 2),
        y = round(narrow ? top + (room - SILL - h) / 2 : (H - h - SILL) / 2);
    if (pane < 24) return null;
    return {
        x,
        y,
        w,
        h,
        rows,
        wood,
        pane,
        frame: FRAME,
        moon: [x + w * 0.715, y + FRAME + wood + pane * 0.5, pane * 0.4],
    };
}

/** The lights of the town, out of focus: x, y, radius, coral or not, brightness. */
export function lamps({ x, y, w, h, pane, rows }, t) {
    return Array.from({ length: rows === 2 ? 15 : LAMPS }, (_, i) => [
        x + FRAME + hash(i + 3) * (w - 2 * FRAME),
        y + h * (0.66 + 0.3 * hash(i + 70)),
        pane * (0.06 + 0.09 * hash(i + 20)),
        i % 3 ? 0 : 1,
        0.75 + 0.25 * sin(t * 0.8 + i * 2),
    ]);
}

// The lamps change slowly, so the window is worked out four times a second and copied in between.
let last = { t: -9 };

/**
 * Draws the window into the picture: L is the level and C the colour of each cell.
 * at: the pointer, in cells. The flowers near it light up.
 */
export function drawWindow(picture, win, t, at) {
    const { L, C, W, H } = picture,
        key = [W, H, win.x, win.y, win.pane, round(at.x), round(at.y)].join(),
        from = max(0, win.y - 2) * W,
        to = min(H, win.y + win.h + SILL + 1) * W;
    if (key === last.key && t >= last.t && t - last.t < 0.25) {
        L.set(last.L, from);
        C.set(last.C, from);
        return;
    }
    render(picture, win, t, at);
    last = { key, t, L: L.slice(from, to), C: C.slice(from, to) };
}

function render({ L, C, W, H }, win, t, at) {
    const { x: x0, y: y0, w, h, rows, wood, pane, moon } = win,
        s = pane / 2, // one flower
        lights = lamps(win, t);
    const soft = (x, y, v, c = 0) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        L[y * W + x] = v;
        C[y * W + x] = c;
    };
    // A level of 2 or more skips the dithering, so this dot is always lit; v, from 0.3 to 1, is its size.
    const put = (x, y, v, c) => soft(x, y, 2 + (v - 0.3) / 0.7, c);

    const night = (x, y) => {
        const d = hypot(x - moon[0], y - moon[1]);
        let c = 0,
            l =
                0.03 +
                (d < moon[2] ? 1 : 0.42 * exp((moon[2] - d) / (pane * 0.3))) +
                0.12 * clamp(((y - y0) / h - 0.5) * 2);
        for (const [a, e, r, k, f] of lights) {
            if (abs(y - e) > r * 1.7 || abs(x - a) > r * 1.7) continue;
            const q = hypot(x - a, y - e) / r,
                m = f * 0.75 * (q < 1 ? 1 : 1 - (q - 1) / 0.7);
            if (m > 0.2 && m > l * 0.6) c = k;
            l = max(l, m);
        }
        return [min(1, l), c];
    };

    // gx, gy: the cell within its pane
    const glass = (x, y, gx, gy) => {
        const ix = (gx % s) - (s - 1) / 2,
            iy = (gy % s) - (s - 1) / 2, // from the middle of the flower
            u = abs(ix) / s,
            v = abs(iy) / s,
            one = 1 / s,
            edge = min(hypot(u - 0.225, v), hypot(u, v - 0.225)) - 0.255, // below 0 inside the four lobes
            lit = clamp(
                1.55 - hypot(at.x - x + ix, at.y - y + iy) / (s * 0.75),
            ),
            bloom = lit > 0.55,
            bend = edge < 0 ? 0.32 : -0.2, // the relief bends what is behind it
            [l, c] = night(x + ix * bend, y + iy * bend),
            on = max(l, lit);
        if (edge <= 0) {
            if (edge > -1.5 * one)
                return put(x, y, 0.55 + 0.45 * on, bloom ? 0 : c);
            if (edge > -3 * one) return soft(x, y, 0);
            const m = max(u, v),
                n = min(u, v),
                petal =
                    m > 0.07 &&
                    m < 0.32 &&
                    n < 0.062 * sin(PI * clamp((m - 0.07) / 0.25)) + 0.2 * one,
                sprig = abs(u - v) < 0.9 * one && m > 0.06 && m < 0.15;
            if (petal || sprig || hypot(u, v) < 0.05)
                return put(x, y, 0.5 + 0.5 * on, bloom ? 1 : c);
            if (
                m < 0.35 &&
                n < 0.062 * sin(PI * clamp((m - 0.03) / 0.33)) + 1.1 * one
            )
                return soft(x, y, 0); // a dark line around the petals
            if ((floor(abs(ix)) + floor(abs(iy))) % 2 === 0)
                return put(x, y, 0.3 + 0.55 * on, c); // beads
            return l > 0.9
                ? put(x, y, 0.75, c)
                : soft(x, y, l > 0.5 ? l * 0.5 : 0, c);
        }
        // the rosette between four flowers
        const a = 0.5 - u,
            b = 0.5 - v,
            r = hypot(a, b),
            turn = atan2(b, a),
            star = 0.105 + 0.03 * cos(turn * 8);
        if (r < 0.035) return put(x, y, 0.5 + 0.5 * on, c);
        if (r > 0.055 && r < star && abs(sin(turn * 4)) < 0.72)
            return put(x, y, 0.34 + 0.6 * on, c);
        soft(x, y, r < star + one || edge < 1.6 * one ? 0 : 0.07 + l * 0.75, c);
    };

    const sash = pane + 2 * wood,
        inner = h - 2 * FRAME;
    const sill = (x, y, a, d) => {
        if (d > 5) return soft(x, y, 0);
        if (d === 0 || d === 5 || a === -6 || a === w + 5)
            return put(x, y, 0.95);
        if (a > -6 && a < w + 5 && d === 2 && hash(floor(a / 21)) > 0.2)
            return put(x, y, 0.5);
        soft(x, y, 0);
    };
    const frame = (x, y, a, d) => {
        const k = min(a, w - 1 - a, d, h - 1 - d),
            side = d < FRAME ? 0 : d >= h - FRAME ? 1 : a < FRAME ? 2 : 3,
            along = side < 2 ? a : d;
        if (k === 0) return put(x, y, 1);
        // the grain: broken lines along the wood
        if (
            k < FRAME - 1 &&
            k % 2 === 0 &&
            hash(floor(along / 17 + k * 0.37) + k * 31 + side * 7) > 0.3
        )
            return put(x, y, 0.36);
        soft(x, y, 0);
    };
    for (let y = y0 - 2; y < y0 + h + SILL + 1; y++)
        for (let x = x0 - 7; x < x0 + w + 7; x++) {
            const a = x - x0,
                d = y - y0;
            if (d >= h) {
                sill(x, y, a, d - h);
                continue;
            }
            if (a < 0 || a >= w || d < 0) {
                soft(x, y, 0);
                continue;
            }
            if (a < FRAME || a >= w - FRAME || d < FRAME || d >= h - FRAME) {
                frame(x, y, a, d);
                continue;
            }
            let gx = a - FRAME;
            const gy = d - FRAME;
            if (gx === sash) {
                soft(x, y, 0); // the gap between the sashes
                continue;
            }
            if (gx > sash) gx -= sash + 1;
            const row = floor(gy / (pane + wood)),
                px = gx - wood,
                py = gy - row * (pane + wood) - wood;
            if (row < rows && px >= 0 && px < pane && py >= 0)
                glass(x, y, px, py);
            else if (
                gx === 0 ||
                gx === sash - 1 ||
                gy === 0 ||
                gy === inner - 1 ||
                ((px === -1 || px === pane) && py >= -1 && row < rows) ||
                ((py === -1 || py === -wood) && px >= -1 && px <= pane)
            )
                put(x, y, 0.72);
            else soft(x, y, 0);
        }
    // the latch
    const lx = x0 + FRAME + sash,
        ly = round(y0 + FRAME + inner / 2);
    for (let b = -6; b <= 6; b++)
        for (let a = -4; a <= 4; a++) {
            const q = hypot(a, b * 0.72);
            if (q >= 1.2 && q < 3.6) put(lx + a, ly + b, 1, 1);
            else if (q < 4.6) soft(lx + a, ly + b, 0);
        }
}
