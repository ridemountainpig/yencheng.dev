// One landmark for each place. Drawn upright in units: x from the middle, y up from the ground, about 100 tall.
// d is a small pen: f fills, l strokes (width in dots), r is a box, o an oval, s a smooth shape. Tones run 0 to 1; HOT + tone is coral.
const HOT = 10;
export const LANDMARKS = (() => {
    const { sin, cos, PI, abs, max } = Math;
    const mirror = (d, x, fn) => {
        for (const s of [-1, 1])
            fn((p) => p.map((v, i) => (i % 2 ? v : x + s * v)), s);
    };
    // A tiled roof: wide eaves that curl up at the corners.
    const roof = (d, x, y, w, h, tone, edge) => {
        const p = [
            x - w,
            y + h * 0.32,
            x - w * 0.8,
            y,
            x + w * 0.8,
            y,
            x + w,
            y + h * 0.32,
            x + w * 0.64,
            y + h * 0.62,
            x + w * 0.5,
            y + h,
            x - w * 0.5,
            y + h,
            x - w * 0.64,
            y + h * 0.62,
        ];
        d.l(0, 3, ...p, p[0], p[1]);
        d.f(tone, ...p);
        d.l(
            edge,
            1,
            x - w,
            y + h * 0.32,
            x - w * 0.8,
            y,
            x + w * 0.8,
            y,
            x + w,
            y + h * 0.32,
        );
    };
    const gable = (d, x, y, w, h, tone, edge) => {
        d.l(0, 2.6, x - w, y, x, y + h, x + w, y);
        d.f(tone, x - w, y, x, y + h, x + w, y);
        d.l(edge, 1, x - w, y, x, y + h, x + w, y);
    };
    // A Japanese castle keep: [half width, wall height, roof height] floor by floor.
    const keep = (d, x, y, floors, o) => {
        for (const [w, a, b, g] of floors) {
            d.r(0, x - w - 1, y, w * 2 + 2, a + 1);
            d.r(o.wall, x - w, y, w * 2, a);
            if (o.board) d.r(o.board, x - w, y, w * 2, a * 0.5);
            for (let i = 0, n = max(3, Math.round(w / 3.4)); i < n; i++)
                d.r(
                    o.window,
                    x - w + (w * 2 * (i + 0.5)) / n - 0.9,
                    y + a * 0.34,
                    1.8,
                    a * 0.42,
                );
            roof(d, x, y + a, w * 1.26, b, o.roof, o.edge);
            if (g)
                gable(
                    d,
                    x + (g === 2 ? 0 : 0),
                    y + a + 0.4,
                    w * 0.46,
                    b * 0.95,
                    o.roof,
                    o.edge,
                );
            y += a + b * 0.8;
        }
        const w = floors[floors.length - 1][0];
        gable(d, x, y - 0.6, w * 0.8, w * 0.62, o.roof, o.edge);
        d.l(o.fin, 1.8, x - w * 0.5, y + w * 0.55, x - w * 0.62, y + w * 0.95);
        d.l(o.fin, 1.8, x + w * 0.5, y + w * 0.55, x + w * 0.62, y + w * 0.95);
        d.l(o.edge, 1.4, x - w * 0.5, y + w * 0.5, x + w * 0.5, y + w * 0.5);
    };
    const stones = (d, l, r, y, h, bend, a, b) => {
        // a wall of fitted stones that flares towards the ground
        const at = (v) => bend * (1 - v) ** 2.2,
            p = [];
        for (let i = 0; i <= 10; i++) p.push(l - at(i / 10), y + (h * i) / 10);
        for (let i = 10; i >= 0; i--) p.push(r + at(i / 10), y + (h * i) / 10);
        d.l(0, 3, ...p);
        d.f(d.g(l - bend, a, r + bend, b), ...p);
        for (let j = 1; j < 6; j++) {
            const v = j / 6,
                Y = y + h * v;
            d.l(0, 0.9, l - at(v), Y, r + at(v), Y);
            for (let i = 0; i < 12; i++) {
                const x =
                    l - at(v) + ((r - l + 2 * at(v)) * (i + (j % 2) / 2)) / 12;
                d.l(0, 0.9, x, Y, x, Y - h / 6);
            }
        }
    };
    return {
        Tokyo: [
            "TOKYO TOWER",
            44,
            100,
            (d) => {
                const hw = (v) =>
                        21 *
                            (v < 0.62
                                ? 0.06 + 0.94 * (1 - v / 0.62) ** 1.75
                                : 0.06 * (1 - (v - 0.62) * 1.6)) +
                        0.35,
                    lv = [];
                for (let v = 0, s = 0.085; v < 0.84; v += s, s *= 0.9)
                    lv.push(v);
                const o = [];
                for (let v = 0; v <= 1; v += 0.04) o.push(-hw(v) - 1, v * 100);
                for (let v = 1; v >= 0; v -= 0.04) o.push(hw(v) + 1, v * 100);
                d.f(0, ...o);
                lv.forEach((v, i) => {
                    const e = lv[i + 1] ?? 0.86,
                        a = hw(v),
                        c = hw(e),
                        t = v > 0.5 && i % 3 === 1 ? 1 : HOT + 1;
                    for (const s of [-1, 1]) {
                        d.l(
                            t,
                            v < 0.4 ? 2.3 : 1.7,
                            s * a,
                            v * 100,
                            s * c,
                            e * 100,
                        );
                        if (v > 0.16)
                            d.l(t, 1, s * a, v * 100, -s * c, e * 100);
                        else
                            d.l(
                                t,
                                1.1,
                                s * a * 0.52,
                                v * 100,
                                s * c * 0.5,
                                e * 100,
                            );
                    }
                    if (v > 0.1) d.l(t, 1.1, -a, v * 100, a, v * 100);
                });
                d.l(HOT + 1, 1.5, -11.5, 12, 0, 19, 11.5, 12);
                d.l(1, 1.6, 0, 84, 0, 98);
                d.o(HOT + 1, 0, 98.5, 1.2, 1.2);
                for (const [v, r, h] of [
                    [0.43, 1.5, 5],
                    [0.68, 2.1, 3],
                ]) {
                    const a = hw(v) * r + 2;
                    d.r(0, -a - 0.8, v * 100 - 0.8, a * 2 + 1.6, h + 1.6);
                    d.r(1, -a, v * 100, a * 2, h);
                    d.r(0, -a + 1, v * 100 + h * 0.35, a * 2 - 2, h * 0.28);
                }
            },
        ],
        // The clock tower on the old police station, four storeys under a roof like a police cap, and the arcade beside it.
        Phuket: [
            "PHUKET OLD TOWN",
            88,
            102,
            (d) => {
                const arch = (v, x, y, w, h) => {
                    d.r(v, x - w, y, w * 2, h - w);
                    d.o(v, x, y + h - w, w, w);
                };
                const ledge = (x, y, w, h = 1.6) => {
                    d.r(0, x - w - 0.8, y - 1.2, w * 2 + 1.6, h + 2.4);
                    d.r(1, x - w, y, w * 2, h);
                };
                // the shophouses, a covered walk below and shutters above
                const wall = d.g(-8, 0.5, 44, 0.3);
                d.r(0, -8, 0, 53, 50);
                d.r(wall, -8, 0, 51, 45);
                for (let i = 0; i < 3; i++) {
                    const x = 3 + i * 16;
                    arch(1, x, 0, 6.9, 21.5);
                    arch(0, x, 0, 5.5, 20);
                    d.r(0.22, x - 2.6, 0, 5.2, 11);
                    for (const s of [-3.4, 3.4]) {
                        arch(1, x + s, 28, 2.9, 12.6);
                        arch(0, x + s, 28, 1.9, 11.6);
                        d.l(0.6, 1, x + s, 28, x + s, 37);
                    }
                }
                for (let i = 0; i < 4; i++) {
                    d.r(0, -6.6 + i * 16, 0, 3.2, 14);
                    d.r(0.9, -6 + i * 16, 0, 2, 13);
                }
                ledge(18, 23, 26, 1.4);
                ledge(18, 43.5, 26.5, 1.8);
                for (let i = 0; i < 13; i++)
                    d.r(0.85, -5 + i * 4, 46.6, 1.6, 3.2);
                d.r(1, -7, 50, 51.5, 1.2);
                // the tower
                const X = -22,
                    lit = d.g(X - 15, 0.72, X + 15, 0.4);
                d.r(0, X - 16.5, 0, 33, 84);
                d.r(lit, X - 15, 0, 30, 25);
                arch(1, X, 0, 9, 21.5);
                arch(0, X, 0, 7.4, 19.8);
                d.r(lit, X - 14, 25, 28, 20);
                for (const s of [-8, 0, 8]) {
                    arch(1, X + s, 28, 3.4, 14);
                    arch(0, X + s, 28, 2.2, 12.8);
                }
                d.r(lit, X - 13, 45, 26, 15);
                for (const s of [-5, 5]) {
                    arch(1, X + s, 47.5, 3.6, 10.5);
                    arch(0, X + s, 47.5, 2.4, 9.3);
                }
                d.r(lit, X - 13, 60, 26, 23);
                d.o(0, X, 71.2, 10.6, 10.6);
                d.o(1, X, 71.2, 9.4, 9.4);
                d.o(0, X, 71.2, 7.8, 7.8);
                for (let i = 0; i < 12; i++) {
                    const a = (i * PI) / 6;
                    d.l(
                        0.9,
                        1,
                        X + 6.4 * sin(a),
                        71.2 + 6.4 * cos(a),
                        X + 7 * sin(a),
                        71.2 + 7 * cos(a),
                    );
                }
                d.l(HOT + 1, 1.7, X, 71.2, X - 3.6, 73.8);
                d.l(HOT + 1, 1.7, X, 71.2, X + 4.6, 75.4);
                ledge(X, 23.6, 16);
                ledge(X, 43.6, 15.2);
                ledge(X, 58.4, 14.4);
                // its cap: a wide brim, a low dome and a finial
                d.r(0, X - 18, 81.5, 36, 4);
                const cap = [
                    X - 17.5,
                    83,
                    X - 12,
                    86,
                    X - 11,
                    91,
                    X - 6,
                    96,
                    X,
                    97.4,
                    X + 6,
                    96,
                    X + 11,
                    91,
                    X + 12,
                    86,
                    X + 17.5,
                    83,
                ];
                d.l(0, 3, ...cap);
                d.f(d.g(X - 14, 0.95, X + 14, 0.45), ...cap);
                d.L(0, 1, X - 4.5, 86, X - 4, 92, X - 1.5, 97);
                d.L(0, 1, X + 4.5, 86, X + 4, 92, X + 1.5, 97);
                d.l(0, 1.2, X - 12, 86.2, X + 12, 86.2);
                ledge(X, 82, 17.5, 1.5);
                d.l(1, 1.6, X, 97, X, 103);
                d.o(1, X, 99.4, 1.5, 1.5);
            },
        ],
        // Asahikawa has no building everyone knows, so it gets a Hokkaido brown bear that has just caught a salmon.
        Asahikawa: [
            "HOKKAIDO BROWN BEAR",
            142,
            78,
            (d) => {
                const at = (p) => p.map((v, i) => (i % 2 ? v : v - 14)),
                    part = (v, ...p) => {
                        d.S(0, 2.6, ...at(p));
                        d.s(v, ...at(p));
                    },
                    hair = (...p) => d.L(0, 1.1, ...at(p));
                const coat = d.g(-64, 0.42, 40, 0.8);
                // the legs on the far side
                part(
                    0.24,
                    24,
                    40,
                    32,
                    22,
                    35,
                    8,
                    34,
                    -1,
                    50,
                    -1,
                    51,
                    3,
                    44,
                    7,
                    44,
                    20,
                    40,
                    40,
                );
                part(
                    0.24,
                    -34,
                    32,
                    -26,
                    18,
                    -29,
                    8,
                    -28,
                    -1,
                    -13,
                    -1,
                    -12,
                    3,
                    -18,
                    7,
                    -15,
                    18,
                    -8,
                    32,
                );
                // the body, highest at the shoulders
                part(
                    coat,
                    -53,
                    38,
                    -53,
                    54,
                    -44,
                    64,
                    -28,
                    65,
                    -10,
                    60,
                    4,
                    64,
                    16,
                    75,
                    28,
                    71,
                    38,
                    63,
                    42,
                    48,
                    35,
                    34,
                    26,
                    27,
                    8,
                    24,
                    -14,
                    23,
                    -28,
                    26,
                    -44,
                    24,
                );
                // the near legs
                part(
                    coat,
                    -54,
                    46,
                    -54,
                    28,
                    -44,
                    19,
                    -49,
                    9,
                    -48,
                    -1,
                    -30,
                    -1,
                    -29,
                    4,
                    -37,
                    7,
                    -35,
                    16,
                    -25,
                    26,
                    -21,
                    42,
                    -36,
                    54,
                );
                part(
                    coat,
                    8,
                    44,
                    12,
                    24,
                    11,
                    9,
                    9,
                    -1,
                    28,
                    -1,
                    29,
                    4,
                    24,
                    8,
                    25,
                    22,
                    32,
                    42,
                    20,
                    56,
                );
                d.s(
                    coat,
                    ...at([
                        -50, 34, -52, 54, -36, 62, -18, 52, -20, 36, -32, 30,
                    ]),
                );
                d.s(
                    coat,
                    ...at([4, 38, 8, 62, 24, 68, 36, 54, 30, 36, 18, 32]),
                );
                for (const x of [-44, -39, -34, 14, 19, 24])
                    d.l(0, 1, x - 14, 0, x - 14, 2.6);
                hair(-22, 50, -22, 40, -28, 30);
                hair(5, 52, 8, 42, 11, 32);
                hair(12, 66, 18, 62, 20, 55);
                hair(-8, 34, -2, 31, 4, 32);
                hair(-40, 54, -34, 55, -30, 51);
                // ears, then the head
                for (const [x, y] of [
                    [17, 75],
                    [36, 76],
                ]) {
                    d.o(0, x, y, 6.6, 6.6);
                    d.o(0.8, x, y, 5.3, 5.3);
                    d.o(0.12, x + 0.6, y - 0.4, 2.7, 2.7);
                }
                // the salmon
                const fish = at([
                    52, 22, 58, 36, 68, 50, 82, 57, 88, 54, 86, 43, 77, 31, 64,
                    24,
                ]);
                d.S(0, 3, ...fish);
                d.s(HOT + 1, ...fish);
                const fin = at([59, 30, 46, 31, 50, 24, 49, 16, 61, 25]);
                d.l(0, 2.4, ...fin);
                d.f(HOT + 1, ...fin);
                d.L(0, 1, ...at([77, 53, 79, 47, 84, 45]));
                d.o(0, 68.5, 51.5, 1.1, 1.1);
                part(
                    d.g(14, 0.6, 58, 1),
                    25,
                    56,
                    28,
                    71,
                    40,
                    78,
                    53,
                    75,
                    57,
                    65,
                    64,
                    62.5,
                    74,
                    63,
                    76,
                    59,
                    75,
                    50,
                    72,
                    45,
                    60,
                    44,
                    48,
                    41,
                    36,
                    40,
                    27,
                    46,
                );
                d.L(0, 1.4, ...at([73, 51, 66, 50, 57, 50, 52, 54]));
                d.o(0, 56.6, 58.8, 3, 2.4);
                d.o(0, 34, 63.6, 2.3, 2.2);
                // the river it stands in
                for (const [a, b, y] of [
                    [-68, -52, -2],
                    [-44, -10, -3.4],
                    [2, 28, -2.4],
                    [38, 62, -3.4],
                ])
                    d.l(0.8, 1, a, y, b, y);
            },
        ],
        Osaka: [
            "OSAKA CASTLE",
            88,
            100,
            (d) => {
                stones(d, -30, 30, 0, 21, 9, 0.85, 0.3);
                keep(
                    d,
                    0,
                    21,
                    [
                        [26, 7, 11, 1],
                        [21, 6, 10, 1],
                        [16, 5.5, 9, 1],
                        [11.5, 5, 7.5],
                        [9, 7, 6],
                    ],
                    {
                        wall: 0.98,
                        window: 0,
                        roof: 0.32,
                        edge: HOT + 1,
                        fin: HOT + 1,
                    },
                );
            },
        ],
        Hakodate: [
            "GORYOKAKU",
            112,
            104,
            (d) => {
                d.f(0, 25, 26, 45, 26, 41, 76, 29, 76);
                d.f(d.g(28, 1, 42, 0.35), 29.5, 26, 40.5, 26, 38, 76, 32, 76);
                for (let y = 32; y < 76; y += 5) d.l(0, 0.8, 28, y, 42, y);
                d.f(0, 21, 75, 25, 96, 45, 96, 49, 75, 35, 70);
                d.f(
                    d.g(22, 1, 48, 0.45),
                    25,
                    78,
                    28,
                    93,
                    42,
                    93,
                    45,
                    78,
                    35,
                    74,
                );
                d.l(0, 1.6, 25, 84, 45, 84);
                d.l(0, 1, 26, 88.5, 44, 88.5);
                d.l(1, 1.4, 35, 93, 35, 104);
                const star = (r, q) => {
                    const p = [];
                    for (let i = 0; i < 5; i++) {
                        const a = i * PI * 0.4 + 0.12,
                            at = (e, m) =>
                                p.push(
                                    -4 + 54 * r * m * sin(a + e),
                                    26 - 27 * r * m * cos(a + e),
                                );
                        at(-0.3, 0.64);
                        at(-0.2, 0.78);
                        at(0, 1);
                        at(0.2, 0.78);
                        at(0.3, 0.64);
                        at(PI * 0.2, 0.53 * q);
                    }
                    return p;
                };
                let p = star(1.06, 1.06);
                d.f(0, ...p);
                p = star(1, 1.05);
                d.l(1, 1.6, ...p, p[0], p[1]);
                p = star(0.86, 0.98);
                d.f(d.g(-50, 0.62, 44, 0.26), ...p);
                d.l(1, 1, ...p, p[0], p[1]);
                for (let i = 0; i < 26; i++) {
                    const a = i * 2.4,
                        r = 9 + ((i * 7.3) % 17);
                    d.o(
                        i % 3 ? 1 : HOT + 1,
                        -4 + r * cos(a),
                        26 + r * 0.5 * sin(a),
                        1.3,
                        1.2,
                    );
                }
                d.r(0, -14, 21, 20, 11);
                d.r(1, -12, 22, 16, 4.6);
                for (let i = 0; i < 5; i++) d.r(0, -11 + i * 3.1, 23, 1.5, 2);
                roof(d, -4, 26.5, 11, 5, 0.45, 1);
                d.r(0, -6, 31, 4, 4);
                d.r(1, -5.4, 31, 2.8, 3);
            },
        ],
        Zurich: [
            "GROSSMUENSTER",
            74,
            100,
            (d) => {
                d.f(0, -25, 0, 25, 0, 25, 47, 0, 60, -25, 47);
                d.f(0.4, -24, 0, 24, 0, 24, 40, 0, 52, -24, 40);
                d.l(1, 1.2, -24, 40, 0, 52, 24, 40);
                d.s(0, -6, 0, -6, 10, 0, 17, 6, 10, 6, 0);
                d.L(1, 1.2, -7.4, 0, -7.4, 11, 0, 19, 7.4, 11, 7.4, 0);
                d.o(0, 0, 35, 6, 6);
                d.O(1, 1.2, 0, 35, 7, 7);
                d.l(1, 0.9, -5, 35, 5, 35);
                d.l(1, 0.9, 0, 30, 0, 40);
                for (const s of [-1, 1]) {
                    const x = s * 24;
                    d.r(0, x - 11.6, 0, 23.2, 72);
                    d.r(d.g(x - 11, 1, x + 11, 0.42), x - 10.4, 0, 20.8, 70);
                    for (const y of [17, 33, 49, 67]) {
                        d.l(0, 1.1, x - 10.4, y, x + 10.4, y);
                        d.l(1, 1, x - 11.4, y + 1.6, x + 11.4, y + 1.6);
                    }
                    for (const [y, h, n] of [
                        [5, 7, 1],
                        [21, 7, 2],
                        [37, 8, 2],
                        [53, 10, 3],
                    ])
                        for (let i = 0; i < n; i++) {
                            const q = x + (i - (n - 1) / 2) * 6;
                            d.s(
                                0,
                                q - 1.8,
                                y,
                                q - 1.8,
                                y + h - 2,
                                q,
                                y + h,
                                q + 1.8,
                                y + h - 2,
                                q + 1.8,
                                y,
                            );
                        }
                    for (const e of [-9.6, -3.2, 3.2, 9.6])
                        d.f(1, x + e - 1.3, 70, x + e, 77, x + e + 1.3, 70);
                    d.r(0, x - 8.2, 71, 16.4, 9);
                    d.r(d.g(x - 7, 1, x + 7, 0.4), x - 7, 71, 14, 8);
                    for (const e of [-4, 0, 4])
                        d.r(0, x + e - 0.9, 73, 1.8, 4.6);
                    d.S(
                        0,
                        2.4,
                        x - 8,
                        79,
                        x - 6.6,
                        87,
                        x,
                        91,
                        x + 6.6,
                        87,
                        x + 8,
                        79,
                    );
                    d.s(
                        HOT + 0.9,
                        x - 8,
                        79,
                        x - 6.6,
                        87,
                        x,
                        91,
                        x + 6.6,
                        87,
                        x + 8,
                        79,
                    );
                    d.L(0, 0.9, x - 2.6, 79, x - 2.2, 86, x, 91);
                    d.L(0, 0.9, x + 2.6, 79, x + 2.2, 86, x, 91);
                    d.l(1, 1.3, x, 91, x, 100);
                    d.l(1, 1.1, x - 1.7, 97, x + 1.7, 97);
                }
            },
        ],
        Dubai: [
            "BURJ KHALIFA",
            46,
            112,
            (d) => {
                const col = [
                    [-20, 9],
                    [-17, 21],
                    [-14, 34],
                    [-11, 47],
                    [-8, 60],
                    [-5, 73],
                    [-2, 88],
                    [1, 80],
                    [4, 67],
                    [7, 54],
                    [10, 40],
                    [13, 28],
                    [16, 15],
                ];
                for (const [x, h] of col) d.r(0, x - 0.9, 0, 4.8, h + 1);
                for (const [x, h] of col) {
                    d.r(d.g(-20, 1, 19, 0.32), x, 0, 2.1, h);
                    d.l(1, 1, x - 0.2, h, x + 2.4, h);
                }
                for (const y of [18, 37, 56, 74]) {
                    d.r(0, -21, y, 42, 1.5);
                }
                d.r(0, -2.2, 86, 4.4, 26);
                d.r(1, -1.3, 86, 2.6, 9);
                d.l(1, 1.6, 0, 94, 0, 104);
                d.l(HOT + 1, 1.1, 0, 104, 0, 112);
                d.f(0.6, -26, 0, 26, 0, 21, 4, -21, 4);
                d.l(1, 1, -26, 0, 26, 0);
            },
        ],
        "Da Nang": [
            "DRAGON BRIDGE",
            150,
            62,
            (d) => {
                const y = (x) =>
                    25 +
                    12 *
                        sin(((x + 58) / 116) * PI * 4 - 1.1) *
                        (x > 40 ? 1 - (x - 40) / 60 : 1);
                for (const x of [-56, -19, 19, 54]) {
                    d.f(0, x - 5, 0, x + 5, 0, x + 7, 17, x - 7, 17);
                    d.f(
                        d.g(x - 5, 0.9, x + 5, 0.35),
                        x - 3.6,
                        0,
                        x + 3.6,
                        0,
                        x + 5.4,
                        15,
                        x - 5.4,
                        15,
                    );
                }
                for (let x = -72; x <= 74; x += 3)
                    d.r(1, x, 1 + (x % 2 ? 0 : 1.4), 1.8, 0.8);
                const body = [];
                for (let x = -62; x <= 58; x += 2) body.push(x, y(x));
                const deck = () => {
                    d.r(0, -75, 14.6, 150, 6.4);
                    d.r(1, -74, 18, 148, 1.6);
                    d.r(0.45, -74, 15.6, 148, 2.2);
                };
                deck();
                d.L(0, 9, ...body);
                d.L(HOT + 1, 6.4, ...body);
                for (let x = -60; x < 56; x += 4.6) {
                    const a = y(x),
                        s = y(x + 1) - a,
                        n = Math.hypot(1, s),
                        nx = -s / n,
                        ny = 1 / n;
                    d.l(
                        0,
                        0.8,
                        x - nx * 1.6,
                        a - ny * 1.6,
                        x + 1 + nx * 1.4,
                        a + ny * 1.4,
                    );
                    d.f(
                        HOT + 1,
                        x - 1.8 + nx * 3,
                        a + ny * 3,
                        x - 2.6 + nx * 7.4,
                        a + ny * 7.4,
                        x + 1.6 + nx * 3,
                        a + ny * 3,
                    );
                }
                for (let x = -72; x < 74; x += 6)
                    if (abs(y(x) - 19) > 7) d.l(0.8, 0.8, x, 19.5, x, 23);
                const e = y(58);
                d.L(HOT + 1, 3, -62, y(-62), -67, y(-62) + 3, -71, y(-62) + 10);
                d.f(
                    HOT + 1,
                    -74,
                    y(-62) + 8,
                    -70,
                    y(-62) + 19,
                    -66.6,
                    y(-62) + 9,
                );
                const H = [
                    54,
                    e - 5,
                    47,
                    e + 1,
                    52,
                    e + 2,
                    46,
                    e + 7,
                    53,
                    e + 8,
                    50,
                    e + 14,
                    58,
                    e + 13,
                    63,
                    e + 15,
                    66,
                    e + 11,
                    72,
                    e + 10,
                    74,
                    e + 13,
                    77,
                    e + 9,
                    76,
                    e + 5,
                    65,
                    e + 3,
                    74,
                    e - 2,
                    71,
                    e - 5,
                    62,
                    e - 5,
                ];
                d.l(0, 3, ...H, H[0], H[1]);
                d.f(HOT + 1, ...H);
                d.o(0, 63, e + 7.6, 1.8, 1.8);
                d.o(1, 63.4, e + 8, 0.8, 0.8);
                d.L(1, 1.4, 58, e + 12, 53, e + 18, 46, e + 20);
                d.L(1, 1.4, 62, e + 12.4, 59, e + 20, 53, e + 25);
                d.L(1, 1, 73, e + 7, 79, e + 10, 80, e + 15);
                d.f(1, 68, e + 3, 69.4, e, 70.6, e + 3.4);
            },
        ],
        Penghu: [
            "TWIN HEARTS",
            130,
            66,
            (d) => {
                for (let j = 0; j < 9; j++)
                    for (let i = 0; i < 9; i++) {
                        const x = -60 + i * 14 + (j % 2) * 7,
                            a = 3 + j * 7.4;
                        if (x < 60)
                            d.L(
                                0.55,
                                0.9,
                                x - 3,
                                a,
                                x - 1,
                                a + 1,
                                x + 1,
                                a,
                                x + 3,
                                a + 1,
                            );
                    }
                const heart = (x, y, k, r) => {
                    const p = [];
                    for (let i = 0; i <= 40; i++) {
                        const a = (i / 40) * PI * 2,
                            X = 16 * sin(a) ** 3,
                            Y =
                                13 * cos(a) -
                                5 * cos(2 * a) -
                                2 * cos(3 * a) -
                                cos(4 * a);
                        p.push(
                            x + k * (X * cos(r) - Y * sin(r)),
                            y + k * 0.74 * (X * sin(r) + Y * cos(r)),
                        );
                    }
                    return p;
                };
                for (const [x, y, k, r] of [
                    [20, 40, 1.72, -0.5],
                    [-19, 26, 1.9, 0.45],
                ]) {
                    const p = heart(x, y, k, r);
                    d.l(0, 8, ...p);
                    d.f(HOT + 0.42, ...p);
                    d.l(0, 5.4, ...p);
                    d.l(1, 3.4, ...p);
                    for (let i = 0; i < p.length; i += 4)
                        d.o(0, p[i], p[i + 1], 0.5, 0.5);
                }
            },
        ],
        Sydney: [
            "OPERA HOUSE",
            146,
            66,
            (d) => {
                d.f(0, -73, 0, 73, 0, 68, 14, -68, 14);
                d.f(d.g(-70, 0.75, 70, 0.28), -71, 1, 71, 1, 66, 9, -66, 9);
                d.l(1, 1.2, -67, 10.5, 67, 10.5);
                for (let x = -62; x < 64; x += 5) d.r(0, x, 3, 2, 3.4);
                const shell = (x0, x1, top, h, a, b) => {
                    // from its foot x0 the sail leans over to a point above top
                    const base = 11,
                        q = (d2, c, wd) =>
                            d2.B(
                                c,
                                wd,
                                [x0, base],
                                [
                                    x0 + (top - x0) * 0.1,
                                    base + h * 0.72,
                                    top,
                                    base + h,
                                ],
                                [
                                    x1 + (top - x1) * 0.3,
                                    base + h * 0.92,
                                    x1,
                                    base,
                                ],
                            );
                    q(d, 0, 3.4);
                    q(d, d.g(x0, a, x1, b), 0);
                    for (let i = 1; i < 4; i++) {
                        const e = x0 + ((x1 - x0) * i) / 4;
                        d.B(
                            0,
                            -0.9,
                            [e, base],
                            [
                                e + (top - e) * 0.16,
                                base + h * (0.72 + 0.05 * i),
                                top,
                                base + h,
                            ],
                            null,
                        );
                    }
                    d.B(
                        1,
                        -1.2,
                        [x0, base],
                        [x0 + (top - x0) * 0.1, base + h * 0.72, top, base + h],
                        null,
                    );
                };
                shell(62, 34, 72, 20, 0.5, 0.9);
                shell(-40, -20, -56, 20, 1, 0.5);
                shell(40, 8, 58, 33, 0.55, 0.95);
                shell(-26, 4, -42, 35, 1, 0.5);
                shell(-10, 28, -22, 54, 1, 0.42);
                shell(20, 46, 14, 41, 1, 0.4);
                for (let x = -70; x < 72; x += 7) d.r(1, x, -2.6, 3.6, 0.9);
            },
        ],
        Bali: [
            "TEMPLE GATE",
            104,
            96,
            (d) => {
                mirror(d, 0, (m, s) => {
                    const st = [
                            [40, 14],
                            [33, 28],
                            [27.5, 41],
                            [22.5, 53],
                            [18, 64],
                            [14, 74],
                            [10.5, 83],
                        ],
                        p = [6.5, 0, 44, 0];
                    let y0 = 0;
                    for (const [x, y] of st) {
                        p.push(
                            x,
                            y0 + 2.5,
                            x,
                            y - 3,
                            x + 3.6,
                            y - 3,
                            x + 4.6,
                            y + 3,
                            x + 1.4,
                            y,
                        );
                        y0 = y;
                    }
                    p.push(8.6, 96, 6.5, 96);
                    d.l(0, 3.6, ...m(p));
                    d.f(
                        s < 0 ? d.g(-44, 1, -6, 0.62) : d.g(6, 0.62, 44, 0.36),
                        ...m(p),
                    );
                    y0 = 0;
                    for (const [x, y] of st) {
                        d.l(0, 1.1, ...m([7.6, y - 3.4, x + 3, y - 3.4]));
                        d.l(1, 1.1, ...m([7.4, y - 1.6, x + 4, y - 1.6]));
                        if (x > 14) {
                            const c = (x + 7) / 2 + 1,
                                h = y - y0 - 7;
                            d.r(
                                0,
                                s < 0 ? -c - x * 0.2 : c - x * 0.2,
                                y0 + 2,
                                x * 0.4,
                                h,
                            );
                            d.r(
                                HOT + 1,
                                s < 0 ? -c - x * 0.1 : c - x * 0.1,
                                y0 + 2 + h * 0.25,
                                x * 0.2,
                                h * 0.5,
                            );
                        }
                        y0 = y;
                    }
                    d.l(1, 1.3, ...m([6.5, 0, 6.5, 96]));
                });
                for (let i = 0; i < 4; i++) {
                    d.r(0, -13 + i * 2, i * 2.2 - 1, 26 - i * 4, 2.6);
                    d.r(1, -12 + i * 2, i * 2.2, 24 - i * 4, 1);
                }
            },
        ],
        Kumamoto: [
            "KUMAMOTO CASTLE",
            118,
            100,
            (d) => {
                const o = {
                    wall: 1,
                    board: 0.1,
                    window: 0.55,
                    roof: 0.26,
                    edge: 1,
                    fin: HOT + 1,
                };
                stones(d, 24, 48, 0, 26, 7, 0.55, 0.25);
                keep(
                    d,
                    36,
                    26,
                    [
                        [11.5, 7, 7, 1],
                        [8.5, 6, 6],
                        [6.4, 5, 4.6],
                    ],
                    o,
                );
                stones(d, -38, 18, 0, 25, 14, 0.9, 0.35);
                keep(
                    d,
                    -10,
                    25,
                    [
                        [25, 8, 10, 1],
                        [20, 7, 9, 1],
                        [14.5, 6, 7.5],
                        [10, 6, 6],
                    ],
                    o,
                );
            },
        ],
        "Kuala Lumpur": [
            "PETRONAS TOWERS",
            76,
            104,
            (d) => {
                for (const s of [-1, 1]) {
                    const x = s * 20;
                    let y = 0;
                    for (const [w, top] of [
                        [12, 56],
                        [10.6, 65],
                        [9, 73],
                        [7, 79.5],
                        [4.8, 84.5],
                        [2.6, 89],
                    ]) {
                        d.r(0, x - w - 1, y, w * 2 + 2, top - y + 1);
                        d.r(
                            d.g(x - w, 1, x + w, 0.34),
                            x - w,
                            y,
                            w * 2,
                            top - y,
                        );
                        d.l(1, 1.2, x - w - 0.4, top, x + w + 0.4, top);
                        y = top;
                    }
                    for (let e = 3; e < 84; e += 2.9)
                        d.l(0, 0.95, x - 12, e, x + 12, e);
                    for (const e of [-6, 0, 6])
                        d.l(0, 0.7, x + e, 0, x + e, 64);
                    d.l(1, 1.8, x, 89, x, 97);
                    d.o(HOT + 1, x, 96.4, 1.5, 1.5);
                    d.l(1, 1.1, x, 97, x, 104);
                    const o = s * 34;
                    d.r(0, o - 5.6, 0, 11.2, 47);
                    d.r(d.g(o - 5, 0.85, o + 5, 0.3), o - 4.6, 0, 9.2, 45.5);
                    for (let e = 3; e < 45; e += 2.9)
                        d.l(0, 0.95, o - 5, e, o + 5, e);
                }
                d.r(0, -9, 37.6, 18, 8.2);
                d.r(HOT + 1, -9, 39, 18, 5.4);
                d.l(0, 1, -9, 41.6, 9, 41.6);
                d.l(0, 3.2, -9, 26, 0, 38, 9, 26);
                d.l(HOT + 1, 1.5, -9, 26, 0, 38, 9, 26);
            },
        ],
        Bangkok: [
            "WAT ARUN",
            100,
            104,
            (d) => {
                const prang = (x, y, k, tones) => {
                    const at = (v) =>
                            k *
                            (v < 0.16
                                ? 13 - v * 12
                                : v < 0.2
                                  ? 12.4
                                  : v < 0.36
                                    ? 10.4 - (v - 0.2) * 10
                                    : v < 0.4
                                      ? 9.8
                                      : 7.2 * (1 - ((v - 0.4) / 0.6) ** 2.1) +
                                        0.5),
                        p = [],
                        q = [];
                    for (let i = 0; i <= 50; i++) {
                        const v = i / 50;
                        p.push(x - at(v), y + v * 84 * k);
                        q.unshift(x + at(v), y + v * 84 * k);
                    }
                    const o = [];
                    for (let i = 0; i < q.length; i += 2)
                        o.push(q[i], q[i + 1]);
                    d.l(0, 3, ...p, ...o);
                    d.f(
                        d.g(
                            x - 12 * k,
                            ...tones.slice(0, 1),
                            x + 12 * k,
                            tones[1],
                        ),
                        ...p,
                        ...o,
                    );
                    for (let i = 1; i < 22 * Math.sqrt(k); i++) {
                        const v = i / (22 * Math.sqrt(k));
                        d.l(
                            0,
                            0.9,
                            x - at(v),
                            y + v * 84 * k,
                            x + at(v),
                            y + v * 84 * k,
                        );
                    }
                    for (const e of [-0.45, 0, 0.45])
                        for (let v = 0.42; v < 0.86; v += 0.06)
                            d.l(
                                0,
                                0.8,
                                x + e * at(v),
                                y + v * 84 * k,
                                x + e * at(v + 0.06),
                                y + (v + 0.06) * 84 * k,
                            );
                    d.l(HOT + 1, 1.5, x, y + 83 * k, x, y + 93 * k);
                    d.l(
                        HOT + 1,
                        1.2,
                        x - 2.2 * k,
                        y + 91 * k,
                        x - 1.6 * k,
                        y + 87 * k,
                        x + 1.6 * k,
                        y + 87 * k,
                        x + 2.2 * k,
                        y + 91 * k,
                    );
                };
                prang(-36, 8, 0.5, [0.95, 0.35]);
                prang(36, 8, 0.5, [0.8, 0.25]);
                for (const [w, y, h] of [
                    [48, 0, 5],
                    [43, 5, 5],
                    [24, 10, 6],
                    [19, 16, 6],
                ]) {
                    d.f(
                        0,
                        -w - 1.4,
                        y,
                        w + 1.4,
                        y,
                        w - 1,
                        y + h + 1,
                        -w + 1,
                        y + h + 1,
                    );
                    d.f(
                        d.g(-w, 0.9, w, 0.3),
                        -w,
                        y,
                        w,
                        y,
                        w - 2,
                        y + h - 0.8,
                        -w + 2,
                        y + h - 0.8,
                    );
                    d.l(1, 1.1, -w + 1, y + h - 0.6, w - 1, y + h - 0.6);
                }
                prang(0, 18, 0.94, [1, 0.32]);
                d.f(0, -4.4, 0, 4.4, 0, 2.6, 24, -2.6, 24);
                for (let y = 1; y < 24; y += 2)
                    d.l(1, 1, -3.6 + y * 0.06, y, 3.6 - y * 0.06, y);
            },
        ],
        "Hong Kong": [
            "BANK OF CHINA TOWER",
            92,
            108,
            (d) => {
                const block = (x, w, h, a, b) => {
                    d.r(0, x - 1, 0, w + 2, h + 1);
                    d.r(d.g(x, a, x + w, b), x, 0, w, h);
                    for (let y = 3; y < h - 1; y += 3)
                        d.l(0, 1, x, y, x + w, y);
                };
                block(-46, 10, 26, 0.6, 0.3);
                block(-34, 14, 38, 0.7, 0.3);
                block(34, 11, 34, 0.5, 0.2);
                block(17, 16, 74, 0.75, 0.25);
                for (const x of [18, 21.4, 24.8, 28.2, 31.6])
                    d.f(0.9, x - 0.9, 74, x, 79.5, x + 0.9, 74); // the tall neighbour with a crown
                const p = [
                    -17, 0, -17, 39, -8.5, 50, -8.5, 62, 0, 72, 0, 88, 9, 80,
                    17, 70, 17, 0,
                ];
                d.l(0, 4, ...p);
                d.f(d.g(-17, 0.42, 17, 0.1), ...p);
                d.f(0.55, 0, 72, 0, 88, 17, 70, 17, 56);
                d.l(1, 1.6, ...p, -17, 0);
                d.l(1, 1.3, 0, 0, 0, 88);
                d.l(1, 1.1, -8.5, 50, 0, 39);
                d.l(1, 1.1, -8.5, 62, 17, 70);
                for (let y = 5; y < 70; y += 17) {
                    const h = 17;
                    if (y < 22) {
                        d.l(1, 1.3, -17, y, 0, y + h);
                        d.l(1, 1.3, 0, y, -17, y + h);
                    }
                    if (y < 56) {
                        d.l(1, 1.3, 0, y, 17, y + h);
                        d.l(1, 1.3, 17, y, 0, y + h);
                    }
                }
                d.l(1, 1.3, 0, 72, 17, 56);
                d.l(1, 1.3, 0, 56, -8.5, 62);
                d.l(HOT + 1, 1.5, 3, 85, 3, 108);
                d.l(HOT + 1, 1.5, 7, 82, 7, 104);
            },
        ],
    };
})();
// Paints a landmark k dots per unit and returns its cells: tone (-1 where nothing is drawn) and coral.
export function chisel(id, k) {
    const [, wide, tall, draw] = LANDMARKS[id],
        pad = 4,
        cw = Math.ceil(wide * k) + pad * 2,
        ch = Math.ceil((tall + 5) * k) + pad * 2,
        c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const q = c.getContext("2d", { willReadFrequently: true });
    q.lineJoin = q.lineCap = "round";
    q.setTransform(k, 0, 0, -k, cw / 2, ch - pad - 4 * k);
    const ink = (v) => {
        if (typeof v !== "number") return v;
        const h = v >= HOT,
            a = Math.round((h ? v - HOT : v) * 255);
        return h
            ? `rgb(${a},${Math.round(a * 0.35)},${Math.round(a * 0.24)})`
            : `rgb(${a},${a},${a})`;
    };
    const path = (p) => {
        q.beginPath();
        for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]);
    };
    const bend = (p, shut) => {
        const n = p.length / 2,
            X = (i) => p[((i + n) % n) * 2],
            Y = (i) => p[((i + n) % n) * 2 + 1],
            mid = (i) => [(X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2];
        q.beginPath();
        if (shut) {
            q.moveTo(...mid(-1));
            for (let i = 0; i < n; i++)
                q.quadraticCurveTo(X(i), Y(i), ...mid(i));
            q.closePath();
        } else {
            q.moveTo(X(0), Y(0));
            for (let i = 1; i < n - 1; i++)
                q.quadraticCurveTo(
                    X(i),
                    Y(i),
                    ...(i === n - 2 ? [X(n - 1), Y(n - 1)] : mid(i)),
                );
        }
    };
    const fill = (v) => {
            q.fillStyle = ink(v);
            q.fill();
        },
        stroke = (v, w) => {
            q.strokeStyle = ink(v);
            q.lineWidth = w / k;
            q.stroke();
        };
    draw({
        g: (x0, a, x1, b) => {
            const s = q.createLinearGradient(x0, 0, x1, 0);
            s.addColorStop(0, ink(a));
            s.addColorStop(1, ink(b));
            return s;
        },
        f: (v, ...p) => {
            path(p);
            fill(v);
        },
        l: (v, w, ...p) => {
            path(p);
            stroke(v, w);
        },
        r: (v, x, y, w, h) => {
            q.fillStyle = ink(v);
            q.fillRect(x, y, w, h);
        },
        o: (v, x, y, a, b) => {
            q.beginPath();
            q.ellipse(x, y, a, b, 0, 0, 7);
            fill(v);
        },
        O: (v, w, x, y, a, b) => {
            q.beginPath();
            q.ellipse(x, y, a, b, 0, 0, 7);
            stroke(v, w);
        },
        s: (v, ...p) => {
            bend(p, true);
            fill(v);
        },
        S: (v, w, ...p) => {
            bend(p, true);
            stroke(v, w);
        },
        L: (v, w, ...p) => {
            bend(p, false);
            stroke(v, w);
        },
        B: (v, w, a, b, c2) => {
            q.beginPath();
            q.moveTo(...a);
            q.quadraticCurveTo(...b);
            if (c2) {
                q.quadraticCurveTo(...c2);
                q.closePath();
            }
            if (w) stroke(v, Math.abs(w));
            else fill(v);
        },
    });
    const d = q.getImageData(0, 0, cw, ch).data,
        tone = new Float32Array(cw * ch).fill(-1),
        hot = new Uint8Array(cw * ch);
    for (let i = 0; i < tone.length; i++)
        if (d[i * 4 + 3] > 110) {
            const r = d[i * 4];
            tone[i] = r / 255;
            hot[i] = r - d[i * 4 + 2] > r * 0.35 ? 1 : 0;
        }
    return { cw, ch, base: pad + 4 * k, tone, hot };
}
