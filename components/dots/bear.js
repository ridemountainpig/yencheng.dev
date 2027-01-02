// A Hokkaido brown bear that sits and raises a paw. It is modelled as soft solids lit from the upper left, with fur combed over them.
const { sin, cos, exp, hypot, sqrt, min, max, abs, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t,
    ramp = (a, b, v) => {
        const t = min(1, max(0, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };
const hash = (x, y) => {
    const n = sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - floor(n);
};
const noise = (x, y) => {
    const i = floor(x),
        j = floor(y),
        u = ramp(0, 1, x - i),
        v = ramp(0, 1, y - j);
    return mix(
        mix(hash(i, j), hash(i + 1, j), u),
        mix(hash(i, j + 1), hash(i + 1, j + 1), u),
        v,
    );
};

// The solids: middle x, y and depth, half sizes, turn, and how light the fur is.
const BODY = [
    [0, 22, 0, 26, 21, 20, 0, 0.4],
    [-1, 42, 1, 22, 21, 17, 0, 0.44],
    [1, 58, 3, 17, 13, 14, 0, 0.6],
    // the arm that rests on the knee
    [20, 47, 8, 9.5, 14, 11, 0.35, 0.5],
    [25, 33, 20, 7, 12.5, 8, 0.12, 0.5],
    [23.5, 22.5, 25, 7, 6, 6, 0, 0.44],
    // thighs
    [-20, 14, 11, 16, 12.5, 14, 0.3, 0.46],
    [22, 13, 11, 16, 12, 13, -0.3, 0.46],
];
const HEAD = [
    [2, 76, 14, 14, 12.5, 13, 0, 0.8],
    [2, 69.5, 12, 16.5, 10.5, 12, 0, 0.56],
    [-9, 87, 9, 5, 5.2, 4, 0.2, 0.5],
    [13, 87, 9, 5, 5.2, 4, -0.2, 0.5],
];
const MUZZLE = [
    [4.6, 70.8, 27, 7.2, 6.4, 10, 0, 1.08],
    [3.4, 75.6, 21, 5, 5, 6.6, 0, 1],
];
const ELBOW = [-27, 57];
const SHOULDER = [-21, 53, 8, 13, 9.5, 10, -0.35, 0.48];
const ARM = [
    [-29, 67, 10, 8.2, 15, 8.5, 0.08, 0.5],
    [-30, 82, 12, 8.2, 8.4, 6, 0, 0.4],
];
const FEET = [
    [-29, 9.5, 24, 9, 10, 5, 0.22, 0.42],
    [33, 10, 24, 9, 10, 5, -0.36, 0.42],
];

// Pads and claws, in the paw's own frame: the toes point up.
function sole(x, y, long) {
    let claw = 9;
    for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.36,
            tx = sin(a) * 6.9,
            ty = cos(a) * 5.4 - 0.2;
        if (hypot((x - tx) / 1.02, (y - ty) / 1.45) < 1) return 0.78;
        // a claw runs on from its toe
        const cx = x - tx,
            cy = y - ty,
            along = cx * sin(a) + cy * cos(a),
            side = abs(cx * cos(a) - cy * sin(a));
        if (along > 1.9 && along < 4.9)
            claw = min(claw, side / (0.74 - along * 0.06));
    }
    if (claw < 1) return 0.88;
    const pad = long
        ? hypot(
              (x - sin(y * 0.3) * 0.4) / mix(3.4, 5, ramp(-7, 1, y)),
              (y + 2.8) / 5.2,
          )
        : hypot(x / 5.2, (y + 1 + x * x * 0.05) / 2.7);
    if (pad < 1) return 0.66;
    return pad < 1.25 ? 0.1 : -1;
}

/** The bear in w by h dots, k to a unit, standing foot dots above the lower edge: the tone of each, -1 beside it. up runs from 0 to 1 as it waves. */
export function bear(up, w, h, k, foot) {
    const sway = (0.5 - up) * 0.34 + 0.06,
        cs = cos(sway),
        sn = sin(sway),
        strand = min(0.95, k * 0.6), // no tuft is narrower than the dots can show
        X = (i) => (i + 0.5 - w / 2) / k,
        Y = (j) => (h - foot - j - 0.5) / k,
        turned = (x, y) => {
            const a = x - ELBOW[0],
                b = y - ELBOW[1];
            return [ELBOW[0] + a * cs + b * sn, ELBOW[1] - a * sn + b * cs];
        };
    // How far each dot stands out and its colour. The solids melt into each other where they meet.
    const depth = new Float32Array(w * h).fill(NaN),
        dye = new Float32Array(w * h),
        STILL = [...BODY, ...FEET, ...HEAD, ...MUZZLE, SHOULDER];
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
            const x = X(i),
                y = Y(j);
            let sum = 0,
                z = 0,
                t = 0;
            const add = (list, x, y) => {
                const loose =
                    (noise(x * 0.75 + y * 0.11, y * 0.24) - 0.5) * 0.2 +
                    (noise(x * 1.5 + 30, y * 0.48) - 0.5) * 0.12;
                for (const [px, py, pz, a, b, c, turn, tint] of list) {
                    const dx = x - px,
                        dy = y - py,
                        u = (dx * cos(turn) + dy * sin(turn)) / a,
                        v = (dy * cos(turn) - dx * sin(turn)) / b,
                        q = u * u + v * v + loose;
                    if (q >= 1) continue;
                    const high = pz + c * sqrt(1 - max(0, q)),
                        m = exp(high);
                    sum += m;
                    z += m * high;
                    t += m * tint;
                }
            };
            add(STILL, x, y);
            add(ARM, ...turned(x, y));
            if (sum) {
                depth[j * w + i] = z / sum;
                dye[j * w + i] = t / sum;
            }
        }
    const shade = (x, y, i, j) => {
        // paws and soles have no fur
        const [ax, ay] = turned(x, y),
            palm = sole(ax + 30, ay - 82.5, false);
        if (palm >= 0) return palm;
        for (const [fx, fy, , , , , turn] of FEET) {
            const s = sole(
                (x - fx) * cos(turn) + (y - fy) * sin(turn),
                (y - fy) * cos(turn) - (x - fx) * sin(turn),
                true,
            );
            if (s >= 0) return s;
        }
        const z = depth[j * w + i];
        if (!(z === z)) {
            // a dark edge keeps whatever is behind the bear off its fur
            for (let b = max(0, j - 2); b <= min(h - 1, j + 2); b++)
                for (let a = max(0, i - 2); a <= min(w - 1, i + 2); a++)
                    if (depth[b * w + a] > -99) return 0;
            return -1;
        }
        const face = hypot((x - 2) / 17, (y - 75) / 17) < 1,
            near = (a, b) => hypot(x - a, y - b);
        if (face) {
            // eyes and nose stay a few dots large when the bear is small
            const least = 1.45 / k,
                eye = max(1.8, least);
            if (least < 1.6 && min(near(-3.1, 79.2), near(8.1, 79.2)) < 0.62)
                return 1;
            if (min(near(-2.6, 78.4), near(8.6, 78.4)) < eye) return 0;
            // the nose with its shine, the line under it and the mouth
            if (hypot((x - 4) / 1.4, (y - 74.6) / 0.5) < 1 && least < 1.6)
                return 0.62;
            if (
                hypot(
                    (x - 4.8) / max(3.6, least * 1.9),
                    (y - 73.5) / max(2.4, least * 1.2),
                ) < 1
            )
                return 0;
            const side = abs(x - 4.8);
            if (side < 0.5 && y < 72 && y > 68.6) return 0.1;
            if (side < 5 && abs(y - 68.8 + abs(side - 2.6) * 0.5) < 0.55)
                return 0;
            const ear = min(
                hypot((x + 8.8) / 2.8, (y - 87) / 3),
                hypot((x - 12.8) / 2.8, (y - 87) / 3),
            );
            if (ear < 1) return 0.1 + 0.2 * noise(x * 2, y);
        }
        const at = (a, b) => {
                const q = depth[b * w + a];
                return q === q ? q : z - 7;
            },
            nx = ((at(i - 1, j) - at(i + 1, j)) * k) / 2,
            ny = ((at(i, j + 1) - at(i, j - 1)) * k) / 2,
            lit = max(0, (-0.36 * nx + 0.5 * ny + 0.79) / hypot(nx, ny, 1)),
            // the fur falls away from the middle of the bear
            comb = x * 0.003 * (80 - y),
            fur =
                noise((x + comb) * strand, y * 0.2) * 0.75 +
                noise((x - comb) * strand * 2, y * 0.45) * 0.25,
            mane =
                0.24 *
                ramp(20, 6, abs(x + 1)) *
                ramp(30, 52, y) *
                ramp(74, 60, y),
            socket = face
                ? 0.34 * exp(-(min(near(-2.6, 78.6), near(8.6, 78.6)) ** 2) / 8)
                : 0;
        return min(
            1,
            max(
                0.09,
                (dye[j * w + i] + mane) *
                    (0.08 + 1.06 * lit ** (face ? 1.1 : 1.9)) *
                    (face ? 0.7 + fur * 0.6 : 0.12 + fur * 1.42) -
                    socket,
            ),
        );
    };
    return depth.map((_, n) => {
        const i = n % w,
            j = floor(n / w);
        return shade(X(i), Y(j), i, j);
    });
}
