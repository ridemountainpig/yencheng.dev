import { FACE, FONT } from "./faces";

const P = 3, // one dot, in px
    STUB = 30; // where the ticket tears, in dots
const { abs, min, hypot, round, floor } = Math;

const hash = (s) => {
    let h = 7;
    for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return h;
};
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
        mid = STUB / 2 + 0.5;

    f.big(day, mid, 3, 2);
    f.big(month, mid, 19, 1);
    f.small(show.year, mid, 28, true);
    // A strip of bars down the edge, different for every date. It is only a picture: no scanner reads it.
    const x0 = f.W - f.side - 1;
    let bits = hash(show.day + show.year),
        y = 4;
    while (y < f.H - 4) {
        bits ^= bits << 13;
        bits ^= bits >>> 17;
        bits ^= bits << 5;
        const thick = min(1 + ((bits >>> 8) % 3), f.H - 4 - y);
        for (let j = 0; j < thick; j++)
            for (let i = 0; i < f.side - 4; i++) f.dot(x0 + i, y + j, 0.9);
        y += thick + 1 + ((bits >>> 16) % 5 > 3 ? 1 : 0);
    }

    b.big("NO", mid, 6, 1);
    b.big(String(number).padStart(2, "0"), mid, 16, 2, true);
}
