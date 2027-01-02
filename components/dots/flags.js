// The flags that fly beside the landmarks, in their official proportions and colours.
const { sin, abs, hypot, atan2, round, floor, PI } = Math;

/** Dot colours. 0 and 1 are the page's own white and coral; the rest are for the flags, with the blues and the black lifted a little so that they show on a black page. */
export const PALETTE = [
    [241, 239, 233],
    [242, 160, 140],
    [230, 38, 48],
    [196, 14, 58],
    [44, 84, 214],
    [255, 210, 40],
    [0, 158, 84],
    [74, 74, 78],
];
const [WHITE, , RED, CRIMSON, BLUE, YELLOW, GREEN, BLACK] = PALETTE.keys();

// Inside a star with n points around x, y; a turns it and k is how deep its notches go.
const star = (u, v, x, y, r, n = 5, k = 0.42, a = 0) => {
    const step = PI / n,
        q = hypot(u - x, v - y) / r;
    let n1 = (atan2(u - x, y - v) - a) % (2 * step);
    if (n1 < 0) n1 += 2 * step;
    n1 = abs(n1 > step ? 2 * step - n1 : n1);
    // the edge runs straight from a point (radius 1) to a notch (radius k)
    return q * (k * sin(step - n1) + sin(n1)) <= k * sin(step);
};
const unionJack = (x, y) => {
    // x and y run from -1 to 1 across it
    if (abs(x) < 0.1 || abs(y) < 0.2) return RED;
    if (abs(x) < 0.2 || abs(y) < 0.38) return WHITE;
    const d = abs(abs(x) - abs(y));
    return d < 0.1 ? RED : d < 0.26 ? WHITE : BLUE;
};
// The five petals of the Hong Kong bauhinia, curling the same way round.
const petal = (u, v) => {
    const r = hypot(u - 0.75, v - 0.5) / 0.32;
    if (r > 1 || r < 0.1) return false;
    let n = (atan2(u - 0.75, 0.5 - v) - 0.55 * r + 0.3) % ((2 * PI) / 5);
    if (n < 0) n += (2 * PI) / 5;
    return abs(n - PI / 5) < 0.5 * sin(PI * r ** 0.8) ** 0.6;
};

// Width over height, and the colour at u, v: v runs from 0 at the top to 1, u from 0 at the pole to the width.
const FLAGS = {
    Japan: [1.5, (u, v) => (hypot(u - 0.75, v - 0.5) < 0.3 ? CRIMSON : WHITE)],
    Thailand: [
        1.5,
        (u, v) => {
            const d = abs(v - 0.5);
            return d < 1 / 6 ? BLUE : d < 1 / 3 ? WHITE : RED;
        },
    ],
    Switzerland: [
        1,
        (u, v) => {
            const x = abs(u - 0.5),
                y = abs(v - 0.5);
            return (x < 0.1 && y < 0.3125) || (y < 0.1 && x < 0.3125)
                ? WHITE
                : RED;
        },
    ],
    "United Arab Emirates": [
        2,
        (u, v) => (u < 0.5 ? RED : [GREEN, WHITE, BLACK][floor(v * 3)]),
    ],
    Vietnam: [
        1.5,
        (u, v) => (star(u, v, 0.75, 0.52, 0.34, 5, 0.42) ? YELLOW : RED),
    ],
    Taiwan: [
        1.5,
        (u, v) => {
            if (u > 0.75 || v > 0.5) return RED;
            const r = hypot(u - 0.375, v - 0.25);
            if (r < 0.105) return WHITE;
            return r > 0.13 && star(u, v, 0.375, 0.25, 0.215, 12, 0.55)
                ? WHITE
                : BLUE;
        },
    ],
    "Hong Kong": [1.5, (u, v) => (petal(u, v) ? WHITE : RED)],
    Australia: [
        2,
        (u, v) => {
            if (u < 1 && v < 0.5) return unionJack(u * 2 - 1, v * 4 - 1);
            for (const [x, y, r, n] of [
                [1.5, 0.83, 0.095, 7],
                [1.25, 0.44, 0.095, 7],
                [1.5, 0.17, 0.095, 7],
                [1.72, 0.37, 0.095, 7],
                [1.6, 0.54, 0.055, 5],
            ])
                if (star(u, v, x, y, r, n, 0.5)) return WHITE;
            return BLUE;
        },
    ],
    Indonesia: [1.5, (u, v) => (v < 0.5 ? RED : WHITE)],
    Malaysia: [
        2,
        (u, v) => {
            if (u > 1 || v > 8 / 14) return floor(v * 14) % 2 ? WHITE : RED;
            const y = 4 / 14;
            return (hypot(u - 0.4, v - y) < 0.215 &&
                hypot(u - 0.485, v - y) > 0.185) ||
                star(u, v, 0.68, y, 0.18, 14, 0.5)
                ? YELLOW
                : BLUE;
        },
    ],
};

// Small emblems that only read when they are set dot by dot: where their middle is, the largest flag they are for, the colour.
const PATCHES = {
    Taiwan: [
        [
            "...#.../.#...#./..###../#.###.#/..###../.#...#./...#...",
            0.375,
            0.25,
            19,
            WHITE,
            BLUE,
        ],
    ],
    Australia: [["#.#.#/.###./#####/.###./#.#.#", 0.5, 0.75, 99, WHITE, BLUE]],
};

/** A flag h dots high: its width and the colour of every dot, or null for a country without one here. */
export function weave(country, h) {
    if (!FLAGS[country]) return null;
    const [ratio, tint] = FLAGS[country],
        w = round(h * ratio),
        cells = new Uint8Array(w * h),
        S = 5;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            // the colour that covers most of the dot
            const votes = new Uint8Array(PALETTE.length);
            for (let j = 0; j < S; j++)
                for (let i = 0; i < S; i++)
                    votes[
                        tint(
                            ((x + (i + 0.5) / S) / w) * ratio,
                            (y + (j + 0.5) / S) / h,
                        )
                    ]++;
            cells[y * w + x] = votes.indexOf(
                votes.reduce((a, b) => (b > a ? b : a)),
            );
        }
    for (const [rows, u, v, top, ink, ground] of PATCHES[country] ?? []) {
        if (h > top) continue;
        const map = rows.split("/"),
            half = map.length / 2;
        map.forEach((row, j) =>
            [...row].forEach((q, i) => {
                const x = round((u / ratio) * w - half) + i,
                    y = round(v * h - half) + j;
                if (y >= 0 && y < h)
                    cells[y * w + x] = q === "#" ? ink : ground;
            }),
        );
    }
    return { w, h, cells };
}
