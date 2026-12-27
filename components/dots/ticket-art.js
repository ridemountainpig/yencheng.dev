import { FACE, FONT } from "./faces";

const P = 3, // one dot, in px
    STUB = 30; // where the ticket tears, in dots
const { sin, cos, abs, max, min, hypot, round, floor } = Math;

const hash = (s) => {
    let h = 7;
    for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return h;
};
// Pictures for the front, each a tone from 0 to 1 at x, y in -1..1. a and b differ from show to show.
const ART = [
    // rings spreading from a corner
    (x, y, a) => 0.5 + 0.5 * sin(hypot(x - 0.9, y - a) * 11),
    // a slow swell
    (x, y, a, b) => 0.5 + 0.5 * sin(y * 7 + sin(x * 3 + a * 6) * (1.2 + b)),
    // a lit ball
    (x, y, a) =>
        hypot(x, y) > 0.86 ? 0.06 : 0.62 - 0.55 * (x * cos(a * 6) + y * 0.8),
    // a level meter
    (x, y, a, b) => {
        const i = floor((x + 1) * 4);
        return abs((((x + 1) * 4) % 1) - 0.4) < 0.36 &&
            y > -0.75 + abs(sin(i * (2.1 + a) + b * 9)) * 1.35
            ? 0.95
            : 0.04;
    },
    // beams from above
    (x, y, a, b) =>
        max(
            0,
            1 -
                abs(sin(Math.atan2(x - (a - 0.5), y + 1.5) * (7 + b * 3))) *
                    1.7,
        ),
    // two grids laid across each other
    (x, y, a) =>
        0.5 +
        0.25 * sin((x * cos(a) - y * sin(a)) * 13) +
        0.25 * sin((x * sin(a) + y * cos(a)) * 13),
];

function sheet(canvas) {
    const box = canvas.parentElement,
        wide = box.clientWidth,
        high = box.clientHeight;
    if (!wide) return null;
    const dpr = min(3, window.devicePixelRatio || 1),
        q = canvas.getContext("2d");
    canvas.width = round(wide * dpr);
    canvas.height = round(high * dpr);
    const W = floor(wide / P),
        H = floor(high / P);
    q.setTransform(dpr, 0, 0, dpr, (dpr * (wide - W * P)) / 2, 0);
    const dot = (x, y, v, hot) => {
        if (v <= 0.03) return;
        q.fillStyle = hot ? "#f2a08c" : "#f1efe9";
        q.beginPath();
        q.arc((x + 0.5) * P, (y + 0.5) * P, P * (0.12 + 0.32 * v), 0, 7);
        q.fill();
    };
    // 5 x 7 letters, z dots to a pixel
    const big = (s, cx, y, z, hot) => {
        let x = round(cx - ((s.length * 6 - 1) * z) / 2);
        for (const c of s) {
            FACE[c]?.forEach((col, i) => {
                for (let j = 0; j < 7 * z; j++)
                    if ((col >> floor(j / z)) & 1)
                        for (let k = 0; k < z; k++)
                            dot(x + i * z + k, y + j, 1, hot);
            });
            x += 6 * z;
        }
    };
    const small = (s, cx, y, hot) => {
        let x = round(cx - (s.length * 4 - 1) / 2);
        for (const c of s) {
            FONT[c]?.forEach((row, j) => {
                for (let i = 0; i < 3; i++)
                    if (row[i] === "1") dot(x + i, y + j, 0.9, hot);
            });
            x += 4;
        }
    };
    // the edge, with a bite out of it at both ends of the tear
    const R = 3;
    for (let x = 0; x < W; x++)
        for (let y = 0; y < H; y++) {
            const bite = min(hypot(x - STUB, y), hypot(x - STUB, y - H + 1));
            if (bite < R - 0.5) continue;
            const ex = min(x, W - 1 - x),
                ey = min(y, H - 1 - y),
                on =
                    ex < R && ey < R
                        ? abs(hypot(R - ex, R - ey) - R) < 0.5
                        : !ex || !ey;
            if (on || bite < R + 0.5) dot(x, y, 0.62);
        }
    for (let y = R + 2; y < H - R - 1; y += 2) dot(STUB, y, 0.5);
    return { W, H, dot, big, small, side: W < 125 ? 18 : 26 };
}

/** Draws the dots of both sides; the words on top of them are HTML. */
export function drawTicket(front, back, show, number) {
    const f = sheet(front),
        b = sheet(back);
    if (!f || !b) return;
    const [day, month] = show.day.toUpperCase().split(" "),
        mid = STUB / 2 + 0.5,
        look = hash(show.name),
        turn = hash(show.date);

    f.big(day, mid, 3, 2);
    f.big(month, mid, 19, 1);
    f.small(show.year, mid, 28, true);
    // the same act keeps its picture, and every night shifts it a little
    const art = ART[look % ART.length],
        p = (turn % 97) / 97,
        r = (turn % 61) / 61,
        x0 = f.W - f.side - 3;
    for (let i = 0; i < f.side; i++)
        for (let j = 0; j < f.H - 6; j++) {
            const x = (i / (f.side - 1)) * 2 - 1,
                y = (j / (f.H - 7)) * 2 - 1,
                v = art(x, y, p, r) * min(1, (i + 2) / 7);
            f.dot(x0 + i, j + 3, v * 0.95, v > 0.9 && (i + j) % 2 === 0);
        }

    b.big("NO", mid, 6, 1);
    b.big(String(number).padStart(2, "0"), mid, 16, 2, true);
    // a strip of bars, different for every date
    let bits = turn;
    for (let j = 4; j < b.H - 4; j++) {
        bits = (Math.imul(bits, 1103515245) + 12345) >>> 0;
        if ((bits >> 16) % 5 > 1)
            for (let i = 0; i < b.side - 6; i++)
                b.dot(b.W - b.side + 1 + i, j, 0.85);
    }
}
