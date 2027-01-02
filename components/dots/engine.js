// The whole window is one lattice of dots. Each scene paints a tiny greyscale picture, one pixel per
// lattice cell; ordered dithering turns it into dots. On a scene change every lit dot is thrown into a
// cloud and then flies to a cell of the next picture.
import { drawWindow, place } from "./begonia";
import { FACE, FONT } from "./faces";
import { PALETTE, weave } from "./flags";
import { pressGlass } from "./glass";
import { chisel, LANDMARKS } from "./landmarks";
import { SPRITES } from "./sprites";

/**
 * Runs the page inside root and returns a function that stops it.
 * places: [name, longitude, latitude, start of the leg, country], newest first.
 * commands: rows of the Raycast window. onSection: called with the section on show.
 */
export function startDots(
    root,
    {
        places: PLACES,
        commands: CMDS,
        sections: IDS,
        initial,
        crowd,
        onSection,
    },
) {
    const { sin, cos, abs, min, max, hypot, sqrt, floor, round, PI, random } =
        Math;
    const $ = (id) => root.querySelector("#" + id);
    const HOME_PAGE = IDS.indexOf("home"),
        ABOUT = IDS.indexOf("about"),
        WORK = IDS.indexOf("portfolio"),
        TRAVEL = IDS.indexOf("travel"),
        RAYCAST = IDS.indexOf("raycast"),
        WRITING = IDS.indexOf("writing");
    const stop = new AbortController(),
        { signal } = stop;
    const on = (target, type, fn, options) =>
        target.addEventListener(type, fn, { ...options, signal });
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
    const hash = (n) => {
        const s = sin(n * 127.1) * 43758.5453;
        return s - floor(s);
    };

    const HOME = [121.23, 25.08];
    /* ---------- lattice ---------- */
    const cv = $("c"),
        gl = cv.getContext("webgl", { alpha: false, antialias: false }),
        ctx = gl ? null : cv.getContext("2d");
    let at = null,
        sheet = null; // GPU handles, and x, y, size, coral for every lit dot
    function ignite() {
        const mk = (k, src) => {
                const o = gl.createShader(k);
                gl.shaderSource(o, src);
                gl.compileShader(o);
                return o;
            },
            pr = gl.createProgram();
        gl.attachShader(
            pr,
            mk(
                gl.VERTEX_SHADER,
                "attribute vec4 d;uniform vec3 u,k[" +
                    PALETTE.length +
                    "];varying float r;varying vec3 c;void main(){gl_Position=vec4(d.x/u.x*2.-1.,1.-d.y/u.y*2.,0.,1.);r=max(.35,u.z*(.1+.31*d.z));c=k[int(d.w+.5)];gl_PointSize=2.*r+2.;}",
            ),
        );
        gl.attachShader(
            pr,
            mk(
                gl.FRAGMENT_SHADER,
                "precision mediump float;varying float r;varying vec3 c;void main(){float a=clamp(r+.5-length(gl_PointCoord-.5)*(2.*r+2.),0.,1.);gl_FragColor=vec4(c,a);}",
            ),
        );
        gl.linkProgram(pr);
        gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        at = { u: gl.getUniformLocation(pr, "u") };
        gl.uniform3fv(
            gl.getUniformLocation(pr, "k"),
            PALETTE.flat().map((v) => v / 255),
        );
        const d = gl.getAttribLocation(pr, "d");
        gl.enableVertexAttribArray(d);
        gl.vertexAttribPointer(d, 4, gl.FLOAT, false, 0, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(10 / 255, 10 / 255, 10 / 255, 1);
    }
    if (gl) {
        ignite();
        on(cv, "webglcontextlost", (e) => {
            e.preventDefault();
            at = null;
        });
        on(cv, "webglcontextrestored", () => {
            ignite();
            render();
        });
    }
    const low = document.createElement("canvas"),
        g = low.getContext("2d", { willReadFrequently: true });
    let B = [0];
    for (let n = 1; n < 8; n *= 2) {
        const o = B;
        B = [];
        for (let y = 0; y < 2 * n; y++)
            for (let x = 0; x < 2 * n; x++)
                B[y * 2 * n + x] =
                    4 * o[(y % n) * n + (x % n)] +
                    [0, 2, 3, 1][(y >= n) * 2 + (x >= n)];
    }
    let coarse, fine, finest, glazed, NA; // NA = dots in all, enough for the finer lattice
    let vw,
        vh,
        dpr,
        P,
        W,
        H,
        N,
        narrow,
        clear = 0, // first free row under the text
        top0 = 0; // P = pitch in px, top0 = the same, but always leaving some room on phones
    let L, C, T, TC, mask; // picture level, colour (0 white, 1 coral, the rest in PALETTE), dot target, its colour, text mask
    let px, py, vx, vy, b, cell, coral, sx, sy, wait;
    let scene = 0,
        cloud = 0,
        held = false,
        clock = 1,
        tick = 0,
        busy = 0;
    const ptr = { x: -9999, y: -9999, on: false };

    function size() {
        // The box the page really fills. The browser inside an app may give another innerHeight, and the canvas would be stretched.
        vw = root.clientWidth;
        vh = root.clientHeight;
        narrow = vw <= 760;
        dpr = min(gl && narrow ? 3 : 2, devicePixelRatio || 1);
        const base = narrow
            ? vw / 134
            : clamp(min(vw / 226, (vh - 60) / 132), 3.2, 11);
        coarse = grid(base);
        fine = grid(max(2, base * (narrow ? 0.76 : 0.68)));
        finest = gl
            ? grid(max(narrow ? 3.2 / dpr : 2.2, base * (narrow ? 0.4 : 0.42)))
            : fine;
        glazed = grid(base * (narrow ? 0.54 : 0.5));
        NA = max(coarse.N, fine.N, finest.N, glazed.N);
        if (gl) sheet = new Float32Array(NA * 4);
        cv.width = vw * dpr;
        cv.height = vh * dpr;
        cv.style.width = vw + "px";
        cv.style.height = vh + "px";
        px = new Float32Array(NA);
        py = new Float32Array(NA);
        vx = new Float32Array(NA);
        vy = new Float32Array(NA);
        b = new Float32Array(NA);
        sx = new Float32Array(NA);
        sy = new Float32Array(NA);
        wait = new Float32Array(NA);
        coral = new Uint8Array(NA);
        cell = new Int32Array(NA);
        switchLattice();
        paint(0);
        snap();
    }
    const grid = (P) => {
        const W = Math.ceil(vw / P),
            H = floor((vh - 60) / P),
            N = W * H;
        return {
            P,
            W,
            H,
            N,
            L: new Float32Array(N),
            C: new Uint8Array(N),
            T: new Float32Array(N),
            TC: new Uint8Array(N),
            mask: new Uint8Array(N),
            ...stamps(P),
        };
    };
    // Work is full of small things: it runs on the finest lattice. Hello keeps the coarse one, and the glass on Writing has its own.
    function switchLattice() {
        ({ P, W, H, N, L, C, T, TC, mask, dots, DS } =
            scene === WORK
                ? finest
                : scene === WRITING
                  ? glazed
                  : scene === HOME_PAGE
                    ? coarse
                    : fine);
        low.width = W;
        low.height = H;
        measure();
    }
    // Every dot straight onto its own cell; dots beyond the lattice stay dark.
    function snap() {
        for (let i = 0; i < NA; i++) {
            cell[i] = i;
            vx[i] = vy[i] = 0;
            if (i < N) {
                px[i] = hx(i);
                py[i] = hy(i);
                b[i] = T[i];
                coral[i] = TC[i];
            } else b[i] = 0;
        }
    }
    const hx = (c) => ((c % W) + 0.5) * P,
        hy = (c) => (floor(c / W) + 0.5) * P;

    let dots, DS;
    function stamps(P) {
        // one sheet of ready-made dots: 11 sizes across, a row for each colour
        const DS = Math.ceil(P * dpr) + 2,
            dots = document.createElement("canvas"),
            q = dots.getContext("2d");
        dots.width = DS * 11;
        dots.height = DS * PALETTE.length;
        PALETTE.forEach((c, y) => {
            q.fillStyle = `rgb(${c})`;
            for (let i = 0; i <= 10; i++) {
                q.beginPath();
                q.arc(
                    DS * (i + 0.5),
                    DS * (y + 0.5),
                    max(0.35, P * (0.1 + 0.031 * i) * dpr),
                    0,
                    7,
                );
                q.fill();
            }
        });
        return { dots, DS };
    }

    // Keep dots out from under the words, and find where the free space starts on a phone.
    function measure() {
        mask.fill(0);
        let end = 0;
        const s = $(IDS[scene]);
        s.classList.remove("long");
        if (s.scrollHeight > s.clientHeight + 2) s.classList.add("long");
        const els = s.querySelectorAll(
            "h1 span,h2,section>p,#portfolio li,#writing li,#about li,#about h3,.links,.places,.years,#turn,#shows",
        );
        for (const e of els) {
            const range = document.createRange();
            range.selectNodeContents(e);
            for (const r of e.id === "shows"
                ? [e.getBoundingClientRect()]
                : range.getClientRects()) {
                if (!r.width) continue;
                end = max(end, r.bottom);
                const pad = 9,
                    x0 = max(0, floor((r.left - pad) / P)),
                    x1 = min(W, Math.ceil((r.right + pad) / P)),
                    y0 = max(0, floor((r.top - 3) / P)),
                    y1 = min(H, Math.ceil((r.bottom + 3) / P));
                for (let y = y0; y < y1; y++)
                    mask.fill(1, y * W + x0, max(y * W + x0, y * W + x1));
            }
        }
        if (s.id === "raycast") {
            // the command window: words are HTML, its frame is dots
            const r = $("win").getBoundingClientRect(),
                a = $("cmds").getBoundingClientRect(),
                row = (y) => clamp(floor(y / P), 0, H - 1);
            win = {
                x0: clamp(floor(r.left / P) - 1, 0, W),
                x1: min(W - 1, floor(r.right / P) + 1),
                y0: row(r.top),
                y1: row(r.bottom),
                a: row(a.top - 7),
                b: row(a.bottom + 7),
            };
            for (let y = win.y0 + 1; y < win.y1; y++)
                if (y !== win.a && y !== win.b)
                    mask.fill(1, y * W + win.x0 + 1, y * W + win.x1);
            for (const x of [win.x0 + 1, win.x1 - 1])
                for (const y of [win.y0 + 1, win.y1 - 1]) mask[y * W + x] = 0;
            $("win").style.setProperty("--p", P + "px");
            end = r.bottom + 6;
        }
        clear = end / P + 4;
        top0 = min(H * 0.72, clear);
    }

    /* ---------- drawing helpers, all in lattice cells ---------- */
    const w = (v) => {
        v = round(clamp(v) * 255);
        return `rgb(${v},${v},${v})`;
    };
    const hot = (v) => {
        v = clamp(v);
        return `rgb(${round(255 * v)},${round(90 * v)},${round(60 * v)})`;
    };
    const line = (pts, col, wd) => {
        g.strokeStyle = col;
        g.lineWidth = wd;
        g.beginPath();
        pts.forEach((p, i) =>
            i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]),
        );
        g.stroke();
    };
    const disc = (x, y, r, col) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
    };
    function stars(n, speed, t, floorY) {
        for (let i = 0; i < n; i++) {
            const x = floor(
                    (((hash(i) * W * 1.1 - t * speed * (0.5 + hash(i + 9))) %
                        W) +
                        W) %
                        W,
                ),
                y = floor(hash(i + 50) * floorY);
            g.fillStyle = w(0.25 + 0.75 * abs(sin(t * 0.7 + i)));
            g.fillRect(x, y, 1, 1);
        }
    }
    const unpack = (s) => {
        if (!s.u) {
            const bin = atob(s.d);
            s.u = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        }
        return s.u;
    };
    // Copies a baked sprite over the picture, bottom-aligned on y, and hides what is behind it.
    function sprite(s, frame, cx, bottom, k, solid, flip) {
        const u = unpack(s),
            stride = Math.ceil((s.w * s.h) / 2),
            f = (((floor(frame) % s.f) + s.f) % s.f) * stride,
            sw = round(s.w * k),
            sh = round(s.h * k),
            x0 = round(cx - sw / 2),
            y0 = round(bottom - sh);
        for (let j = 0; j < sh; j++) {
            const Y = y0 + j;
            if (Y < 0 || Y >= H) continue;
            const row = floor(j / k) * s.w;
            let a = -1,
                z = -1;
            const line = [];
            for (let i = 0; i < sw; i++) {
                const o = row + (flip ? s.w - 1 - floor(i / k) : floor(i / k)),
                    q = o & 1 ? u[f + (o >> 1)] >> 4 : u[f + (o >> 1)] & 15;
                line.push(q);
                if (q) {
                    if (a < 0) a = i;
                    z = i;
                }
            }
            if (a < 0) continue;
            for (let i = a; i <= z; i++) {
                const X = x0 + i;
                if (X < 0 || X >= W) continue;
                const c = Y * W + X,
                    q = line[i];
                if (!q && !solid && j > sh * 0.6) continue;
                L[c] = (q & 7) / 7;
                C[c] = q >> 3;
            }
        }
    }

    /* ---------- the seven pictures ---------- */
    let win = null,
        glyph = "raycast",
        word = "";
    // Every glyph is a flat 100 x 100 drawing. solid() gives it thickness and turns it in space.
    const RAY = new Path2D(
        "M7 18.079V21L0 14L1.46 12.54L7 18.081V18.079ZM9.921 21H7L14 28L15.46 26.54L9.921 21ZM26.535 15.462L27.996 14L13.996 0L12.538 1.466L18.077 7.004H14.73L10.864 3.146L9.404 4.606L11.809 7.01H10.129V17.876H20.994V16.196L23.399 18.6L24.859 17.14L20.994 13.274V9.927L26.535 15.462ZM7.73 6.276L6.265 7.738L7.833 9.304L9.294 7.844L7.73 6.276ZM20.162 18.708L18.702 20.17L20.268 21.738L21.73 20.276L20.162 18.708ZM4.596 9.41L3.134 10.872L7 14.738V11.815L4.596 9.41ZM16.192 21.006H13.268L17.134 24.872L18.596 23.41L16.192 21.006Z",
    );
    const family = getComputedStyle(root).fontFamily; // for the words that are drawn in dots
    const GLYPHS = {
        raycast(q, A, Z) {
            q.scale(100 / 28, 100 / 28);
            q.fillStyle = Z;
            q.fill(RAY, "evenodd");
        },
        plane(q, A, Z) {
            poly(q, A, 2, 46, 98, 6, 62, 92, 42, 62);
            poly(q, null, 42, 62, 98, 6, 36, 56);
            poly(q, Z, 30, 62, 38, 68, 40, 86, 26, 94);
        },
        picture(q, A, Z) {
            box(q, A, 4, 12, 92, 76, 10);
            box(q, null, 13, 21, 74, 58, 3);
            poly(q, A, 13, 79, 38, 42, 56, 66, 66, 54, 87, 79);
            dot(q, Z, 68, 37, 9);
        },
        palette(q, A, Z) {
            q.fillStyle = A;
            q.beginPath();
            q.ellipse(50, 50, 48, 42, -0.2, 0, 7);
            q.fill();
            for (const [x, y, r, c] of [
                [28, 38, 8],
                [48, 26, 8],
                [70, 34, 9, Z],
                [26, 60, 8],
            ]) {
                dot(q, null, x, y, r);
                if (c) dot(q, c, x, y, r);
            }
            dot(q, null, 64, 68, 13);
            dot(q, null, 78, 80, 12);
        },
        cycle(q, A, Z) {
            q.strokeStyle = A;
            q.lineWidth = 13;
            for (const a of [0, PI]) {
                q.beginPath();
                q.arc(50, 50, 38, a + 0.35, a + 2.55);
                q.stroke();
                q.save();
                q.translate(50, 50);
                q.rotate(a + 2.5);
                poly(q, A, 22, 0, 56, 0, 39, 26);
                q.restore();
            }
            dot(q, Z, 50, 50, 15);
        },
        calendar(q, A, Z) {
            box(q, A, 6, 14, 88, 80, 10);
            box(q, null, 14, 38, 72, 48, 3);
            box(q, A, 24, 2, 9, 22, 4);
            box(q, A, 67, 2, 9, 22, 4);
            for (let i = 0; i < 8; i++)
                box(
                    q,
                    i === 6 ? Z : A,
                    20 + (i % 4) * 16.5,
                    45 + floor(i / 4) * 20,
                    11,
                    13,
                    2,
                );
        },
        server(q, A, Z) {
            for (const y of [40, 71]) {
                box(q, A, 6, y, 88, 25, 7);
                dot(q, null, 20, y + 12.5, 5);
                dot(q, null, 34, y + 12.5, 5);
                box(q, null, 56, y + 9, 28, 7, 2);
            }
            poly(q, Z, 50, 0, 70, 19, 57, 19, 57, 33, 43, 33, 43, 19, 30, 19);
        },
        shapes(q, A, Z) {
            dot(q, A, 25, 25, 21);
            box(q, A, 55, 5, 40, 40, 8);
            poly(q, A, 25, 53, 47, 95, 3, 95);
            const p = [];
            for (let i = 0; i < 8; i++) {
                const r = i % 2 ? 9 : 25,
                    a = (i * PI) / 4;
                p.push(75 + r * sin(a), 74 - r * cos(a));
            }
            poly(q, Z, ...p);
        },
        lens(q, A, Z) {
            q.strokeStyle = A;
            q.lineWidth = 11;
            q.beginPath();
            q.arc(42, 42, 35, 0, 7);
            q.stroke();
            q.lineWidth = 15;
            q.lineCap = "round";
            q.beginPath();
            q.moveTo(70, 70);
            q.lineTo(91, 91);
            q.stroke();
            dot(q, Z, 42, 42, 14);
        },
        download(q, A, Z) {
            box(q, A, 4, 4, 92, 92, 24);
            box(q, null, 14, 14, 72, 72, 15);
            poly(q, Z, 43, 22, 57, 22, 57, 46, 71, 46, 50, 68, 29, 46, 43, 46);
            box(q, A, 28, 73, 44, 7, 3);
        },
        keyboard(q, A, Z) {
            box(q, A, 0, 20, 100, 62, 9);
            for (let r = 0; r < 3; r++)
                for (let i = 0; i < 6; i++) {
                    const x = 8 + i * 14.4,
                        y = 28 + r * 12.5;
                    box(q, null, x, y, 11, 9, 1);
                    if (r === 1 && i === 3) box(q, Z, x, y, 11, 9, 1);
                }
            box(q, null, 25, 66, 50, 9, 2);
        },
        note(q, A, Z) {
            poly(q, A, 14, 2, 86, 2, 86, 70, 60, 98, 14, 98);
            poly(q, null, 58, 100, 58, 68, 90, 68);
            poly(q, Z, 62, 92, 62, 72, 82, 72);
            for (const [y, l] of [
                [20, 50],
                [36, 50],
                [52, 34],
            ])
                box(q, null, 25, y, l, 7, 2);
        },
        chat(q, A, Z) {
            box(q, A, 2, 8, 96, 68, 20);
            poly(q, A, 20, 70, 48, 70, 20, 97);
            const p = [];
            for (let i = 0; i < 8; i++) {
                const r = i % 2 ? 8 : 25,
                    a = (i * PI) / 4;
                p.push(50 + r * sin(a), 42 - r * cos(a));
            }
            dot(q, null, 50, 42, 28);
            poly(q, Z, ...p);
        },
        trophy(q, A, Z) {
            q.strokeStyle = A;
            q.lineWidth = 8;
            for (const x of [22, 78]) {
                q.beginPath();
                q.arc(x, 25, 15, 0, 7);
                q.stroke();
            }
            poly(q, A, 22, 4, 78, 4, 74, 42, 58, 60, 42, 60, 26, 42);
            box(q, A, 44, 56, 12, 24, 0);
            box(q, A, 26, 80, 48, 15, 4);
            dot(q, null, 50, 28, 15);
            dot(q, Z, 50, 28, 10);
        },
        tea(q, A, Z) {
            box(q, Z, 54, 0, 10, 34, 2);
            poly(q, A, 14, 26, 86, 26, 75, 98, 25, 98);
            box(q, null, 8, 34, 84, 5, 0);
            for (const [x, y] of [
                [37, 88],
                [50, 88],
                [63, 88],
                [43, 76],
                [57, 76],
                [34, 70],
                [66, 70],
            ])
                dot(q, null, x, y, 5);
        },
        hundred(q, A) {
            spell(q, "100", A);
        },
        puzzle(q, A, Z) {
            box(q, A, 8, 26, 66, 66, 8);
            dot(q, A, 41, 20, 13);
            dot(q, Z, 78, 59, 13);
            dot(q, null, 41, 92, 11);
            dot(q, null, 8, 59, 11);
        },
        flag(q, A, Z) {
            box(q, A, 12, 2, 9, 96, 4);
            q.fillStyle = Z;
            q.beginPath();
            q.moveTo(25, 8);
            q.bezierCurveTo(48, -4, 62, 24, 94, 9);
            q.lineTo(94, 53);
            q.bezierCurveTo(62, 68, 48, 40, 25, 52);
            q.fill();
        },
    };
    const pen = (q, c) => {
        q.globalCompositeOperation = c ? "source-over" : "destination-out";
        q.fillStyle = c || "#000";
    }; // no colour cuts a hole
    const poly = (q, c, ...p) => {
        pen(q, c);
        q.beginPath();
        for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]);
        q.fill();
        pen(q, "#fff");
    };
    const box = (q, c, x, y, a, e, r) => {
        pen(q, c);
        q.beginPath();
        q.roundRect(x, y, a, e, r);
        q.fill();
        pen(q, "#fff");
    };
    const dot = (q, c, x, y, r) => {
        pen(q, c);
        q.beginPath();
        q.arc(x, y, r, 0, 7);
        q.fill();
        pen(q, "#fff");
    };
    function spell(q, s, c) {
        // breaks the words so they fill the square
        const f = (z) => `700 ${z}px ${family}`;
        q.font = f(20);
        q.textAlign = "center";
        q.textBaseline = "middle";
        let best = null;
        const all = s.split(/\s+/).filter(Boolean);
        for (let n = 1; n <= min(4, all.length); n++) {
            const rows = [],
                goal = s.length / n;
            let r = "";
            for (const e of all) {
                if (
                    r &&
                    rows.length < n - 1 &&
                    r.length + e.length / 2 > goal
                ) {
                    rows.push(r);
                    r = e;
                } else r += (r ? " " : "") + e;
            }
            rows.push(r);
            const z = min(
                (20 * 98) / max(...rows.map((x) => q.measureText(x).width)),
                98 / rows.length,
            );
            if (!best || z > best.z) best = { z, rows };
        }
        if (!best) return;
        q.font = f(best.z);
        q.fillStyle = c;
        best.rows.forEach((r, i) =>
            q.fillText(r, 50, 50 + (i - (best.rows.length - 1) / 2) * best.z),
        );
    }
    const SHAPE = 200,
        plates = new Map();
    function plate(id) {
        // 0 empty, 1 white, 2 coral
        if (plates.has(id)) return plates.get(id);
        const k = document.createElement("canvas");
        k.width = k.height = SHAPE;
        const q = k.getContext("2d", { willReadFrequently: true });
        q.scale(SHAPE / 100, SHAPE / 100);
        if (GLYPHS[id]) GLYPHS[id](q, "#fff", "#f00");
        else spell(q, id.slice(1), "#fff");
        const d = q.getImageData(0, 0, SHAPE, SHAPE).data,
            out = new Uint8Array(SHAPE * SHAPE);
        for (let i = 0; i < out.length; i++)
            out[i] = d[i * 4 + 3] < 128 ? 0 : d[i * 4 + 1] < 128 ? 2 : 1;
        if (plates.size > 40) plates.clear();
        plates.set(id, out);
        return out;
    }
    function solid(id, cx, cy, R, yaw, pitch) {
        const m = plate(id),
            cy1 = cos(yaw),
            sy1 = sin(yaw),
            cp = cos(pitch),
            sp = sin(pitch),
            h = 0.15,
            ext = R * 1.16,
            n = 14,
            sz = cp * cy1;
        for (let y = max(0, floor(cy - ext)); y < min(H, cy + ext); y++)
            for (let x = max(0, floor(cx - ext)); x < min(W, cx + ext); x++) {
                const u = (x + 0.5 - cx) / R,
                    v = (y + 0.5 - cy) / R; // the ray runs along z; walk it from the front face to the back
                const y1 = v * cp,
                    z1 = -v * sp,
                    z0 = (h - (z1 * cy1 - u * sy1)) / sz;
                for (let i = 0; i <= n; i++) {
                    const s = z0 - ((i / n) * 2 * h) / sz,
                        zz = z1 + s * cp,
                        X = u * cy1 + zz * sy1,
                        Y = y1 + s * sp,
                        a = floor((X * 0.5 + 0.5) * SHAPE),
                        e = floor((Y * 0.5 + 0.5) * SHAPE);
                    if (a < 0 || e < 0 || a >= SHAPE || e >= SHAPE) continue;
                    const q = m[e * SHAPE + a];
                    if (!q) continue;
                    const o = y * W + x;
                    C[o] = q === 2 ? 1 : 0;
                    L[o] =
                        i === 0
                            ? clamp(0.8 - 0.16 * X - 0.2 * Y + 0.25 * sy1)
                            : 0.34 - (0.2 * i) / n;
                    break;
                }
            }
    }
    const globe = {
        lon: 118,
        lat: 18,
        tl: 118,
        tt: 18,
        pick: -1,
        rest: 0,
        up: -1,
        stood: 0,
        dim: 1,
        fly: null,
        pins: [],
    }; // up = the place whose landmark stands, stood = since when
    const land = Uint8Array.from(atob(SPRITES.land), (c) => c.charCodeAt(0));
    const isLand = (lon, lat) => {
        const i = ((round((lon + 179) / 2) % 180) + 180) % 180,
            j = clamp(round((89 - lat) / 2), 0, 89),
            o = j * 180 + i;
        return (land[o >> 3] >> (o & 7)) & 1;
    };
    const vec = (lon, lat) => {
        const a = (lon * PI) / 180,
            c = (lat * PI) / 180;
        return [cos(c) * sin(a), sin(c), cos(c) * cos(a)];
    };
    const carved = new Map(); // landmarks already cut for this lattice
    const arcs = PLACES.map((p) => {
        const a = vec(...(p[3] || HOME)),
            z = vec(p[1], p[2]),
            d = Math.acos(
                clamp(a[0] * z[0] + a[1] * z[1] + a[2] * z[2], -1, 1),
            ),
            n = max(8, round(d * 90)),
            out = [];
        for (let i = 0; i <= n; i++) {
            const t = i / n,
                h = 1 + 0.16 * d * sin(PI * t),
                u = sin((1 - t) * d) / sin(d),
                v = sin(t * d) / sin(d);
            out.push([0, 1, 2].map((k) => (a[k] * u + z[k] * v) * h));
        }
        return out;
    });

    const gigPhoto = new Image();
    gigPhoto.onload = () => {
        if (still.matches && !cloud) settle();
    };
    gigPhoto.src = crowd;
    // Yen's own avatar, the one on the blog, on its original 1024 px square: tousled hair, round glasses, eyes that follow the pointer.
    function face(ex, ey, t) {
        g.lineCap = g.lineJoin = "round";
        const oval = (x, y, rx, ry, col) => {
            g.fillStyle = col;
            g.beginPath();
            g.ellipse(x, y, rx, ry, 0, 0, 7);
            g.fill();
        };
        oval(250, 510, 44, 68, w(0.75));
        oval(748, 515, 62, 70, w(0.6));
        line(
            [
                [722, 514],
                [738, 494],
                [762, 490],
            ],
            "#000",
            10,
        );
        let gr = g.createLinearGradient(275, 0, 700, 0);
        gr.addColorStop(0, w(0.95));
        gr.addColorStop(0.6, w(0.88));
        gr.addColorStop(1, w(0.6));
        g.fillStyle = gr;
        g.strokeStyle = "#000";
        g.lineWidth = 14;
        g.beginPath();
        g.roundRect(274, 250, 424, 430, 130);
        g.fill();
        g.stroke();
        // the short hair over the right ear
        g.fillStyle = w(0.25);
        g.beginPath();
        g.moveTo(676, 360);
        g.lineTo(790, 400);
        g.lineTo(752, 446);
        g.lineTo(698, 484);
        g.closePath();
        g.fill();
        g.fillStyle = "#000";
        const hair = new Path2D();
        hair.moveTo(237, 402);
        hair.bezierCurveTo(190, 350, 172, 290, 196, 232);
        hair.lineTo(170, 222);
        hair.quadraticCurveTo(212, 206, 232, 176);
        hair.lineTo(216, 172);
        hair.quadraticCurveTo(240, 124, 286, 104);
        hair.lineTo(248, 102);
        hair.quadraticCurveTo(300, 66, 366, 82);
        hair.bezierCurveTo(390, 30, 450, 2, 512, 12);
        hair.lineTo(480, 30);
        hair.bezierCurveTo(590, 8, 700, 40, 768, 94);
        hair.lineTo(738, 98);
        hair.quadraticCurveTo(790, 116, 828, 152);
        hair.lineTo(798, 158);
        hair.bezierCurveTo(858, 220, 866, 340, 806, 414);
        hair.quadraticCurveTo(740, 376, 672, 378);
        hair.quadraticCurveTo(560, 356, 486, 388);
        hair.quadraticCurveTo(470, 378, 452, 392);
        hair.quadraticCurveTo(372, 366, 340, 284);
        hair.quadraticCurveTo(306, 330, 322, 404);
        hair.lineTo(298, 384);
        hair.lineTo(272, 420);
        hair.closePath();
        g.fill(hair);
        g.save();
        g.clip(hair);
        gr = g.createRadialGradient(330, 130, 10, 440, 220, 470);
        gr.addColorStop(0, w(0.55));
        gr.addColorStop(0.5, w(0.26));
        gr.addColorStop(1, w(0.12));
        g.fillStyle = gr;
        g.fillRect(160, 0, 700, 430);
        // the light catches a few strands by the crown
        for (const [x, y, u, v] of [
            [352, 112, 262, 176],
            [330, 130, 244, 250],
            [362, 140, 312, 236],
            [392, 120, 388, 232],
            [420, 112, 452, 190],
            [470, 46, 400, 76],
            [660, 62, 560, 40],
        ])
            line(
                [
                    [x, y],
                    [u, v],
                ],
                w(0.85),
                9,
            );
        g.restore();
        g.strokeStyle = w(0.5);
        g.lineWidth = 9;
        g.stroke(hair);
        const blink = t % 4.2 < 0.14;
        for (const [x, eye] of [
            [347, 360],
            [573, 568],
        ]) {
            disc(x, 449, 84, w(1));
            if (blink)
                line(
                    [
                        [eye - 30, 449],
                        [eye + 30, 449],
                    ],
                    "#000",
                    14,
                );
            else oval(eye + ex * 30, 445 + ey * 20, 25, 44, "#000");
            g.strokeStyle = "#000";
            g.lineWidth = 18;
            g.beginPath();
            g.arc(x, 449, 84, 0, 7);
            g.stroke();
        }
        line(
            [
                [430, 432],
                [460, 420],
                [489, 432],
            ],
            "#000",
            16,
        );
        line(
            [
                [660, 434],
                [716, 446],
            ],
            "#000",
            14,
        );
    }
    const ready = (im) => im.complete && im.naturalWidth > 0;
    // A 14-inch MacBook Pro in shares of its own width: Apple gives 312.6 x 221.2 mm and a 302.4 x 196.4 mm display. The corners, keyboard and trackpad are measured from a photo of Yen's.
    const DEEP = 221.2 / 312.6,
        BEND = 10 / 312.6,
        WELL = { x: 0.4496, a: 0.071, b: 0.594, r: 0.0144 },
        PAD = { x: 0.21, a: 0.61, b: 0.98, r: 0.011 },
        VIEW = { x: 0.4837, a: 0.9774, b: 0.0895, r: 0.016 };
    // The lid, traced from a photo flattened to 1424 x 992. u is one dot in these units.
    function lid(t, u) {
        const rel = (p) => {
            g.beginPath();
            g.moveTo(...p[0]);
            for (let i = 1; i < p.length - 1; i++) {
                const e =
                    i === p.length - 2
                        ? p[i + 1]
                        : [
                              (p[i][0] + p[i + 1][0]) / 2,
                              (p[i][1] + p[i + 1][1]) / 2,
                          ];
                g.quadraticCurveTo(...p[i], ...e);
            }
        };
        const loop = (p) => {
            const n = p.length,
                m = (i) => [
                    (p[i % n][0] + p[(i + 1) % n][0]) / 2,
                    (p[i % n][1] + p[(i + 1) % n][1]) / 2,
                ];
            g.beginPath();
            g.moveTo(...m(n - 1));
            for (let i = 0; i < n; i++) g.quadraticCurveTo(...p[i], ...m(i));
            g.closePath();
        };
        const poly = (p) => {
            g.beginPath();
            p.forEach((q) => g.lineTo(...q));
            g.closePath();
        };
        const stroke = (col, wd) => {
                g.strokeStyle = col;
                g.lineWidth = wd;
                g.stroke();
            },
            fill = (col) => {
                g.fillStyle = col;
                g.fill();
            };
        const pen = (p, col, wd) => {
                rel(p);
                stroke(col, wd);
            },
            oval = (x, y, a, b, col, r = 0) => {
                g.beginPath();
                g.ellipse(x, y, a, b, r, 0, 7);
                fill(col);
            };
        const W1 = w(1),
            K = "#000",
            GREY = w(0.48),
            CREAM = w(0.6); // these two greys become small, evenly lit dots
        const near = (x, y, k, f) => {
            g.save();
            g.translate(x, y);
            g.scale(k, k);
            g.translate(-x, -y);
            u /= k;
            f();
            u *= k;
            g.restore();
        }; // the small stickers are drawn a little larger than life
        g.beginPath();
        const bend = BEND * 1424;
        g.roundRect(0, 0, 1424, 992, bend);
        stroke(K, 3 * u);
        const gr = g.createLinearGradient(0, 0, 1300, 992);
        gr.addColorStop(0, w(0.3));
        gr.addColorStop(0.5, w(0.2));
        gr.addColorStop(1, w(0.12));
        fill(gr);
        g.beginPath();
        g.roundRect(u / 2, u / 2, 1424 - u, 992 - u, bend - u / 2);
        stroke(W1, u);

        // bottom left: a rabbit in a black baseball cap
        near(10, 960, 1.22, () => {
            const skin = [
                [
                    [84, 790],
                    [52, 822],
                    [30, 862],
                    [42, 876],
                    [64, 858],
                    [78, 826],
                ],
                [
                    [150, 782],
                    [186, 792],
                    [214, 804],
                    [204, 818],
                    [178, 810],
                ],
                [
                    [88, 786],
                    [62, 812],
                    [60, 856],
                    [84, 888],
                    [130, 896],
                    [176, 874],
                    [192, 838],
                    [180, 800],
                    [150, 782],
                    [116, 780],
                ],
                [
                    [96, 886],
                    [90, 908],
                    [112, 930],
                    [152, 930],
                    [186, 908],
                    [186, 876],
                    [150, 886],
                ],
                [
                    [78, 792],
                    [78, 768],
                    [94, 756],
                    [116, 756],
                    [130, 772],
                    [150, 780],
                    [122, 788],
                    [98, 798],
                ],
            ];
            for (const [c, wd] of [
                [K, 7.4 * u],
                [W1, 5.2 * u],
                [K, 2.2 * u],
            ])
                for (const p of skin) {
                    loop(p);
                    stroke(c, wd);
                }
            loop([
                [84, 790],
                [52, 822],
                [30, 862],
                [42, 876],
                [64, 858],
                [78, 826],
            ]);
            fill(CREAM);
            stroke(K, 1.1 * u);
            loop([
                [150, 782],
                [186, 792],
                [214, 804],
                [204, 818],
                [178, 810],
            ]);
            fill(CREAM);
            stroke(K, 1.1 * u);
            loop([
                [88, 786],
                [62, 812],
                [60, 856],
                [84, 888],
                [130, 896],
                [176, 874],
                [192, 838],
                [180, 800],
                [150, 782],
                [116, 780],
            ]);
            fill(CREAM);
            stroke(K, 1.2 * u);
            loop([
                [96, 886],
                [90, 908],
                [112, 930],
                [152, 930],
                [186, 908],
                [186, 876],
                [150, 886],
            ]);
            fill(K);
            line(
                [
                    [128, 914],
                    [166, 902],
                ],
                GREY,
                1.4 * u,
            );
            oval(190, 866, 1.5 * u, 1.5 * u, W1);
            loop([
                [78, 792],
                [78, 768],
                [94, 756],
                [116, 756],
                [130, 772],
                [150, 780],
                [122, 788],
                [98, 798],
            ]);
            fill(K);
            g.fillStyle = W1;
            g.fillRect(96, 764, 2.4 * u, 1.3 * u);
            for (const [x, y] of [
                [118, 838],
                [156, 824],
            ]) {
                oval(x, y, 1.5 * u, 1.9 * u, K);
            }
            oval(98, 859, 2.3 * u, 1.6 * u, hot(1), -0.2);
            oval(177, 836, 1.7 * u, 1.5 * u, hot(1), -0.2);
            pen(
                [
                    [132, 846],
                    [138, 852],
                    [143, 846],
                    [149, 850],
                    [152, 842],
                ],
                K,
                u,
            );
            loop([
                [126, 874],
                [150, 856],
                [162, 858],
                [156, 876],
                [138, 886],
            ]);
            fill(W1);
            stroke(K, u);
        });

        // the apple, with a thin lit edge
        const edge = (wd) => {
            g.save();
            stroke(w(0.8), wd);
            g.restore();
            fill(K);
        };
        g.beginPath();
        g.moveTo(712, 446);
        g.bezierCurveTo(740, 426, 776, 424, 794, 452);
        g.bezierCurveTo(758, 478, 758, 520, 800, 542);
        g.bezierCurveTo(786, 580, 764, 600, 738, 584);
        g.bezierCurveTo(716, 574, 704, 576, 686, 584);
        g.bezierCurveTo(650, 596, 616, 530, 622, 478);
        g.bezierCurveTo(630, 424, 678, 424, 712, 446);
        edge(2.2 * u);
        g.beginPath();
        g.moveTo(714, 421);
        g.quadraticCurveTo(712, 384, 756, 374);
        g.quadraticCurveTo(756, 410, 714, 421);
        edge(2.2 * u);

        // the grey cat: a lit match in one hand, the box in the other
        const cat = (f, wd, c = K) => {
            for (const p of [
                [
                    [440, 478],
                    [410, 480],
                    [396, 462],
                    [382, 470],
                    [386, 494],
                    [420, 502],
                    [452, 488],
                ],
                [
                    [456, 350],
                    [412, 384],
                    [402, 414],
                    [426, 436],
                    [422, 462],
                    [448, 486],
                    [490, 508],
                    [508, 500],
                    [500, 484],
                    [530, 472],
                    [576, 466],
                    [578, 480],
                    [592, 486],
                    [606, 450],
                    [600, 420],
                    [608, 388],
                    [640, 396],
                    [680, 402],
                    [700, 386],
                    [690, 366],
                    [656, 374],
                    [616, 356],
                ],
                [
                    [508, 197],
                    [488, 178],
                    [462, 174],
                    [452, 200],
                    [448, 244],
                    [434, 290],
                    [448, 340],
                    [492, 376],
                    [560, 380],
                    [630, 356],
                    [676, 326],
                    [682, 276],
                    [662, 232],
                    [642, 210],
                    [642, 176],
                    [626, 164],
                    [606, 174],
                    [592, 190],
                    [550, 188],
                ],
            ]) {
                loop(p);
                if (f) fill(f);
                else stroke(c, wd);
            }
        };
        cat(null, 8.4 * u);
        cat(null, 6.2 * u, W1);
        cat(null, 4.2 * u);
        cat(GREY);
        {
            const p = [
                [508, 197],
                [488, 178],
                [462, 174],
                [452, 200],
                [448, 244],
                [434, 290],
                [448, 340],
                [492, 376],
                [560, 380],
                [630, 356],
                [676, 326],
                [682, 276],
                [662, 232],
                [642, 210],
                [642, 176],
                [626, 164],
                [606, 174],
                [592, 190],
                [550, 188],
            ];
            loop(p);
            stroke(K, 1.5 * u);
            fill(GREY);
        }
        pen(
            [
                [482, 379],
                [540, 396],
                [596, 372],
            ],
            hot(1),
            1.7 * u,
        );
        pen(
            [
                [454, 391],
                [434, 408],
                [454, 416],
                [470, 416],
            ],
            K,
            1.2 * u,
        );
        pen(
            [
                [428, 434],
                [444, 452],
                [470, 450],
            ],
            K,
            1.2 * u,
        );
        poly([
            [468, 414],
            [486, 410],
            [508, 430],
            [510, 446],
            [480, 456],
            [472, 440],
        ]);
        stroke(K, 2.4 * u);
        fill(W1);
        poly([
            [468, 414],
            [486, 410],
            [508, 430],
            [478, 440],
        ]);
        fill(hot(1));
        line(
            [
                [682, 384],
                [708, 356],
            ],
            K,
            2.6 * u,
        );
        line(
            [
                [684, 382],
                [708, 356],
            ],
            W1,
            u,
        );
        const f = 3 * sin(t * 7),
            s = 1 + 0.07 * sin(t * 11); // the flame flickers
        loop([
            [710 + f, 340 - 26 * s],
            [724 + f * 0.5, 326],
            [734, 348],
            [722, 366],
            [702, 364],
            [694, 344],
            [700, 328],
        ]);
        stroke(K, 2 * u);
        fill(hot(1));
        oval(713, 350, 1.1 * u, 1.6 * u, W1);
        const shut = t % 5.3 < 0.16;
        for (const [x, y] of [
            [551, 314],
            [624, 296],
        ]) {
            if (shut) {
                line(
                    [
                        [x - 18, y],
                        [x + 18, y - 3],
                    ],
                    K,
                    1.4 * u,
                );
                continue;
            }
            oval(x, y, 25 + 0.6 * u, 18 + 0.6 * u, K, -0.12);
            oval(x, y, 24, 17, W1, -0.12);
            disc(x + 10, y - 8, 1.45 * u, K);
        }
        oval(592, 322, 1.3 * u, 0.9 * u, K);
        pen(
            [
                [556, 356],
                [584, 338],
                [622, 338],
            ],
            K,
            1.7 * u,
        );

        // top right: the Raycast globe, stuck on at a slant
        const ball = (grow) => {
            for (const [x, y, a, b] of [
                [1201, 198, 163, 163],
                [1340, 172, 66, 64],
                [1066, 224, 54, 52],
            ]) {
                g.beginPath();
                g.ellipse(x, y, a + grow, b + grow, 0, 0, 7);
                g.fill();
            }
        };
        g.fillStyle = K;
        ball(2.2 * u);
        g.fillStyle = W1;
        ball(u);
        g.fillStyle = K;
        ball(0);
        g.beginPath();
        g.arc(1199, 194, 148, 0, 7);
        stroke(w(0.9), u * 0.8);
        g.beginPath();
        g.arc(1197, 194, 121, 0, 7);
        stroke(w(0.95), u);
        for (const p of [
            [
                [1131, 126],
                [1156, 98],
                [1196, 74],
            ],
            [
                [1212, 182],
                [1250, 130],
                [1262, 92],
            ],
            [
                [1254, 212],
                [1304, 150],
                [1282, 104],
            ],
            [
                [1080, 180],
                [1072, 220],
                [1094, 254],
            ],
            [
                [1135, 214],
                [1118, 262],
                [1140, 302],
            ],
            [
                [1116, 280],
                [1190, 312],
                [1262, 296],
            ],
        ])
            pen(p, w(0.95), u * 0.85);
        const ring = (p) => {
            loop(p);
            stroke(K, 2.2 * u);
            fill(W1);
        };
        ring([
            [1296, 114],
            [1346, 114],
            [1398, 150],
            [1390, 206],
            [1350, 236],
            [1300, 256],
            [1262, 226],
            [1312, 208],
            [1346, 170],
            [1332, 132],
        ]);
        ring([
            [1084, 176],
            [1034, 192],
            [1022, 228],
            [1046, 264],
            [1120, 284],
            [1232, 280],
            [1200, 250],
            [1110, 252],
            [1054, 236],
            [1044, 206],
        ]);
        const spark = (p) => {
            const c = p.reduce(
                (a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4],
                [0, 0],
            );
            disc(...c, 3.4 * u, K);
            for (const q of p) line([c, q], K, 3.2 * u);
            for (const q of p) line([c, q], W1, 1.25 * u);
            disc(...c, 2 * u, W1);
        };
        spark([
            [1168, 46],
            [1240, 38],
            [1252, 110],
            [1182, 120],
        ]);
        spark([
            [1188, 320],
            [1220, 318],
            [1226, 350],
            [1194, 352],
        ]);
        poly([
            [1082, 94],
            [1340, 270],
            [1292, 324],
            [1050, 156],
        ]);
        fill(K);
        line(
            [
                [1082, 94],
                [1338, 269],
            ],
            W1,
            u,
        );
        line(
            [
                [1050, 156],
                [1290, 322],
            ],
            W1,
            u,
        );
        g.save();
        g.translate(1194, 210);
        g.rotate(0.605); // lettering in strokes, upright on the slanted band
        const L7 = {
            R: [
                [-1, 1, -1, -1, 0.5, -1, 1, -0.5, 0.5, 0, -1, 0],
                [0, 0, 1, 1],
            ],
            A: [
                [-1, 1, 0, -1, 1, 1],
                [-0.6, 0.4, 0.6, 0.4],
            ],
            Y: [
                [-1, -1, 0, 0, 1, -1],
                [0, 0, 0, 1],
            ],
            C: [
                [
                    1, -0.7, 0.4, -1, -0.5, -1, -1, -0.4, -1, 0.4, -0.5, 1, 0.4,
                    1, 1, 0.7,
                ],
            ],
            S: [
                [
                    0.9, -0.8, 0.3, -1, -0.6, -1, -0.9, -0.5, -0.5, -0.05, 0.5,
                    0.05, 0.9, 0.5, 0.6, 1, -0.3, 1, -0.9, 0.8,
                ],
            ],
            T: [
                [-1, -1, 1, -1],
                [0, -1, 0, 1],
            ],
        };
        g.lineCap = "butt";
        g.lineJoin = "miter";
        [..."RAYCAST"].forEach((c, i) => {
            for (const p of L7[c]) {
                g.beginPath();
                for (let j = 0; j < p.length; j += 2)
                    g.lineTo((i - 3) * 37 + p[j] * 12.5, p[j + 1] * 20);
                stroke(W1, 1.2 * u);
            }
        });
        g.lineCap = g.lineJoin = "round";
        g.restore();

        // bottom right: an old computer with the Raycast mark on its screen
        near(1404, 970, 1.18, () => {
            poly([
                [1204, 752],
                [1326, 744],
                [1388, 766],
                [1400, 800],
                [1398, 938],
                [1330, 968],
                [1212, 956],
                [1194, 926],
            ]);
            g.fillStyle = K;
            stroke(W1, 3 * u);
            stroke(K, u);
            g.fill();
            poly([
                [1214, 766],
                [1326, 760],
                [1380, 780],
                [1386, 800],
                [1384, 928],
                [1328, 953],
                [1220, 941],
                [1218, 919],
                [1208, 917],
            ]);
            stroke(W1, 1.15 * u);
            line(
                [
                    [1326, 760],
                    [1320, 922],
                ],
                W1,
                u,
            );
            poly([
                [1228, 786],
                [1308, 782],
                [1304, 862],
                [1224, 860],
            ]);
            fill(W1);
            stroke(W1, 0.6 * u);
            g.save();
            g.translate(1266, 822);
            g.rotate(PI / 4);
            g.fillStyle = K;
            g.fillRect(-10, -10, 20, 20);
            for (const y of [-19, 19])
                line(
                    [
                        [-15, y],
                        [15, y],
                    ],
                    K,
                    u,
                );
            g.restore();
            line(
                [
                    [1222, 878],
                    [1306, 881],
                ],
                W1,
                u,
            );
            line(
                [
                    [1222, 899],
                    [1306, 903],
                ],
                W1,
                u,
            );
            line(
                [
                    [1264, 902],
                    [1300, 904],
                ],
                W1,
                1.7 * u,
            );
            for (let x = 1222; x < 1380; x += 3 * u) {
                const q = x < 1326 ? (x - 1220) / 106 : 1 - (x - 1326) / 56;
                line(
                    [
                        [x, 921 + 6 * q],
                        [x, 940 + 10 * q - (x > 1326 ? 8 * (1 - q) : 0)],
                    ],
                    W1,
                    u,
                );
            }
        });
    }
    const TINY = {
        R: "110101110101101",
        A: "010101111101101",
        Y: "101101010010010",
        C: "011100100100011",
        S: "011100010001110",
        T: "111010010010010",
        H: "101101111101101",
        E: "111100110100111",
        M: "101111111101101",
        O: "111101101101111",
        N: "111101101101101",
        n: "000110101101101",
        e: "010101111100011",
        c: "000011100100011",
        i: "010000110010111",
        k: "100101110110101",
    };
    // The laptop swings round to its keyboard side. q runs from 0 (lid) to 1 (keyboard); x, y, w are the spot to tap, in px.
    const trail = { on: 0, u: 0.05, back: false }; // the boar on the About page: which flag it heads for, and where it is
    const lap = {
        t0: 0,
        key: null,
        q: 0,
        to: 0,
        drag: false,
        edge: null, // once open: its right edge at the hinge and at the front, in px
        shift: 0, // how far the free space moved when the list folded up
        x: 0,
        y: 0,
        w: 0,
    };
    const KEYS = [
        [1.5, ...Array(13).fill(1)],
        [...Array(13).fill(1), 1.5],
        [1.5, ...Array(13).fill(1)],
        [1.75, ...Array(11).fill(1), 1.75],
        [2.25, ...Array(10).fill(1), 2.25],
        [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
    ];
    function turned(t, x0, y0, lw, lh, to) {
        // to = the size and place it grows into
        const p = lap.q * lap.q * (3 - 2 * lap.q),
            done = lap.q === 1,
            al = PI * (1 - p),
            ca = cos(al),
            sa = sin(al),
            mix = (a, b) => a + (b - a) * p,
            mid = mix(x0 + lw / 2, to.cx),
            S = mix(1, (0.86 * to.w) / lw),
            pitch = to.pitch * p,
            D = DEEP,
            far = 1 - 0.86;
        let rise = DEEP;
        const lean = 0.1 * p,
            near = far / D; // everything below is in laptop widths
        const raw = (x, y, z) => {
            const X = x * ca + z * sa,
                Z = z * ca - x * sa,
                s = S / (1 - Z * near);
            return [X * s, (y - Z * pitch) * s];
        };
        const foot = Math.min(
            0,
            raw(-0.5, 0, D)[1],
            raw(0.5, 0, D)[1],
            raw(-0.5, 0, 0)[1],
            raw(0.5, 0, 0)[1],
        );
        for (const x of [-0.5, 0.5]) {
            const s = raw(x, 1, 0)[1] - raw(x, 0, 0)[1];
            rise = min(
                rise,
                (mix(lh, to.h) / lw + foot - raw(x, 0, -lean)[1]) / s,
            );
        } // never taller than the space
        const xs = [
                raw(-0.5, 0, 0)[0],
                raw(0.5, 0, 0)[0],
                raw(-0.5, 0, D)[0],
                raw(0.5, 0, D)[0],
            ],
            mv = lap.q % 1 ? (min(...xs) + max(...xs)) / 2 : 0;
        const pj = (x, y, z) => {
            const q = raw(x, y, z);
            return [mid + (q[0] - mv) * lw, H - 2 - (q[1] - foot) * lw];
        };
        const up = (x, v) => pj(x, rise * v, -lean * v),
            flat = (x, v) => pj(x, 0, D * v);
        const quad = (f, a, b, c, d, fill, edge, lwd = 1) => {
            g.beginPath();
            for (const q of [
                [a, b],
                [c, b],
                [c, d],
                [a, d],
            ])
                g.lineTo(...f(...q));
            g.closePath();
            if (fill) {
                g.fillStyle = fill;
                g.fill();
            }
            if (edge) {
                g.strokeStyle = edge;
                g.lineWidth = lwd;
                g.stroke();
            }
        };
        // A panel with bent corners: a at its far or upper edge, b at the other.
        const panel = (f, x, a, b, bend) => {
            const pts = [],
                ry = (bend / DEEP) * (b > a ? 1 : -1);
            for (const [sx, v, q] of [
                [-1, a, 2],
                [1, a, 3],
                [1, b, 0],
                [-1, b, 1],
            ])
                for (let i = 0; i <= 8; i++) {
                    const n = ((q + i / 8) * PI) / 2;
                    pts.push(
                        f(
                            sx * (x - bend) + bend * cos(n),
                            v + (v === a ? ry : -ry) + ry * sin(n),
                        ),
                    );
                }
            return pts;
        };
        const paint = (pts, fill, edge, lwd = 1) => {
            g.beginPath();
            for (const q of pts) g.lineTo(...q);
            g.closePath();
            g.fillStyle = fill;
            g.fill();
            if (edge) {
                g.strokeStyle = edge;
                g.lineWidth = lwd;
                g.stroke();
            }
        };
        const pad = panel(flat, PAD.x, PAD.a, PAD.b, PAD.r),
            base = panel(flat, 0.5, 0, 1, BEND),
            cover = panel(up, 0.5, 1, 0, BEND);
        let tex = null;
        if (ca < 0) {
            const d = g.getImageData(x0, y0, lw, lh).data;
            tex = d;
        }
        g.fillStyle = "#000";
        g.fillRect(0, y0 - 1, W, H - y0 + 1);
        g.lineJoin = "round";
        const rest = () => {
            paint(pad, w(0.1), done ? null : w(0.95));
            if (!done) inside(flat);
        };
        const deck = () => {
            paint(base, "#000", "#000", 3);
            paint(base, w(0.2), done ? null : w(1));
            if (ca < 0.25) return;
            paint(panel(flat, WELL.x, WELL.a, WELL.b, WELL.r), "#000");
            if (done) return void rest();
            KEYS.forEach((row, j) => {
                const v0 = 0.083 + j * 0.0847,
                    sum = row.reduce((a, b) => a + b);
                let x = -0.439;
                for (const n of row) {
                    const x1 = x + (n / sum) * 0.878;
                    quad(
                        flat,
                        x + 0.003,
                        v0,
                        x1 - 0.003,
                        v0 + 0.075,
                        null,
                        w(0.9),
                    );
                    x = x1;
                }
            });
            rest();
        };
        if (ca < 0) {
            // still the lid, seen at an angle: read the flat drawing column by column
            deck();
            grab();
            for (let X = max(0, floor(mid - lw)); X < min(W, mid + lw); X++) {
                const n = (X + 0.5 - mid) / lw + mv,
                    x = n / (S * ca - n * sa * near);
                if (x < -0.5 || x >= 0.5) continue;
                const [, top] = up(x, 1),
                    [, end] = up(x, 0),
                    u = min(lw - 1, floor((0.5 - x) * lw)),
                    dim = 0.55 + 0.45 * abs(ca);
                for (let y = max(0, round(top)); y < min(H, end); y++) {
                    const o = y * W + X,
                        v = min(lh - 1, floor(((y - top) / (end - top)) * lh)),
                        i = (v * lw + u) * 4;
                    L[o] = (tex[i] / 255) * dim;
                    C[o] = tex[i] - tex[i + 2] > tex[i] * 0.35 ? 1 : 0;
                }
            }
            return;
        }
        paint(cover, "#000", done ? null : w(1));
        paint(panel(up, VIEW.x, VIEW.a, VIEW.b, VIEW.r), w(0.12));
        deck();
        grab();
        return done && { up, flat, base, cover, pad };
    }
    // Once the laptop is still, its keyboard and screen are set dot by dot. A dot placed this way skips the dither, and v is its size; above 1 the dots touch.
    const lay = (x, y, v, c = 0) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const o = y * W + x;
        L[o] = v ? 2 + v : 0;
        C[o] = c;
    };
    const slab = (x, y, bw, bh, v, c) => {
        for (let j = 0; j < bh; j++)
            for (let i = 0; i < bw; i++) lay(x + i, y + j, v, c);
    };
    const soft = (x, y, bw, bh, v, c) => {
        for (let j = 0; j < bh; j++)
            for (let i = 0; i < bw; i++)
                if ((i > 0 && i < bw - 1) || (j > 0 && j < bh - 1))
                    lay(x + i, y + j, v, c);
    }; // corners nipped off
    const frame1 = (x, y, bw, bh, v, c) => {
        slab(x + 1, y, bw - 2, 1, v, c);
        slab(x + 1, y + bh - 1, bw - 2, 1, v, c);
        slab(x, y + 1, 1, bh - 2, v, c);
        slab(x + bw - 1, y + 1, 1, bh - 2, v, c);
    };
    // A closed outline one dot thick, whatever its curve, with a dark gap on both sides.
    const rim = (pts, v) => {
        const all = [];
        let was;
        pts.forEach((a, i) => {
            const b = pts[(i + 1) % pts.length],
                m = abs(b[0] - a[0]) >= abs(b[1] - a[1]) ? 0 : 1, // one dot for each step along the longer side
                [p, q] = a[m] < b[m] ? [a, b] : [b, a];
            if (i && m !== was) all.push([round(a[0]), round(a[1])]); // halfway round a corner the longer side changes
            was = m;
            for (let k = Math.ceil(p[m]); k <= q[m]; k++) {
                const o = round(
                    p[1 - m] +
                        ((q[1 - m] - p[1 - m]) * (k - p[m])) /
                            (q[m] - p[m] || 1),
                );
                all.push(m ? [o, k] : [k, o]);
            }
        });
        for (const [x, y] of all) slab(x - 1, y - 1, 3, 3, 0);
        for (const [x, y] of all) lay(x, y, v);
    };
    const bent = (x0, y0, x1, y1, r) => {
        const pts = [];
        [
            [x0 + r, y0 + r],
            [x1 - r, y0 + r],
            [x1 - r, y1 - r],
            [x0 + r, y1 - r],
        ].forEach(([x, y], q) => {
            for (let i = 0; i <= 8; i++) {
                const n = ((q + 2 + i / 8) * PI) / 2;
                pts.push([x + r * cos(n), y + r * sin(n)]);
            }
        });
        return pts;
    };
    const art = (rows, x, y, v, c, z = 1) =>
        rows.split("/").forEach((r, j) =>
            [...r].forEach((q, i) => {
                if (q === "#") slab(x + i * z, y + j * z, z, z, v, c);
            }),
        );
    const SOLID = 1.6;
    const type = (s, x, y, v, c) => {
        for (const q of s) {
            FONT[q]?.forEach((r, j) => {
                for (let i = 0; i < 3; i++)
                    if (r[i] === "1") lay(x + i, y + j, v, c);
            });
            x += 4;
        }
    };
    const type7 = (s, x, y, v, c, z = 1) => {
        for (const q of s) {
            FACE[q]?.forEach((col, i) => {
                for (let j = 0; j < 7; j++)
                    if ((col >> j) & 1) slab(x + i * z, y + j * z, z, z, v, c);
            });
            x += 6 * z;
        }
    };
    const say = (big, s, x, y, v, c) =>
            big ? type7(s, x, y, v, c) : type(s, x, y, v, c),
        span = (big, s) => s.length * (big ? 6 : 4) - 1;
    const MARK = {
        "<-": "..#../.#.../#####/.#.../..#..",
        "->": "..#../...#./#####/...#./..#..",
        up: "..#../.#.#./#...#/##.##/.###.",
        ret: "....#/.#..#/#####/.#.../.....",
        cmd: "##.##/##.##/..#../##.##/##.##",
        opt: "##.##/..#../..#../...#./...##",
        caps: "..#../.###./#####/.###./.###.",
        ctl: "..#../.#.#./#...#/...../.....",
        fn: ".###./#.#.#/#####/#.#.#/.###.",
        "<": "..#/.##/###/.##/..#",
        ">": "#../##./###/##./#..",
        "^": "...../..#../.###./#####/.....",
    };
    const CAPS = [
            "",
            "`1234567890-=",
            "QWERTYUIOP[]\\",
            "ASDFGHJKL;'",
            "ZXCVBNM,./",
        ],
        ENDS = [
            [],
            [0, "<-"],
            ["->"],
            ["caps", "ret"],
            ["up", "up"],
            ["fn", "ctl", "opt", "cmd", "", "cmd", "opt", "<", "^", ">"],
        ];
    function keyboard(flat) {
        const V0 = 0.079,
            VD = 0.504,
            a = flat(0, V0),
            z = flat(0, V0 + VD),
            y0 = round(a[1]),
            all = round(z[1]) - y0,
            h = floor(all / 6),
            tight = h < 7,
            legend = h >= 6;
        let y = y0 + ((all - 6 * h) >> 1);
        KEYS.forEach((row, j) => {
            const kh = h,
                v = V0 + (VD * (y + kh / 2 - y0)) / all,
                l = flat(-0.4395, v)[0],
                r = flat(0.4395, v)[0],
                sum = row.reduce((a, b) => a + b);
            let at = 0;
            row.forEach((n, i) => {
                const x = round(l + ((r - l) * at) / sum),
                    x1 = round(l + ((r - l) * (at += n)) / sum),
                    bw = x1 - x - 1,
                    first = j === 2 || j === 3 || j === 4 ? 1 : 0;
                const cap = j < 5 ? CAPS[j][i - first] : "",
                    mark =
                        j === 5
                            ? ENDS[5][i]
                            : i < first
                              ? ENDS[j][0]
                              : !cap && j
                                ? ENDS[j][1]
                                : "";
                const lit =
                    lap.key &&
                    (cap === lap.key ||
                        (lap.key === "ret" && mark === "ret") ||
                        (lap.key === " " && j === 5 && i === 4));
                slab(x, y + 1, bw + 1, kh, 0);
                if (!legend) {
                    slab(
                        x,
                        y + 1,
                        bw,
                        max(1, kh - 1),
                        lit ? 1 : 0.55,
                        lit ? 1 : 0,
                    );
                    return;
                }
                const H0 = kh - 1,
                    cell = (yy, hh) => {
                        if (!tight) slab(x + 1, yy, bw - 2, 1, 0.75);
                        slab(x, yy + 1, 1, hh - 2, 0.28);
                        slab(x + bw - 1, yy + 1, 1, hh - 2, 0.28);
                        if (hh > 6 || hh < H0)
                            slab(x + 1, yy + hh - 1, bw - 2, 1, 0.28);
                    }; // light falls on the far edge of each key
                const ink = lit ? 0 : 1.15,
                    large = h >= 11 && bw >= 11;
                if (j === 5 && i > 6 && kh >= 9) {
                    // the arrows are half as tall, up above down
                    const hh = floor(H0 / 2),
                        low = y + 1 + H0 - hh,
                        mx = x + (bw >> 1),
                        tri = (yy, d) => {
                            for (let q = 0; q < (d < 2 ? 2 : 3); q++)
                                if (d === 0)
                                    slab(mx - q, yy + q, 2 * q + 1, 1, ink);
                                else if (d === 1)
                                    slab(mx - 1 + q, yy + q, 3 - 2 * q, 1, ink);
                                else
                                    slab(
                                        mx + (d === 2 ? q - 1 : 1 - q),
                                        yy + 1 - q,
                                        1,
                                        2 * q + 1,
                                        ink,
                                    );
                        };
                    cell(low, hh);
                    if (i === 8) {
                        cell(y + 1, hh);
                        tri(y + 2 + ((hh - 2) >> 1), 0);
                        tri(low + 1 + ((hh - 2) >> 1), 1);
                    } else
                        tri(low + 1 + max(0, (hh - 4) >> 1), i === 7 ? 2 : 3);
                    return;
                }
                if (lit) soft(x, y + 1, bw, H0, SOLID, 1);
                else cell(y + 1, H0);
                const ty = y + (tight ? 1 : 2) + max(0, (kh - 7) >> 1);
                if (cap) {
                    if (large)
                        type7(
                            cap,
                            x + ((bw - 5) >> 1),
                            y + 1 + ((H0 - 7) >> 1),
                            ink,
                        );
                    else type(cap, x + ((bw - 3) >> 1), ty, ink);
                } else if (mark === "caps" && bw >= 20) {
                    type("CAPS", x + 3, y + 1 + ((H0 - 5) >> 1), ink);
                } else if (MARK[mark]) {
                    art(
                        MARK[mark],
                        i < first
                            ? x + 3
                            : j === 5
                              ? x +
                                ((bw -
                                    (mark === "<" || mark === ">" ? 3 : 5)) >>
                                    1)
                              : x + bw - 8,
                        y + 1 + ((H0 - 5) >> 1),
                        ink,
                    );
                } else if (j === 0) {
                    if (i === 13 && kh >= 7) {
                        const R = min(4, (kh - 3) >> 1),
                            cx = x + (bw >> 1),
                            cy = y + 1 + (H0 >> 1);
                        for (let q = -R; q <= R; q++)
                            for (let e = -R; e <= R; e++)
                                if (abs(hypot(q, e) - R + 0.3) < 0.55)
                                    lay(cx + e, cy + q, 0.6);
                        return;
                    } // Touch ID
                    const s = i ? "F" + i : "ESC",
                        q = s.length * 4 - 1;
                    if (kh >= 9 && 11 < bw - 1)
                        type(
                            s,
                            i ? x + ((bw - q) >> 1) : x + 2,
                            y + 2 + ((kh - 7) >> 1),
                            0.85,
                        );
                    else slab(x + (bw >> 1) - 1, y + (kh >> 1), 2, 1, 0.5);
                }
            });
            y += kh;
        });
        // speaker grilles
        const sp = max(
            2,
            round((flat(0.5, 0.3)[0] - flat(0.45, 0.3)[0]) * 0.36),
        );
        for (const s of [-1, 1])
            for (let q = y0 + 2; q < y0 + all; q += 2) {
                const v = V0 + (VD * (q - y0)) / all,
                    x = round(flat(s * 0.476, v)[0]);
                for (let i = -sp; i <= sp; i += 2) lay(x + i, q, 0.45);
            }
        badge(flat);
    }
    // Bottom left: the "inside" sticker. It lies flat on the palm rest, so it leans and shortens with it.
    const STUCK = { x: -0.43, w: 0.106, v: 0.65, h: 0.255 }; // across the deck and down it
    let label = null;
    function sticker() {
        // drawn upright at 8 px a unit, 26 x 32 units
        const q = document.createElement("canvas").getContext("2d", {
            willReadFrequently: true,
        });
        q.canvas.width = 208;
        q.canvas.height = 256;
        q.scale(8, 8);
        q.fillStyle = "#fff";
        q.beginPath();
        q.roundRect(0, 0, 26, 32, 2.4);
        q.fill();
        q.fillStyle = "#000";
        q.beginPath();
        q.roundRect(1.6, 1.8, 22.8, 28.4, 1);
        q.fill();
        q.fillStyle = "#fff";
        q.fillRect(2.6, 21.8, 20.8, 7.4);
        q.translate(3.4, 2.3);
        q.scale(19.2 / 28, 19.2 / 28);
        q.fill(RAY, "evenodd");
        return q.getImageData(0, 0, 208, 256).data;
    }
    function badge(flat) {
        label ??= sticker();
        const { x, w: wide, v, h } = STUCK,
            y0 = round(flat(0, v)[1]),
            y1 = round(flat(0, v + h)[1]);
        if (y1 - y0 < 12) return;
        const down = (y) => {
            // how far down the sticker a row of dots is
            let a = v - 0.1,
                b = v + h + 0.1;
            for (let i = 0; i < 14; i++) {
                const m = (a + b) / 2;
                if (flat(0, m)[1] < y) a = m;
                else b = m;
            }
            return (a - v) / h;
        };
        const S = 5,
            rows = Array.from({ length: (y1 - y0) * S }, (_, i) => {
                const b = down(y0 + (i + 0.5) / S);
                return [b, flat(x, v + b * h)[0], flat(x + wide, v + b * h)[0]];
            });
        for (let y = y0; y < y1; y++) {
            const part = rows.slice((y - y0) * S, (y - y0 + 1) * S),
                [, l, r] = part[S >> 1];
            for (let X = floor(l) - 1; X <= r + 1; X++) {
                let on = 0,
                    lit = 0;
                for (const [b, p, q] of part)
                    for (let i = 0; i < S; i++) {
                        const a = (X + (i + 0.5) / S - p) / (q - p);
                        if (a < 0 || a >= 1 || b < 0 || b >= 1) continue;
                        on++;
                        lit +=
                            label[(floor(b * 256) * 208 + floor(a * 208)) * 4] /
                            255;
                    }
                const c = lit / (S * S);
                if (on > (S * S) / 2 || c > 0.2)
                    lay(X, y, c > 0.2 ? 1.7 * c : 0);
            }
        }
        // the word is set by hand, each row shifted along the slant
        const low = round(flat(0, v + (h * 25.5) / 32)[1]) - 2;
        if (flat(x + wide, v)[0] - flat(x, v)[0] < 27) return;
        for (let j = 0; j < 5; j++) {
            const b = v + h * down(low + j + 0.5);
            let q = round((flat(x, b)[0] + flat(x + wide, b)[0]) / 2 - 10.5);
            for (const [cw, s] of INSIDE) {
                for (let i = 0; i < cw; i++)
                    if (s[j * cw + i] === "1") lay(q + i, low + j, 0);
                q += cw + 1;
            }
        }
    }
    // The screen opens Yen's projects in turn: type the name, press return, look at it for a while.
    const APPS = [
            "SVGL REACT",
            "SUBFLOW",
            "THREADS ANALYTICS",
            "PERSPACE",
            "FLIGHTCN",
        ], // in the order of the list
        TURN = 9;
    const mod = (i) => ((i % APPS.length) + APPS.length) % APPS.length;
    const ICON = [
        "##.##/##.##/...../##.#./##.##",
        ".###./#..../.###./....#/.###.",
        "...../.#..#/#.#.#/#..#./.....",
        "##.../#####/#...#/#...#/#####",
        "..#../..#../#####/..#../.###.",
    ];
    const ICON9 = [
        "####.####/####.####/####.####/####.####/........./####...#./####..###/####...#./####.....",
        "...####../..#..##../.#....#../.##...../..#####../.....##./..#....#./..##..#../..####...",
        "......#../.....#.#./.....#.#./.#...#.#./#.#..#.#./#.#.#...#/#..#....#/#......../.........",
        "####...../#...#..../#########/#.......#/#..###..#/#..#.#..#/#..###..#/#.......#/#########",
        "....#..../...###.../...###.../..#####../.#######./###.#.###/....#..../...###.../..##.##..",
    ];
    function screen(up, t) {
        const a = up(-VIEW.x, VIEW.a),
            b = up(VIEW.x, VIEW.b),
            x0 = Math.ceil(max(a[0], up(-VIEW.x, VIEW.b)[0])),
            y0 = round(a[1]) + 1,
            sw = floor(min(b[0], up(VIEW.x, VIEW.a)[0])) - x0,
            sh = round(b[1]) - y0,
            big = sw >= 200 && sh >= 84,
            bar = big ? 11 : 7;
        const s = t - lap.t0,
            n = mod(floor(s / TURN)),
            q = ((s % TURN) + TURN) % TURN,
            name = APPS[n],
            typed = clamp(
                floor((q - 0.7) / (1.3 / name.length)),
                0,
                name.length,
            ),
            open = clamp((q - 2.5) / 0.35) * clamp((TURN - q) / 0.3);
        lap.key =
            q > 0.7 && typed < name.length
                ? ((q - 0.7) / (1.3 / name.length)) % 1 < 0.7
                    ? name[typed]
                    : null
                : q > 2.15 && q < 2.45
                  ? "ret"
                  : null;
        // desktop: slow bands of light, a menu bar and the dock
        for (let y = 0; y < sh; y++)
            for (let x = 0; x < sw; x++) {
                const f =
                        sin(
                            x * 0.03 + sin(y * 0.05 + t * 0.3) * 1.5 + t * 0.25,
                        ) + sin(y * 0.07 - x * 0.015 - t * 0.2),
                    o = (y + y0) * W + x + x0;
                L[o] = 0.02 + 0.17 * clamp(f * 0.6 + 0.25);
                C[o] = 0;
            }
        const now = new Date(),
            hh =
                String(now.getHours()).padStart(2, "0") +
                ":" +
                String(now.getMinutes()).padStart(2, "0"),
            title =
                open > 0.5
                    ? sw < 120 && n === 1
                        ? "THREADS"
                        : name
                    : "RAYCAST";
        slab(x0, y0, sw, bar, 0);
        art(
            big
                ? "....#../...#.../.##.##./#######/#######/#######/.#####."
                : "...#./.#.#./#####/#####/.#.#.",
            x0 + 3,
            y0 + (big ? 2 : 1),
            0.95,
        );
        say(big, title, x0 + (big ? 15 : 11), y0 + (big ? 2 : 1), 0.95);
        say(big, hh, x0 + sw - span(big, hh) - 3, y0 + (big ? 2 : 1), 0.95);
        const view = [x0 + 2, y0 + bar + 2, sw - 4, sh - bar - 4];
        if (open < 1) {
            const u = big ? 15 : 9,
                dw = APPS.length * u + 2,
                dx = x0 + ((sw - dw) >> 1),
                dy = y0 + sh - u - 1,
                dock = sh > 56;
            launcher(
                x0,
                y0 + bar,
                sw,
                sh - bar - (dock ? u + 1 : 0),
                t,
                n,
                name.slice(0, typed),
                q,
                big,
            );
            if (dock) {
                slab(dx - 1, dy - 1, dw + 2, u + 1, 0);
                frame1(dx, dy - 1, dw, u, 0.5);
                APPS.forEach((_, j) => {
                    const on = j === n && q > 2.1;
                    art(
                        (big ? ICON9 : ICON)[j],
                        dx + 4 + j * u,
                        dy + 1,
                        on ? 1.2 : 0.85,
                        on ? 1 : 0,
                    );
                });
            }
        }
        if (open > 0) {
            const k = 1 - (1 - open) ** 3,
                bw = round(view[2] * (0.3 + 0.7 * k)),
                bh = round(view[3] * (0.3 + 0.7 * k)),
                x = view[0] + ((view[2] - bw) >> 1),
                y = view[1] + ((view[3] - bh) >> 1);
            slab(x - 1, y - 1, bw + 2, bh + 2, 0);
            frame1(x, y, bw, bh, 0.6);
            if (open === 1)
                [logos, subflow, threads, perspace, flights][n](
                    x + (big ? 5 : 3),
                    y + (big ? 5 : 3),
                    bw - (big ? 10 : 6),
                    bh - (big ? 10 : 6),
                    q - 2.85,
                    big,
                );
        }
        const R = sw * VIEW.r; // only the upper corners of the display are bent
        for (let j = 0; j < R; j++)
            for (let i = 0; i < R; i++)
                if (hypot(R - i - 0.5, R - j - 0.5) > R)
                    for (const x of [x0 + i, x0 + sw - 1 - i])
                        lay(x, y0 + j, 0);
    }
    function launcher(x0, y0, sw, sh, t, n, text, q, big) {
        const rh = big ? 13 : 9,
            head = big ? 16 : 11,
            bw = min(sw - 8, big ? 168 : 118),
            rows = min(APPS.length, floor((sh - head - 5) / rh)),
            bh = head + 4 + rows * rh,
            x = x0 + ((sw - bw) >> 1),
            y = y0 + max(1, (sh - bh) >> 1),
            cw = big ? 6 : 4;
        slab(x - 1, y - 1, bw + 2, bh + 2, 0);
        frame1(x, y, bw, bh, 1);
        slab(x + 1, y + head - 1, bw - 2, 1, 0.4);
        const ty = y + (big ? 5 : 3);
        if (text) say(big, text, x + 6, ty, 1.15);
        else say(big, "SEARCH", x + 9, ty, 0.35);
        if (t % 1 < 0.6 || text)
            slab(x + 6 + text.length * cw, ty - 1, 1, big ? 9 : 7, 1.2, 1);
        const order = APPS.map((_, i) => mod(n + i)),
            list = text
                ? order.slice(0, text.length > 1 ? 1 : 2)
                : APPS.map((_, i) => i);
        list.slice(0, rows).forEach((a, i) => {
            const yy = y + head + 1 + i * rh,
                on = i === 0,
                v = on ? 0 : 0.9;
            if (on) soft(x + 2, yy, bw - 4, rh, SOLID, 1);
            art((big ? ICON9 : ICON)[a], x + 6, yy + 2, v);
            say(big, APPS[a], x + (big ? 20 : 15), yy + (big ? 3 : 2), v);
            if (on) art(MARK.ret, x + bw - 13, yy + (big ? 3 : 2), 0);
        });
    }
    // svgl-react: a sheet of brand logos, and the tag that puts the marked one on a page.
    const LOGOS = [
        ["Raycast"],
        ["Github", "#...#/#####/#.#.#/#####/.###."],
        ["Discord", ".#.#./#####/#.#.#/#####/#...#"],
        ["Notion", "#...#/##..#/#.#.#/#..##/#...#"],
        ["Vercel", "...../..#../.###./#####/....."],
        ["X", "#...#/.#.#./..#../.#.#./#...#"],
        ["Microsoft", "##.##/##.##/...../##.##/##.##"],
        ["Stripe", ".####/#..../.###./....#/####."],
    ];
    function logos(x, y, bw, bh, s, big) {
        const foot = big ? 15 : 9,
            cols = 4,
            cw = floor(bw / cols),
            ch = floor((bh - foot) / 2),
            z = max(1, floor(min(cw - 8, ch - 6) / 6)),
            on = floor(max(0, s) / 1.1) % LOGOS.length;
        LOGOS.forEach(([, pic], i) => {
            if (s < i * 0.07) return;
            const X = x + (i % cols) * cw,
                Y = y + floor(i / cols) * ch,
                here = i === on,
                size = 5 * z,
                px = X + ((cw - 2 - size) >> 1),
                py = Y + ((ch - 2 - size) >> 1);
            if (here) soft(X, Y, cw - 2, ch - 2, SOLID, 1);
            else frame1(X, Y, cw - 2, ch - 2, 0.35);
            if (pic) art(pic, px, py, here ? 0 : 1.1, 0, z);
            else
                rayMark(size).forEach((v, j) => {
                    if (v > 0.2)
                        lay(
                            px + (j % size),
                            py + floor(j / size),
                            here ? (v > 0.5 ? 0 : SOLID) : 1.3 * v,
                            here ? 1 : 0,
                        );
                });
        });
        const tag = LOGOS[on][0].toUpperCase(),
            ty = y + bh - (big ? 8 : 6),
            u = big ? 7 : 5,
            left = big
                ? "...#./..#../.#.../#..../.#.../..#../...#."
                : "..#/.#./#../.#./..#",
            right = big
                ? ".#.../..#../...#./....#/...#./..#../.#..."
                : "#../.#./..#/.#./#..";
        art(left, x + 1, ty, 0.6);
        say(big, tag, x + 1 + u, ty, 1.15, 1);
        say(big, "/", x + 4 + u + span(big, tag) + 2, ty, 0.6);
        art(right, x + 4 + u + span(big, tag) + (big ? 8 : 7), ty, 0.6);
    }
    // Raycast's own mark on an n x n grid, each dot as big as the share of its cell that the shape covers.
    const marks = new Map();
    function rayMark(n) {
        if (!marks.has(n)) {
            const q = document.createElement("canvas").getContext("2d", {
                willReadFrequently: true,
            });
            q.canvas.width = q.canvas.height = n * 8;
            q.scale((n * 8) / 28, (n * 8) / 28);
            q.fill(RAY, "evenodd");
            const d = q.getImageData(0, 0, n * 8, n * 8).data,
                sum = new Float32Array(n * n);
            for (let i = 0; i < 64 * n * n; i++)
                sum[floor(i / (n * 8) / 8) * n + floor((i % (n * 8)) / 8)] +=
                    d[i * 4 + 3] / 255 / 64;
            marks.set(n, sum);
        }
        return marks.get(n);
    }
    // Subflow's month of payments and its spending ring, after the pictures on Yen's site.
    const PAY = {
        discord: ".#.#./#####/#.#.#/#####/#...#",
        figma: ".##../.###./.##../.##../.#...",
        wave: "#####/..###/#####/..###/..#..",
        cat: "#...#/#####/#.#.#/#####/.###.",
        zea: "#####/...#./..#../.#.../#####",
        film: "#..#./##.#./#.##./#..#./#..#.",
        leaf: "..#../.###./.###./.###./..#..",
        knot: ".###./#.#.#/##.##/#.#.#/.###.",
        sun: "#.#.#/.###./#####/.###./#.#.#",
        tilt: "..#../.#.#./#.#.#/.#.#./..#..",
    };
    const DUE = {
            2: ["discord"],
            3: ["figma"],
            4: ["wave"],
            5: ["cat"],
            13: ["tilt"],
            15: ["zea", "film"],
            19: ["leaf"],
            27: ["knot"],
            31: ["sun"],
        },
        RING = [6, 8, 4, 5, 10, 15, 2, 4, 9, 5, 20, 7];
    function subflow(x, y, bw, bh, s) {
        const weeks = min(6, max(2, floor((bh - 8) / 15))),
            ch = floor((bh - 8) / weeks),
            r = min((bh >> 1) - 1, floor(bw * 0.2)),
            cw = min(ch + 4, floor((bw - 2 * r - 8) / 7)),
            left = max(0, floor((bw - cw * 7 - 2 * r) / 3)),
            full = cw >= 13;
        "SUN MON TUE WED THU FRI SAT".split(" ").forEach((d, i) => {
            const e = full ? d : d[0];
            type(
                e,
                x + left + i * cw + ((cw - 1 - span(false, e)) >> 1),
                y,
                0.55,
            );
        });
        for (let i = 0; i < weeks * 7; i++) {
            if (i / 42 > s * 1.4) break;
            const X = x + left + (i % 7) * cw,
                Y = y + 8 + floor(i / 7) * ch,
                out = i < 2 || i > 32,
                day = i < 2 ? 29 + i : i > 32 ? i - 32 : i - 1;
            if (out) soft(X, Y, cw - 1, ch - 1, 1.5);
            else soft(X, Y, cw - 1, ch - 1, 0.001);
            type(String(day).padStart(2, "0"), X + 2, Y + 2, out ? 0 : 1.25);
            const pay = DUE[i],
                hit =
                    floor(s * 1.4) % 9 === Object.keys(DUE).indexOf(String(i));
            if (pay) {
                const iw = pay.length * 6 - 1;
                pay.forEach((p, j) => {
                    const px = X + cw - 3 - iw + j * 6,
                        py = Y + ch - 7;
                    slab(px - 1, py - 1, 7, 7, 0);
                    art(PAY[p], px, py, 1.15, hit ? 1 : 0);
                });
            }
        }
        const cx = x + bw - r - 1 - left,
            cy = y + (bh >> 1),
            sum = RING.reduce((a, b) => a + b),
            on = floor(s * 1.4) % RING.length,
            th = max(2.6, r * 0.15),
            edges = [];
        let q = 0;
        for (const v of RING) {
            edges.push(q / sum);
            q += v;
        }
        edges.push(1);
        for (let j = -r; j <= r; j++)
            for (let i = -r; i <= r; i++) {
                const d = hypot(i, j);
                if (d > r + 0.3 || d < r - th) continue;
                const f = (Math.atan2(i, -j) / (2 * PI) + 1) % 1;
                if (f > s) continue;
                const k = edges.findIndex((e, m) => f < edges[m + 1]);
                if ((f - edges[k]) * 2 * PI * r < 1.6) continue;
                lay(cx + i, cy + j, k === on ? 1.3 : 0.7, k === on ? 1 : 0);
            }
        if (r > 30) {
            if (r > 37) type("MONTHLY SPEND", cx - 25, cy - 15, 0.6);
            type7("200", cx - 17, cy - 6, 1.2, 0, 2);
            type("USD", cx - 5, cy + 12, 0.6);
        } else if (r > 19) {
            type7("200", cx - 8, cy - 7, 1.2);
            type("USD", cx - 5, cy + 3, 0.6);
        } else if (r > 11) {
            type("200", cx - 5, cy - 5, 1);
            type("USD", cx - 5, cy + 2, 0.5);
        }
    }
    // Threads Analytics: the line from its icon draws itself, over bars and a week of posting times.
    function threads(x, y, bw, bh, s, big) {
        const lw = floor(bw * 0.62),
            hd = bh > 40 ? 8 : 0,
            ly = y + hd,
            lh = bh - hd - 2,
            f = (u) =>
                0.52 +
                0.24 * sin(u * 13 - 1.2) * (0.45 + 0.75 * u) -
                0.2 * (u - 0.5) +
                0.05 * sin(u * 31),
            th = big ? 3 : 2;
        if (hd) type("VIEWS", x, y, 0.6);
        for (let j = 0; j <= 4; j++)
            for (let i = 0; i < lw; i += 3)
                lay(x + i, ly + round((j * lh) / 4), 0.22);
        const end = min(1, s / 2.2);
        let last = null;
        for (let i = 0; i <= end * (lw - 1); i++) {
            const v = ly + round(clamp(f(i / lw), 0.03, 0.97) * lh);
            for (let j = v + th + 2; j < ly + lh; j += 2)
                if ((i + (j >> 1)) % 2 === 0)
                    lay(x + i, j, 0.5 * (1 - (j - v) / lh) ** 2 + 0.08, 1);
            for (
                let j = min(v, last ?? v);
                j <= max(v, last ?? v) + th - 1;
                j++
            )
                lay(x + i, j, 1.25, 1);
            last = v;
        }
        if (last !== null) {
            const X = x + floor(end * (lw - 1)),
                z = big ? 3 : 2;
            for (let j = -z - 1; j <= z + 1; j++)
                for (let i = -z - 1; i <= z + 1; i++)
                    if (hypot(i, j) < z + 1.2)
                        lay(
                            X + i,
                            last + 1 + j,
                            hypot(i, j) < z + 0.3 ? 1.4 : 0,
                        );
        }
        const rx = x + lw + (big ? 10 : 6),
            rw = x + bw - rx,
            step = floor((rw + 1) / 7),
            top = floor(bh * 0.52);
        for (let i = 0; i < 7; i++) {
            const v = max(
                    1,
                    round(
                        (top - hd - 9) *
                            (0.3 + 0.68 * hash(i + 3)) *
                            clamp(s * 1.6 - i * 0.12),
                    ),
                ),
                on = i === 3;
            slab(
                rx + i * step,
                y + top - 7 - v,
                step - 2,
                v,
                on ? 1.3 : 0.62,
                on ? 1 : 0,
            );
            type(
                "MTWTFSS"[i],
                rx + i * step + ((step - 2 - 3) >> 1),
                y + top - 5,
                on ? 1 : 0.5,
                on ? 1 : 0,
            );
        }
        if (hd) type("BY DAY", rx, y, 0.6);
        const cell = max(3, floor((bh - top - 5) / 7)),
            cols = floor((7 * step - 1) / cell),
            hy = y + bh - 7 * cell;
        for (let j = 0; j < 7; j++)
            for (let i = 0; i < cols; i++)
                if (s * 16 > i + j) {
                    const v =
                        hash(i * 5.3 + j * 11.7) ** 2.2 *
                        (0.35 + 0.65 * sin((PI * (i + 0.5)) / cols));
                    if (hy + j * cell > y + top + 1)
                        slab(
                            rx + i * cell,
                            hy + j * cell,
                            cell - 1,
                            cell - 1,
                            0.12 + 1.2 * v,
                        );
                }
    }
    // Perspace: every desktop keeps its own folders, so the window changes with the desktop.
    const SPACES = [
        ["WORK", "DESIGN", 7, 5],
        ["HOME", "NOTES", 4, 8],
        ["TRAVEL", "PHOTOS", 9, 6],
    ];
    const FOLDER =
            "###....../########./#########/#########/#########/#########",
        FILE = "####../#...#./#....#/#.##.#/#....#/######";
    function perspace(x, y, bw, bh, s, big) {
        const on = floor(max(0, s) / 1.9) % SPACES.length,
            since = max(0, s) % 1.9,
            th = max(9, min(26, floor(bh * 0.24))),
            tw = round(th * 1.6),
            gap = big ? 8 : 5,
            row = SPACES.length * tw + (SPACES.length - 1) * gap,
            tx = x + ((bw - row) >> 1);
        SPACES.forEach((_, i) => {
            const X = tx + i * (tw + gap),
                here = i === on;
            frame1(X, y, tw, th, here ? 1.3 : 0.5, here ? 1 : 0);
            const m = th > 14 ? 4 : 2,
                half = (tw - 2 * m - 1) >> 1;
            slab(X + m, y + m, half, th - 2 * m, here ? 0.9 : 0.35);
            slab(X + m + half + 1, y + m, half, th - 2 * m, here ? 0.6 : 0.22);
        });
        // the workspace of that desktop: two folders side by side, each with its tab
        const top = y + th + (big ? 6 : 3),
            h = y + bh - top,
            bar = big ? 11 : 7,
            pane = (bw - 1) >> 1;
        if (h < bar + 8) return;
        frame1(x, top, bw, h, 0.7);
        slab(x + 1, top + bar, bw - 2, 1, 0.4);
        slab(x + pane, top + 1, 1, h - 2, 0.4);
        const [left, right, a, b] = SPACES[on];
        [
            [left, a, x],
            [right, b, x + pane],
        ].forEach(([name, count, X], side) => {
            if (!side)
                soft(X + 2, top + 2, span(big, name) + 6, bar - 2, SOLID, 1);
            say(big, name, X + 5, top + (big ? 2 : 1) + 1, side ? 0.8 : 0);
            const z = big ? 2 : 1, // icon size
                cw = big ? 28 : 13,
                ch = big ? 23 : 10,
                cols = max(1, floor((pane - 8) / cw)),
                rows = max(1, floor((h - bar - 4) / ch)),
                pad = (pane - cols * cw + 4) >> 1;
            for (let i = 0; i < min(count, cols * rows); i++) {
                if (since < 0.15 + i * 0.05) break;
                const px = X + pad + (i % cols) * cw + 2,
                    py = top + bar + 4 + floor(i / cols) * ch,
                    folder = i < 3 - side;
                art(
                    folder ? FOLDER : FILE,
                    px + (folder ? 0 : z),
                    py,
                    folder ? 0.9 : 0.75,
                    0,
                    z,
                );
                if (big) slab(px, py + 15, 17 - (i % 3) * 3, 1, 0.45);
            }
        });
    }
    // flightcn: a flat map with Yen's own flights on it.
    function flights(x, y, bw, bh, s, big) {
        const deg = max(96 / bh, 205 / bw),
            lon0 = 92 - (bw * deg) / 2,
            lat0 = 14 + (bh * deg) / 2 - 2,
            at = (lon, lat) => [
                ((((lon - lon0) % 360) + 360) % 360) / deg,
                (lat0 - lat) / deg,
            ];
        const ground = (lon, lat) => {
            const a = lon / 2 - 0.5,
                b = lat / 2 - 0.5,
                i = floor(a),
                j = floor(b),
                u = a - i,
                v = b - j,
                q = (m, n) =>
                    isLand((i + m) * 2 + 1, (j + n) * 2 + 1) ? 1 : 0;
            return (
                (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) +
                (q(0, 1) * (1 - u) + q(1, 1) * u) * v
            );
        };
        for (let j = 0; j < bh; j++)
            for (let i = 0; i < min(bw, floor(360 / deg)); i++)
                if (abs(lat0 - j * deg) < 88) {
                    const v = ground(lon0 + i * deg, lat0 - j * deg);
                    if (v > 0.5)
                        lay(x + i, y + j, v < 0.72 && deg < 1.5 ? 0.5 : 0.24);
                }
        const put = (p, v, c, r = 0) => {
            for (let j = -r; j <= r; j++)
                for (let i = -r; i <= r; i++) {
                    const X = round(p[0]) + i,
                        Y = round(p[1]) + j;
                    if (
                        i * i + j * j <= r * r + 0.5 &&
                        X >= 0 &&
                        Y >= 0 &&
                        X < bw &&
                        Y < bh
                    )
                        lay(x + X, y + Y, v, c);
                }
        };
        PLACES.forEach((p, k) => {
            const a = at(...(p[3] || HOME)),
                z = at(p[1], p[2]),
                d = hypot(z[0] - a[0], z[1] - a[1]),
                n = max(2, round(d * 1.3)),
                go = clamp((s - k * 0.16) / 0.9),
                pos = (u) => [
                    a[0] + (z[0] - a[0]) * u,
                    a[1] + (z[1] - a[1]) * u - sin(PI * u) * d * 0.22,
                ];
            for (let i = 0; i <= n * go; i++) put(pos(i / n), 0.95);
            if (go === 1) put(z, 1.2, 1, big ? 1 : 0);
        });
        const k = floor(max(0, s - 1) / 1.1) % PLACES.length,
            p = PLACES[k],
            a = at(...(p[3] || HOME)),
            z = at(p[1], p[2]),
            u = (max(0, s - 1) / 1.1) % 1,
            d = hypot(z[0] - a[0], z[1] - a[1]);
        put(at(...HOME), 1.4, 1, big ? 2 : 1);
        if (s > 1)
            put(
                [
                    a[0] + (z[0] - a[0]) * u,
                    a[1] + (z[1] - a[1]) * u - sin(PI * u) * d * 0.22,
                ],
                1.5,
                0,
                big ? 2 : 1,
            );
        if (big) {
            const label = p[0].toUpperCase();
            slab(x, y + bh - 9, label.length * 6 + 3, 9, 0);
            type7(label, x + 1, y + bh - 8, 1);
        }
    }
    const INSIDE = [
        [1, "11111"],
        [4, "10011101101110011001"],
        [3, "011100010001110"],
        [1, "11111"],
        [4, "11101001100110011110"],
        [3, "111100110100111"],
    ];
    function inside(flat) {
        // a rough one while the laptop is moving
        const p = (x, v) => g.lineTo(...flat(x, v));
        const { x, w: wide, v, h } = STUCK;
        for (const [a, b, c, d, col] of [
            [0, 0, 1, 1, w(1)],
            [0.07, 0.06, 0.93, 0.72, "#000"],
        ]) {
            g.beginPath();
            p(x + a * wide, v + b * h);
            p(x + c * wide, v + b * h);
            p(x + c * wide, v + d * h);
            p(x + a * wide, v + d * h);
            g.fillStyle = col;
            g.fill();
        }
        g.beginPath();
        p(x + 0.5 * wide, v + 0.1 * h);
        p(x + 0.86 * wide, v + 0.39 * h);
        p(x + 0.5 * wide, v + 0.68 * h);
        p(x + 0.14 * wide, v + 0.39 * h);
        g.fillStyle = w(1);
        g.fill();
    }

    let gig = null; // the concert photo at lattice size
    // A landmark stands on X, Y and fits in wd x hg, with its name in dots underneath. With left set, X is its left edge.
    function monument(t, id, X, Y, wd, hg, left, room = 0) {
        const [name, wide, tall, , frames] = LANDMARKS[id],
            k = min(hg / tall, wd / wide),
            // it waves for a while, then rests
            swing = still.matches
                ? 0
                : sin(t * 5.5) * clamp(sin(t * 0.9) * 3 + 1.4),
            frame = frames ? round(((swing + 1) / 2) * (frames - 1)) : 0,
            key = [id, round(k * 100), frame].join();
        if (!carved.has(key)) {
            if (carved.size > 30) carved.clear();
            carved.set(key, chisel(id, k, frame));
        } else {
            const c = carved.get(key);
            carved.delete(key);
            carved.set(key, c);
        } // the newest comes last
        const { cw, ch, base, tone, hot, sized } = carved.get(key),
            n = span(!narrow || W > 160, name),
            x0 = left
                ? X + max(0, (n - cw) >> 1)
                : clamp(X - (cw >> 1), 1 - 4, max(-3, W - cw + 3 - room)),
            y0 = round(Y - ch + base);
        for (let j = 0; j < ch; j++)
            for (let i = 0; i < cw; i++) {
                const v = tone[j * cw + i],
                    x = x0 + i,
                    y = y0 + j;
                if (v < 0 || x < 0 || y < 0 || x >= W || y >= H) continue;
                if (sized) lay(x, y, v > 0.05 ? 0.1 + 1.05 * v : 0);
                else {
                    L[y * W + x] = v;
                    C[y * W + x] = hot[j * cw + i];
                }
            }
        const big = !narrow || W > 160,
            tx = clamp(round(x0 + cw / 2 - n / 2), 2, W - n - 3),
            ty = min(H - 9, Y + round(4 * k) + 3);
        slab(tx - 3, ty - 2, n + 6, big ? 11 : 9, 0);
        say(big, name, tx, ty, 1.1);
        return [x0, y0, Y, x0 + cw - 4, min(Y, ty - 3)];
    }
    // The flag of the country, on a pole planted right beside the landmark. It is hoisted once the landmark stands, with the name of the country above it.
    const woven = new Map();
    const banner = (country) => {
        const high = narrow ? 16 : 22,
            key = country + high;
        if (!woven.has(key)) woven.set(key, weave(country, high));
        return woven.get(key);
    };
    const SHORT = { "United Arab Emirates": "UAE" },
        short = (country) => (SHORT[country] ?? country).toUpperCase();
    function flag(t, country, left, right, foot) {
        const cloth = banner(country);
        if (!cloth) return;
        const { w: wide, h, cells } = cloth,
            pole = h + (narrow ? 7 : 12),
            name = short(country),
            long = span(!narrow, name),
            x0 =
                right + 2 + max(wide, long) < W
                    ? right + 1
                    : left - wide - 2 > 0
                      ? left - wide - 2
                      : W - wide - 2,
            up = still.matches ? 1 : clamp((t - globe.stood - 0.5) / 1.1),
            top = foot - pole + round((1 - up * (2 - up)) * (pole - h)) + 2,
            shown = still.matches ? 1 : clamp((t - globe.stood - 0.3) / 0.5);
        if (!shown) return;
        slab(x0 - 1, foot - pole - 1, 3, pole + 2, 0);
        slab(x0, foot - round(pole * shown), 1, round(pole * shown) + 1, 1);
        if (!up) return;
        for (let i = 0; i < round(wide * up); i++) {
            // the cloth is held at the pole and swings more the further it is from it
            const free = i / wide,
                a = still.matches ? i * 0.3 : i * 0.3 - t * 4.2,
                dy = round(sin(a) * 1.7 * free ** 0.7),
                light = 1.22 + 0.2 * cos(a) * free ** 0.5;
            lay(x0 + 1 + i, top + dy - 1, 0);
            lay(x0 + 1 + i, top + dy + h, 0);
            for (let j = 0; j < h; j++)
                lay(x0 + 1 + i, top + dy + j, light, cells[j * wide + i]);
        }
        slab(x0 + 1 + round(wide * up), top - 1, 1, h + 2, 0);
        const tx = min(x0, W - long - 1),
            ty = foot - pole - (narrow ? 8 : 10);
        slab(tx - 2, ty - 2, long + 4, narrow ? 9 : 11, 0);
        say(!narrow, name.slice(0, Math.ceil(name.length * up)), tx, ty, 1.1);
    }
    // The boar from the GitHub avatar sits beside the link to it, where it has room before the laptop at x1.
    function avatar(x1) {
        const { w: aw, h: ah } = SPRITES.avatar,
            u = unpack(SPRITES.avatar),
            box = (e) => {
                const range = document.createRange();
                range.selectNodeContents(e);
                return range.getBoundingClientRect();
            },
            [last] = [...root.querySelectorAll("#portfolio small")].slice(-1),
            turn = box($("turn")),
            x0 = round((max(box(last).right, turn.right) + 18) / P),
            y0 = max(
                round(turn.bottom / P) - ah + 2,
                Math.ceil(
                    (last.closest("li").getBoundingClientRect().bottom + 8) / P,
                ),
            );
        if (x0 + aw + 3 > x1) return;
        for (let i = 0; i < aw * ah; i++) {
            const q = i & 1 ? u[i >> 1] >> 4 : u[i >> 1] & 15;
            if (q) lay(x0 + (i % aw), y0 + floor(i / aw), (q & 7) / 5, q >> 3);
        }
    }
    const DRAW = {
        home(t) {
            const k = narrow
                    ? min(1, (H - top0 - 6) / 108)
                    : min(1.12, (H - 12) / 114, (W * 0.6) / 134),
                ground = H - (narrow ? 7 : 9),
                cx = narrow ? W * 0.5 : W - 134 * k * 0.5 - 5;
            stars(narrow ? 40 : 90, 3, t, ground - 20);
            // a mountain ridge sliding slowly past
            for (const [sp, amp, base, v] of [[4, 14, 26, 0.1]])
                for (let x = 0; x < W; x++) {
                    const q = x + t * sp,
                        y =
                            ground -
                            k *
                                (base +
                                    amp *
                                        (0.5 + 0.5 * sin(q * 0.031 + base)) *
                                        (0.6 + 0.4 * sin(q * 0.073)) +
                                    3 * sin(q * 0.21) +
                                    1.6 * sin(q * 0.47));
                    const gr = g.createLinearGradient(0, y, 0, y + 30);
                    gr.addColorStop(0, w(v * 2.3));
                    gr.addColorStop(0.12, w(v));
                    gr.addColorStop(1, w(0.02));
                    g.fillStyle = gr;
                    g.fillRect(x, y, 1, ground - y);
                }
            g.fillStyle = w(0.95);
            g.fillRect(0, ground, W, 1);
            g.fillStyle = "#000";
            g.fillRect(0, ground + 1, W, H);
            for (let i = 0; i < W * 0.9; i++) {
                const d = 1 + floor(hash(i) * 8),
                    x =
                        (((hash(i + 7) * W * 1.2 - t * (34 + d * 5)) % W) + W) %
                        W;
                g.fillStyle = w(0.95);
                g.fillRect(
                    floor(x),
                    ground + 1 + d,
                    1 + floor(hash(i + 3) * 4),
                    1,
                );
            }
            grab();
            sprite(SPRITES.boar, t * 14, cx, ground + 1 + 7 * k, k);
        },
        about(t, dt) {
            // A ridge with a flag for every job, oldest at the foot. The boar runs to the one being read.
            const x0 = narrow ? 0 : W * 0.4,
                y0 = narrow ? top0 : H * 0.1,
                bw = W - x0,
                bh = H - y0,
                X = (u) => x0 + u * bw;
            stars(narrow ? 24 : 90, 0.3, t, H * 0.8);
            const ridge = (u, n) =>
                0.5 * abs(((u * 3.1 + n * 0.37) % 1) - 0.5) +
                0.28 * abs(((u * 7.3 + n * 0.71) % 1) - 0.5) +
                0.12 * abs(((u * 17 + n * 0.13) % 1) - 0.5);
            const track = (u) =>
                clamp(0.1 + 0.6 * u + 0.05 * sin(u * 15) + 0.02 * sin(u * 41)); // height of the near slope, 0 to 1 of the free space
            const hill = (f, top, side) => {
                for (let x = floor(narrow ? 0 : x0 * 0.62); x < W; x++) {
                    const u = (x - x0) / bw,
                        y = round(
                            H - f(u) * bh * (u < 0 ? max(0, 1 + u * 1.7) : 1),
                        );
                    const gr = g.createLinearGradient(0, y, 0, y + bh * 0.5);
                    gr.addColorStop(0, w(side));
                    gr.addColorStop(1, w(side * 0.25));
                    g.fillStyle = "#000";
                    g.fillRect(x, y, 1, H - y);
                    g.fillStyle = gr;
                    g.fillRect(x, y + 2, 1, H - y);
                    g.fillStyle = w(top);
                    g.fillRect(x, y, 1, 1);
                }
            };
            hill((u) => 0.52 + 0.42 * u - 0.62 * ridge(u, 1), 0.42, 0.07);
            hill((u) => track(max(0, u)) * (narrow ? 0.66 : 0.8), 1, 0.46);
            const at = (u) => H - track(u) * (narrow ? 0.66 : 0.8) * bh,
                FLAGS = [
                    ["ACCTON", 0.87],
                    ["IMCLOUD", 0.54],
                    ["SYSTEX", 0.32],
                    ["SIEMENS", 0.12],
                ];
            grab();
            for (let i = 0; i < W; i++) {
                const u = (i - x0) / bw;
                if (u > 0 && i % 3 && u < FLAGS[0][1]) {
                    const y = round(at(u)) + 4;
                    lay(i, y, 0.9, 1);
                }
            } // the way up
            const goal = FLAGS[trail.on][1] - 0.13,
                gap = goal - trail.u,
                run = abs(gap) > 0.004;
            if (run) trail.back = gap < 0;
            trail.u = still.matches
                ? goal
                : trail.u + clamp(gap, -dt * 0.3, dt * 0.3);
            if (!run && trail.u > goal - 0.01) trail.back = false;
            const signs = bh * P > 175; // no room for the names and the boar on the smallest phones
            FLAGS.forEach(([name, u], i) => {
                const x = round(X(u)),
                    y = round(at(u)),
                    h = round(clamp(bh * 0.17, 15, 26)),
                    on = i === trail.on,
                    big = !narrow,
                    fw = big ? 13 : 9,
                    fh = big ? 8 : 6;
                slab(x - 1, y - h, 3, h, 0);
                slab(x, y - h, 1, h, 1);
                for (let a = 0; a < fw; a++) {
                    const s = round(sin(a * 0.6 - t * 5) * 0.9);
                    slab(
                        x + 1 + a,
                        y - h + s,
                        1,
                        fh,
                        on ? 1 : 0.55,
                        on ? 1 : 0,
                    );
                }
                if (!signs) return;
                const n = span(big, name),
                    tx = clamp(round(x - n / 2 + 4), 1, W - n - 2),
                    ty = y - h - (big ? 12 : 9);
                slab(tx - 1, ty - 1, n + 2, big ? 9 : 7, 0);
                say(big, name, tx, ty, on ? 1.2 : 0.7);
            });
            const k = narrow
                ? min(0.34, (bh * 0.4) / 114)
                : min(0.42, (bh * 0.32) / 114);
            if (!signs) return;
            sprite(
                SPRITES.boar,
                run ? t * 16 : 3,
                X(trail.u),
                round(at(trail.u)) + 7 * k + 1,
                k,
                false,
                trail.back,
            );
        },
        portfolio(t) {
            // Yen, drawn small, looking over Yen's own laptop, stickers where they really are.
            stars(narrow ? 24 : 60, 0, t, H);
            const p = lap.q * lap.q * (3 - 2 * lap.q),
                top = top0 + lap.shift * (lap.to ? 1 - p : p),
                room = narrow ? H - top - 2 : H - 5,
                lw = min(narrow ? W * 0.94 : W * 0.5, room / 1.08),
                k = lw / 1424,
                lh = lw * DEEP,
                cx = narrow ? W / 2 : W * 0.895 - lw / 2, // the space on its right turns the page
                ly = H - lh - 3;
            const near = ptr.x > -999,
                lean = near
                    ? clamp((ptr.x / P - cx) / (W * 0.4), -1, 1)
                    : sin(t * 0.5),
                up = near
                    ? clamp((ly - ptr.y / P) / (H * 0.5), -1, 1)
                    : 0.5 * sin(t * 0.8);
            const lw2 = min(narrow ? W * 0.97 : W * 0.52, room / 0.8),
                tall = min(room, lw2 * 0.98),
                to = {
                    w: lw2,
                    h: tall,
                    pitch: clamp((tall / lw2 - 0.55) / DEEP, 0.42, 0.6),
                    cx: narrow ? W / 2 : W * 0.905 - lw2 / 2,
                };
            if (p < 0.7) {
                // ducks behind the laptop as it comes round
                const z = min((room - lh - 4) / 540, (lw * 0.66) / 622);
                g.save();
                g.translate(
                    cx - 510 * z,
                    ly -
                        545 * z +
                        4 * z * (1 + sin(t * 1.4)) +
                        594 * z * min(1, p * 2.6),
                );
                g.scale(z, z);
                face(lean, -up, t);
                g.restore();
            }
            const x0 = round(cx - lw / 2),
                y0 = round(ly),
                wide = round(lw);
            const bx = round(p ? min(x0, to.cx - lw2 / 2) : x0),
                by = round(p ? min(y0, H - to.h - 3) : y0),
                bw = round(p ? max(wide, lw2) : wide);
            Object.assign(lap, {
                x: (bx - 4) * P,
                y: (by - 2) * P,
                w: (bw + 8) * P,
            });
            if (lap.q < 1) {
                g.save();
                g.translate(x0, y0);
                g.scale(k, lh / 992);
                g.lineCap = g.lineJoin = "round";
                lid(t, 1 / k);
                g.restore();
            }
            const seen = lap.q
                ? turned(t, x0, y0, wide, round(lh), to)
                : grab();
            for (let y = (lap.q === 1 ? by : y0) + 1; y < H; y++)
                for (
                    let o = y * W + max(0, bx);
                    o < y * W + min(W, bx + bw);
                    o++
                ) {
                    const v = L[o],
                        fine =
                            !lap.q &&
                            o % W > x0 + lw * 0.7 &&
                            o % W < x0 + lw - 3 &&
                            (y < y0 + lh * 0.4 || y > y0 + lh * 0.74);
                    if (!lap.q && v > 0.46 && v < 0.5) L[o] = 2.1;
                    else if (!lap.q && v > 0.57 && v < 0.63) L[o] = 2.5;
                    else if (v > (fine ? 0.4 : 0.53)) L[o] = 1;
                    else if (v > 0.41) L[o] = 0;
                } // line art stays solid, the two greys become small dots, the metal stays dithered
            if (!lap.q)
                rim(
                    bent(x0, y0, x0 + wide - 1, y0 + round(lh) - 1, lw * BEND),
                    SOLID,
                );
            lap.edge = seen
                ? [seen.flat(0.5, 0), seen.flat(0.5, 1)].map((p) => [
                      p[0] * P,
                      p[1] * P,
                  ])
                : null;
            if (seen) {
                screen(seen.up, t);
                keyboard(seen.flat);
                rim(seen.pad, 0.9);
                rim(seen.base, SOLID);
                // the notch that a finger opens it by
                const [l, foot] = seen.flat(-0.088, 1),
                    [r1] = seen.flat(0.088, 1);
                for (let x = round(l); x <= r1; x++) {
                    lay(x, round(foot), 0);
                    lay(x, round(foot) - 1, SOLID);
                }
                rim(seen.cover, SOLID);
            }
            if (!narrow) avatar(min(x0, to.cx - lw2 / 2));
        },
        travel(t, dt) {
            const R = narrow
                    ? min(W * 0.47, (H - top0) * 0.62)
                    : min(H * 0.6, W * 0.3),
                cx = narrow ? W / 2 : W - R - 8,
                cy = narrow ? max(top0 + R + 5, H - R * 0.8) : H * 0.56;
            globe.cx = cx * P;
            globe.cy = cy * P;
            globe.r = R * P;
            if (globe.pick < 0 && !globe.drag && !still.matches) {
                globe.rest -= dt;
                if (globe.rest < 0) {
                    globe.tl += dt * 9;
                    globe.tt += (18 - globe.tt) * 0.03;
                }
            }
            globe.lon += (globe.tl - globe.lon) * 0.2;
            globe.lat += (globe.tt - globe.lat) * 0.2;
            stars(narrow ? 30 : 110, 0.5, t, H);
            grab();
            const a0 = (globe.lon * PI) / 180,
                c0 = (globe.lat * PI) / 180,
                ca = cos(a0),
                sa = sin(a0),
                cc = cos(c0),
                sc = sin(c0);
            for (let y = max(0, floor(cy - R)); y < min(H, cy + R); y++)
                for (let x = max(0, floor(cx - R)); x < min(W, cx + R); x++) {
                    const u = (x + 0.5 - cx) / R,
                        v = -(y + 0.5 - cy) / R,
                        q = u * u + v * v;
                    if (q > 1) continue;
                    const z = sqrt(1 - q),
                        Y = v * cc + z * sc,
                        Z = -v * sc + z * cc,
                        lat = (Math.asin(clamp(Y, -1, 1)) / PI) * 180,
                        lon =
                            (Math.atan2(u * ca + Z * sa, Z * ca - u * sa) /
                                PI) *
                            180;
                    const key = clamp(-0.45 * u + 0.5 * v + 0.74 * z),
                        o = y * W + x;
                    C[o] = 0;
                    L[o] = isLand(lon, lat)
                        ? (0.1 + 0.62 * key * key) *
                          (0.8 +
                              0.4 * hash(round(lat / 3) * 7 + round(lon / 3)))
                        : 0.02 +
                          0.13 * key +
                          ((0.5 * max(0, q - 0.93)) / 0.07) *
                              clamp(0.6 - 0.4 * u + 0.5 * v);
                }
            if (globe.up < 0) globe.dim += (1 - globe.dim) * 0.3;
            else globe.dim += (0.5 - globe.dim) * 0.3;
            if (globe.dim < 0.99)
                for (let y = max(0, floor(cy - R)); y < min(H, cy + R); y++)
                    for (let x = max(0, floor(cx - R)); x < min(W, cx + R); x++)
                        if (hypot(x + 0.5 - cx, y + 0.5 - cy) < R)
                            L[y * W + x] *= globe.dim; // the earth steps back while a landmark stands on it
            const put = (p, col, lv, r = 0) => {
                const x1 = p[0] * ca - p[2] * sa,
                    z1 = p[0] * sa + p[2] * ca,
                    y1 = p[1] * cc - z1 * sc,
                    z2 = p[1] * sc + z1 * cc;
                if (z2 < 0 && hypot(x1, y1) < 1) return null;
                const X = floor(cx + x1 * R),
                    Y = floor(cy - y1 * R);
                for (let j = -r; j <= r; j++)
                    for (let i = -r; i <= r; i++)
                        if (
                            X + i >= 0 &&
                            X + i < W &&
                            Y + j >= 0 &&
                            Y + j < H &&
                            i * i + j * j <= r * r + 0.5
                        ) {
                            const o = (Y + j) * W + X + i;
                            L[o] = lv;
                            C[o] = col;
                        }
                return X < 0 || Y < 0 || X >= W || Y >= H ? null : [X, Y];
            };
            const gap = max(1, round(90 / R)); // every arc is a string of dots, whatever the radius
            arcs.forEach((A, i) => {
                globe.pins[i] = null;
                const on = globe.pick === i;
                if (globe.pick >= 0 && !on) return;
                for (let j = 0; j < A.length; j += gap) put(A[j], 1, 1.2);
                globe.pins[i] = put(A[A.length - 1], 1, 1.2, 1);
            });
            arcs.forEach((A, i) => {
                if (globe.pick >= 0 && globe.pick !== i) return;
                const q = (t * 0.22 + hash(i)) % 2,
                    s = q > 1 ? 2 - q : q;
                put(A[floor(s * (A.length - 1))], 0, 1.2, 1);
            });
            put(vec(...HOME), 0, 1.2, 1);
            const id = globe.pick < 0 ? "" : PLACES[globe.pick][0],
                spot = globe.pins[globe.pick],
                x0 = round(($("places").offsetLeft + 4) / P),
                tall = H - clear - 19,
                corner = !narrow && tall * P > 110; // the landmark goes bottom left, under the list, where there is room
            if (spot && (corner || (!narrow && !LANDMARKS[id]))) {
                // mark the spot: a ring that keeps opening, and the name of the place
                const [X, Y] = spot,
                    a = still.matches ? 0.5 : (t * 0.7) % 1;
                for (const [q, v] of [
                    [3.6, 0.9],
                    [4 + a * 7, 0.9 * (1 - a)],
                ])
                    for (let i = 0; i < 48; i++)
                        lay(
                            round(X + q * cos((i * PI) / 24)),
                            round(Y + q * sin((i * PI) / 24)),
                            v,
                            1,
                        );
                const name = id.toUpperCase(),
                    n = span(true, name),
                    tx = X + 9 + n < W ? X + 9 : X - 9 - n;
                slab(tx - 2, Y - 5, n + 4, 11, 0);
                type7(name, tx, Y - 3, 1.2, 1);
            }
            if (
                !LANDMARKS[id] ||
                !spot ||
                (globe.up !== globe.pick &&
                    abs(globe.tl - globe.lon) + abs(globe.tt - globe.lat) > 0.6)
            )
                return;
            const country = PLACES[globe.pick][4],
                cloth = banner(country),
                room = cloth
                    ? max(cloth.w, span(!narrow, short(country))) + 4
                    : 0;
            const at = corner
                ? monument(t, id, x0, H - 15, W * 0.33, tall, true)
                : monument(t, id, ...spot, R * 1.42, R * 1.06, false, room);
            if (globe.up !== globe.pick) {
                globe.up = globe.pick;
                globe.fly = [spot, at];
                globe.stood = t;
            }
            flag(t, country, at[0] + 4, at[3], at[4]);
        },
        live(t) {
            // Yen's own photo of a NeciKen show: the visuals crawl, the crowd bobs, the held-up phone films it all.
            stars(narrow ? 0 : 70, 0.2, t, H);
            grab();
            const im = gigPhoto;
            if (!ready(im)) return;
            const x0 = narrow ? 0 : round(W * 0.36),
                y0 = narrow ? round(top0) : 0,
                bw = W - x0,
                bh = H - y0,
                k = max(bw / im.naturalWidth, bh / im.naturalHeight),
                iw = Math.ceil(im.naturalWidth * k),
                ih = Math.ceil(im.naturalHeight * k),
                ox = floor((iw - bw) * 0.3),
                oy = floor(min((ih - bh) * 0.42, ih * 0.04)),
                key = iw + "x" + ih;
            if (!gig || gig.key !== key) {
                const c = document.createElement("canvas");
                c.width = iw;
                c.height = ih;
                const q = c.getContext("2d", { willReadFrequently: true });
                q.imageSmoothingQuality = "high";
                q.drawImage(im, 0, 0, iw, ih);
                const d = q.getImageData(0, 0, iw, ih).data;
                gig = {
                    key,
                    l: new Float32Array(iw * ih),
                    c: new Uint8Array(iw * ih),
                };
                for (let i = 0; i < iw * ih; i++) {
                    gig.l[i] = d[i * 4] / 255;
                    gig.c[i] =
                        d[i * 4] - d[i * 4 + 2] > d[i * 4] * 0.3 &&
                        d[i * 4] > 90
                            ? 1
                            : 0;
                }
            }
            const beat = t * PI * 2,
                amp = iw / 150,
                pulse = 0.86 + 0.22 * max(0, sin(beat / 2)) ** 3;
            for (let y = 0; y < bh; y++) {
                const v = (y + oy) / ih,
                    crawl =
                        amp *
                        clamp((v - 0.075) / 0.03) *
                        clamp((0.52 - v) / 0.1),
                    bob = amp * clamp((v - 0.69) / 0.08) * (0.6 + v);
                const edge = narrow ? clamp((y + 1) / 16) : 1;
                for (let x = 0; x < bw; x++) {
                    const u = (x + ox) / iw;
                    let a = x + ox,
                        e = y + oy,
                        gain = 1;
                    if (crawl > 0) {
                        a += crawl * sin(v * 26 - t * 1.5 + u * 7);
                        e += crawl * 0.8 * sin(u * 19 + t * 1.1);
                        gain = 1 + (pulse - 1) * min(1, crawl);
                    } else if (bob > 0)
                        e += bob * max(0, sin(beat + u * 9 + v * 5));
                    if (u > 0.747 && u < 0.822 && v > 0.53 && v < 0.626) {
                        a = (((u - 0.747) / 0.075) * 0.5 + 0.1) * iw;
                        e = (((v - 0.53) / 0.096) * 0.56 + 0.07) * ih;
                    }
                    a = clamp(round(a), 0, iw - 1);
                    e = clamp(round(e), 0, ih - 1);
                    const fade = narrow
                            ? edge
                            : clamp(
                                  (x / bw - 0.02 - 0.03 * sin(y * 0.07)) / 0.16,
                              ),
                        o = (y + y0) * W + x + x0,
                        q = e * iw + a;
                    if (fade > 0.02) {
                        L[o] = gig.l[q] * gain * fade;
                        C[o] = gig.c[q];
                    }
                }
            }
            // lettering on the screen, set dot by dot in level rows
            const word = (s, us, v0, z) =>
                [...s].forEach((c, i) => {
                    const cx = round(us(i) * iw) - ox + x0,
                        cy = round(v0 * ih) - oy + y0;
                    for (let j = -2; j < 5 * z + 2; j++)
                        for (let q = -2; q < 3 * z + 2; q++) {
                            const X = cx + q,
                                Y = cy + j;
                            if (X < x0 || X >= W || Y < y0 || Y >= H) continue;
                            const on =
                                    j >= 0 &&
                                    j < 5 * z &&
                                    q >= 0 &&
                                    q < 3 * z &&
                                    TINY[c]?.[
                                        floor(j / z) * 3 + floor(q / z)
                                    ] === "1",
                                o = Y * W + X;
                            if (on) {
                                L[o] = 1.2;
                                C[o] = 0;
                            } else if (L[o] < 1.2) L[o] = 0;
                        }
                });
            word(
                "THE MONSTER",
                (i) => 0.39 + ((i - 5) * max(4, round(0.0245 * iw))) / iw,
                0.115,
                1,
            );
            word("neciken", (i) => 0.125 + i * 0.0865, 0.347, 2);
        },
        raycast(t) {
            stars(narrow ? 24 : 90, 0.4, t, H);
            if (win) {
                // the window frame, one dot thick, corners nipped off
                const { x0, x1, y0, y1 } = win;
                g.fillStyle = w(1);
                g.fillRect(x0 + 2, y0, x1 - x0 - 3, 1);
                g.fillRect(x0 + 2, y1, x1 - x0 - 3, 1);
                g.fillRect(x0, y0 + 2, 1, y1 - y0 - 3);
                g.fillRect(x1, y0 + 2, 1, y1 - y0 - 3);
                for (const x of [x0 + 1, x1 - 1])
                    for (const y of [y0 + 1, y1 - 1]) g.fillRect(x, y, 1, 1);
                g.fillStyle = w(0.5);
                for (const y of [win.a, win.b])
                    g.fillRect(x0 + 1, y, x1 - x0 - 1, 1);
            }
            grab();
            const cx = narrow ? W / 2 : W * 0.245,
                room = narrow ? H - clear : H; // below the window, however low it ends
            if (glyph === "tea") {
                const k = narrow
                    ? min(1.5, (room - 3) / 122)
                    : min(1.7, (H - 3) / 124);
                sprite(
                    SPRITES.tea,
                    t * 7,
                    cx + sin(t * 0.8) * 1.2,
                    H + 3 * k,
                    k,
                    true,
                );
                return;
            }
            const near = ptr.x > -999,
                px1 = near ? clamp((ptr.x / P - cx) / W, -1, 1) : 0,
                py1 = near ? clamp((ptr.y / P - H / 2) / H, -1, 1) : 0;
            const R = narrow
                ? min((room - 4) * 0.46, W * 0.36)
                : min(H * 0.37, W * 0.2);
            solid(
                glyph,
                cx,
                (narrow ? clear + room * 0.5 : H * 0.5) + sin(t * 1.1) * 1.5,
                R,
                0.5 * sin(t * 0.75) + px1 * 0.35,
                0.16 * sin(t * 0.5) - py1 * 0.3,
            );
        },
        writing(t) {
            stars(narrow ? 16 : 60, 0.1, t, H);
            grab();
            casement.at = place({ W, H, top: clear, narrow });
            if (!casement.at) return unglaze();
            drawWindow({ L, C, W, H }, casement.at, t, {
                x: ptr.x / P,
                y: ptr.y / P,
            });
        },
    };
    function grab() {
        const d = g.getImageData(0, 0, W, H).data;
        for (let i = 0, j = 0; i < N; i++, j += 4) {
            const r = d[j];
            L[i] = r / 255;
            C[i] = r - d[j + 2] > r * 0.35 ? 1 : 0;
        }
    }
    function paint(dt) {
        g.globalCompositeOperation = "source-over";
        g.fillStyle = "#000";
        g.fillRect(0, 0, W, H);
        DRAW[IDS[scene]](clock, dt);
        for (let y = 0, i = 0; y < H; y++)
            for (let x = 0; x < W; x++, i++) {
                const l = L[i];
                T[i] = mask[i]
                    ? 0
                    : l >= 2
                      ? 0.3 + 0.7 * (l - 2)
                      : l > (B[(y & 7) * 8 + (x & 7)] / 64) * 0.9 + 0.045
                        ? 0.3 + 0.7 * min(1, l)
                        : 0;
                TC[i] = C[i];
            }
    }

    /* ---------- a touch turns the dots in the window into real glass, and back ---------- */
    const casement = { at: null, touch: null, warm: false }; // where the window is, and the touch the glass spreads from
    let glass; // made at the first touch; null without WebGL
    const onPane = (e) => {
        const a = scene === WRITING && !cloud && casement.at;
        return (
            a &&
            abs(e.clientX / P - a.x - a.w / 2) < a.w / 2 &&
            abs(e.clientY / P - a.y - a.h / 2) < a.h / 2
        );
    };
    const SPREAD = 1.6, // seconds
        now = () => performance.now() / 1000; // the clock falls behind when frames are slow
    /** Gets the glass ready while nobody has touched the window yet. */
    function warmUp() {
        if (glass === undefined) {
            glass = pressGlass(cv);
            if (glass)
                on(glass.canvas, "webglcontextlost", () => {
                    unglaze();
                    glass = null;
                });
        } else if (glass && !casement.warm && glass.ready()) {
            casement.warm = true;
            glass.draw(casement.at, {
                P,
                dpr,
                t: clock,
                x: 0,
                y: 0,
                age: 0,
                unseen: true,
            });
        }
    }
    /** False when there is no glass to show. */
    function touchPane({ clientX: x, clientY: y }) {
        if (glass === undefined) warmUp();
        if (!glass?.ready(true)) return false;
        const { touch } = casement;
        if (still.matches) {
            if (touch) unglaze();
            else casement.touch = { x, y, t: -99 };
            render();
            return true;
        }
        const age = touch ? now() - touch.t : SPREAD;
        if (age < SPREAD) {
            // A quick second tap is the same wish; a later one waits for the glass to settle.
            if (age > 0.6) touch.next = { clientX: x, clientY: y };
            return true;
        }
        casement.touch = { x, y, t: now(), back: !!touch && !touch.back };
        for (let i = 0; i < NA; i++) {
            const a = px[i] - x,
                c = py[i] - y,
                d = hypot(a, c) + 1,
                m = 230 * Math.exp(-d / (casement.at.pane * P * 0.6));
            vx[i] += (a / d) * m;
            vy[i] += (c / d) * m;
        }
        return true;
    }
    function unglaze() {
        casement.touch = null;
        glass?.hide();
    }
    function glaze() {
        const { at: win, touch } = casement;
        if (!win || scene !== WRITING) return;
        if (!touch) {
            if (!cloud) warmUp();
            return;
        }
        const age = now() - touch.t;
        if (age > SPREAD && touch.next) {
            const { next } = touch;
            touch.next = null;
            touchPane(next);
        } else if (touch.back && age > SPREAD) unglaze();
        else glass.draw(win, { ...touch, P, dpr, age, t: clock });
    }

    /* ---------- breaking apart and coming together ---------- */
    function scatter() {
        unglaze();
        const cx = vw / 2,
            cy = (vh - 60) / 2,
            rx = vw * 0.5,
            ry = vh * 0.44;
        for (let i = 0; i < NA; i++)
            if (b[i] > 0.02) {
                const a =
                        Math.atan2((py[i] - cy) / ry, (px[i] - cx) / rx) +
                        0.9 * (random() - 0.25),
                    r = sqrt(random());
                sx[i] = cx + cos(a) * r * rx;
                sy[i] = cy + sin(a) * r * ry;
                wait[i] = random() * 0.16;
            }
        root.classList.add("loose");
        cloud = 1;
        globe.fly = null;
        clock0 = performance.now();
    }
    let clock0 = 0;
    function gather() {
        // lit dots take the new picture's lit cells; the rest fill what is left
        const lit = [],
            dark = [],
            from = [],
            idle = [];
        for (let c = 0; c < N; c++) (T[c] > 0 ? lit : dark).push(c);
        for (let i = 0; i < NA; i++) (b[i] > 0.02 ? from : idle).push(i);
        for (let i = lit.length - 1; i > 0; i--) {
            const j = floor(random() * (i + 1));
            [lit[i], lit[j]] = [lit[j], lit[i]];
        }
        const cells = lit.concat(dark),
            dots = from.concat(idle);
        for (let q = 0; q < NA; q++) {
            const i = dots[q],
                c = q < N ? cells[q] : NA;
            cell[i] = c;
            wait[i] = random() * 0.3;
            if (c === NA) continue;
            if (q >= from.length) {
                const o = from.length ? from[floor(random() * from.length)] : i;
                px[i] = q < lit.length ? px[o] : hx(c);
                py[i] = q < lit.length ? py[o] : hy(c);
                vx[i] = vy[i] = 0;
            }
        }
        cloud = 0;
        root.classList.remove("loose");
    }

    // A landmark's dots shoot out of its spot on the globe and settle from the ground up.
    // Every dot of the landmark starts at the spot on the globe and flies to its place.
    function erect([X, Y], [x0, y0, foot]) {
        if (cloud || busy) return;
        const top = max(8, foot);
        const { cw, tone, ch } = [...carved.values()].pop();
        for (let i = 0; i < NA; i++) {
            const c = cell[i];
            if (c >= N || !T[c]) continue;
            const x = c % W,
                y = floor(c / W),
                a = x - x0,
                e = y - y0;
            if (a < 0 || e < 0 || a >= cw || e >= ch || tone[e * cw + a] <= 0)
                continue;
            px[i] = (X + 0.5 + 6 * (random() - 0.5)) * P;
            py[i] = (Y + 0.5) * P;
            vx[i] = (x - X) * P * 3 * random();
            vy[i] = -200 * random();
            b[i] = 0;
            coral[i] = TC[c];
            wait[i] = (0.85 * max(0, foot - y)) / top + 0.22 * random();
        }
    }
    // Only the dots of the sculpture trade places; the window and the words stay put.
    function morph() {
        if (scene !== RAYCAST || cloud || busy) return;
        if (still.matches) {
            settle();
            return;
        }
        const inside = (c) => (narrow ? floor(c / W) > win.y1 : c % W < win.x0),
            lit = [],
            dark = [],
            from = [],
            idle = [];
        paint(0);
        for (let i = 0; i < N; i++) {
            if (inside(i)) (T[i] > 0 ? lit : dark).push(i);
        }
        for (let i = 0; i < NA; i++) {
            if (cell[i] < N && inside(cell[i]))
                (b[i] > 0.02 ? from : idle).push(i);
        }
        for (let i = lit.length - 1; i > 0; i--) {
            const j = floor(random() * (i + 1));
            [lit[i], lit[j]] = [lit[j], lit[i]];
        }
        const cells = lit.concat(dark),
            dots = from.concat(idle);
        for (let q = 0; q < cells.length; q++) {
            const i = dots[q],
                c = cells[q],
                f = random() * 6.3,
                sp = 300 + 1500 * random();
            cell[i] = c;
            wait[i] = 0;
            if (q >= from.length) {
                const o =
                    from.length && q < lit.length
                        ? from[floor(random() * from.length)]
                        : -1;
                px[i] = o < 0 ? hx(c) : px[o];
                py[i] = o < 0 ? hy(c) : py[o];
                vx[i] = vy[i] = 0;
            }
            if (q < lit.length || q < from.length) {
                vx[i] += cos(f) * sp;
                vy[i] += sin(f) * sp;
            }
        }
    }

    const GLYPH = "abcdefghikmnoprstuvwxyz";
    const heads = [...root.querySelectorAll("h1 span,h2")];
    heads.forEach((h) => {
        h.dataset.t = h.textContent;
        h.parentNode.closest("h1")?.setAttribute("aria-label", "Yen Cheng Lin");
        if (h.tagName === "H2") h.setAttribute("aria-label", h.textContent);
    });
    let mix = 0; // 0 = readable, 1 = every letter scrambled
    function letters() {
        for (const h of $(IDS[scene]).querySelectorAll("h1 span,h2")) {
            const s = h.dataset.t;
            let o = "";
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                o +=
                    c === " " ||
                    ((i + 0.5) / s.length > mix * 1.2 - 0.1 && mix < 1)
                        ? c
                        : c < "a"
                          ? GLYPH[floor(random() * 23)].toUpperCase()
                          : GLYPH[floor(random() * 23)];
            }
            if (h.textContent !== o) h.textContent = o;
        }
    }

    function show(n) {
        scene = n;
        IDS.forEach((id, i) => {
            $(id).hidden = i !== n;
        });
        root.querySelectorAll("#scenes a").forEach((a, i) =>
            i === n
                ? a.setAttribute("aria-current", "page")
                : a.removeAttribute("aria-current"),
        );
        if (n !== TRAVEL) pick(-1);
        if (n !== WORK) turn(0, true);
    }
    /* ---------- the command window ---------- */
    let hits = [],
        sel = 0;
    const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    // Each row gets its glyph again as a 14 x 14 dot icon.
    function badgeOf(k, id) {
        const m = plate(id),
            q = k.getContext("2d"),
            n = 14,
            z = SHAPE / n;
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) {
                let on = 0,
                    red = 0,
                    all = 0;
                for (let j = floor(y * z); j < (y + 1) * z; j += 2)
                    for (let i = floor(x * z); i < (x + 1) * z; i += 2) {
                        const v = m[j * SHAPE + i];
                        all++;
                        if (v) on++;
                        if (v === 2) red++;
                    }
                if (on < all * 0.5) continue;
                q.fillStyle = red * 2 > on ? "#f2a08c" : "#f1efe9";
                q.beginPath();
                q.arc(x * 4 + 2, y * 4 + 2, 1.75, 0, 7);
                q.fill();
            }
    }
    // The Actions menu, on the button or Cmd/Ctrl K.
    let act = 0;
    const ACTS = [
        () => $("open").click(),
        () => {
            const c = hits[sel],
                url = c ? c.href : "";
            navigator.clipboard?.writeText(url).then(
                () => toast("Link copied"),
                () => toast(url),
            );
            if (!navigator.clipboard) toast(url);
        },
        () => {
            if (!still.matches) {
                const id = glyph;
                glyph = "=";
                morph();
                setTimeout(() => {
                    if (glyph === "=") {
                        glyph = id;
                        morph();
                    }
                }, 420);
            }
        },
    ];
    function menu(on) {
        $("acts").hidden = !on;
        $("more").setAttribute("aria-expanded", on);
        $("win").classList.toggle("menu", on);
        if (on) {
            const { name, kind } = hits[sel];
            $("subject").textContent = name;
            $("sort").textContent = kind;
            $("win").style.setProperty("--menu", $("acts").offsetHeight + "px");
            act = shown()[0];
            lightAct();
        }
    }
    // The numbers of the actions on show: a phone leaves out the first, which has its own button.
    const shown = () =>
        [...$("acts").querySelectorAll("button")]
            .filter((e) => e.offsetParent)
            .map((e) => +e.dataset.a);
    const lightAct = () =>
        $("acts")
            .querySelectorAll("button")
            .forEach((e, i) => {
                if (i === act) e.setAttribute("aria-current", "true");
                else e.removeAttribute("aria-current");
            });
    let said = 0;
    function toast(s) {
        $("kind").textContent = s;
        clearTimeout(said);
        said = setTimeout(() => choose(sel), 1800);
    }
    on($("more"), "click", () => menu($("acts").hidden));
    on($("acts"), "click", (e) => {
        const q = e.target.closest("button");
        if (q) {
            menu(false);
            ACTS[+q.dataset.a]();
        }
    });
    on($("acts"), "pointermove", (e) => {
        const q = e.target.closest("button");
        if (q && act !== +q.dataset.a) {
            act = +q.dataset.a;
            lightAct();
        }
    });
    let closing = false; // this press closes the menu, so the row under it stays put
    on(window, "pointerdown", (e) => {
        closing = !$("acts").hidden && !e.target.closest?.("#acts,#more");
        if (closing) menu(false);
    });
    function search() {
        const s = $("ask").value.trim(),
            l = s.toLowerCase();
        let group = "";
        hits = CMDS.filter(
            (c) => !l || (c.name + " " + c.words).toLowerCase().includes(l),
        );
        word = s;
        $("cmds").innerHTML =
            hits
                .map((c, i) => {
                    const head =
                        c.group && c.group !== group
                            ? `<h3>${c.group}</h3>`
                            : "";
                    group = c.group;
                    return `${head}<a href="${esc(c.href)}" data-i="${i}"><canvas width="56" height="56"></canvas><span>${esc(c.name)}</span>${c.about ? `<i>${esc(c.about)}</i>` : ""}<small>${esc(c.note)}</small></a>`;
                })
                .join("") ||
            "<p>I haven’t made that one, so here it is in dots.</p>";
        $("cmds")
            .querySelectorAll("canvas")
            .forEach((k, i) => badgeOf(k, hits[i].glyph));
        $("count").textContent =
            hits.length === 1
                ? "1 result"
                : hits.length
                  ? hits.length + " results"
                  : "No results";
        menu(false);
        $("cmds").scrollTop = 0;
        choose(0);
    }
    function choose(i, follow) {
        sel = clamp(i, 0, max(0, hits.length - 1));
        const c = hits[sel];
        $("cmds")
            .querySelectorAll("a")
            .forEach((a, j) => {
                if (j === sel) {
                    a.setAttribute("aria-current", "true");
                    if (follow) {
                        if (!sel) $("cmds").scrollTop = 0;
                        else a.scrollIntoView({ block: "nearest" });
                    }
                } else a.removeAttribute("aria-current");
            });
        $("kind").textContent = c ? c.kind : "Not found";
        $("open").hidden = !c;
        if (c) {
            $("open").href = c.href;
            $("verb").textContent = $("act0").textContent = c.verb;
        }
        $("more").hidden = !c;
        const g2 = c ? c.glyph : "=" + word.slice(0, 40);
        if (g2 !== glyph) {
            glyph = g2;
            morph();
        }
    }
    on($("ask"), "input", search);
    on($("cmds"), "pointermove", (e) => {
        const a = e.target.closest("a");
        if (
            a &&
            e.pointerType === "mouse" &&
            +a.dataset.i !== sel &&
            (e.movementX || e.movementY)
        )
            choose(+a.dataset.i);
    });
    on($("cmds"), "click", (e) => {
        const a = e.target.closest("a");
        if (closing) e.preventDefault();
        else if (a && +a.dataset.i !== sel) {
            e.preventDefault();
            choose(+a.dataset.i);
        }
    }); // first tap shows it, second opens it
    on($("cmds"), "focusin", (e) => {
        const a = e.target.closest("a");
        if (a && a.matches(":focus-visible")) choose(+a.dataset.i);
    });
    function paletteKey(e) {
        // true when the key was for the window
        const ask = $("ask"),
            typing = document.activeElement === ask;
        if (e.isComposing) return true;
        if (!$("acts").hidden) {
            // the menu has the keys while it is open
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const all = shown(),
                    step = e.key === "ArrowDown" ? 1 : all.length - 1;
                act = all[(all.indexOf(act) + step) % all.length];
                lightAct();
                return true;
            }
            if (e.key === "Enter") {
                e.preventDefault();
                menu(false);
                ACTS[act]();
                return true;
            }
            if (e.key === "Escape") {
                menu(false);
                return true;
            }
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            choose(sel + (e.key === "ArrowDown" ? 1 : -1), true);
            return true;
        }
        if (e.key === "Enter" && typing) {
            if (hits.length) $("open").click();
            return true;
        }
        if (e.key === "Escape") {
            ask.value = "";
            search();
            return true;
        }
        if (typing) return !!ask.value || e.key.length === 1;
        if (e.key.length === 1 && e.key !== " ")
            ask.focus({ preventScroll: true });
        return false;
    }

    let timer = 0;
    function go(n) {
        n = (n + IDS.length) % IDS.length;
        if (n === scene && !cloud) return;
        onSection(IDS[n]);
        if (still.matches) {
            unglaze();
            mix = 0;
            show(n);
            letters();
            switchLattice();
            paint(0);
            snap();
            render();
            return;
        }
        if (!cloud) scatter();
        const spent = performance.now() - clock0;
        clearTimeout(timer);
        busy = 1;
        mix = 1;
        timer = setTimeout(
            () => {
                show(n);
                heads.forEach((h) => {
                    h.textContent = h.dataset.t;
                });
                switchLattice();
                paint(0);
                gather();
                busy = 0;
                if (n === RAYCAST && matchMedia("(pointer:fine)").matches)
                    $("ask").focus({ preventScroll: true });
            },
            max(0, 520 - spent),
        );
    }

    function step(dt) {
        const turn = dt * 0.22,
            R = narrow ? 34 : 62,
            cx = vw / 2,
            cy = (vh - 60) / 2,
            grip = 1 - Math.exp(-dt * 11),
            f = Math.exp(-dt * 9);
        const c1 = cos(turn),
            s1 = sin(turn);
        for (let i = 0; i < NA; i++) {
            const c = cell[i],
                goal = cloud || c >= N ? 0 : T[c];
            if (!cloud && c >= N) {
                if (b[i] > 0) b[i] = max(0, b[i] - dt * 3);
                continue;
            }
            if (!cloud && goal === 0 && b[i] < 0.02) {
                b[i] = 0;
                if (px[i] !== hx(c)) {
                    px[i] = hx(c);
                    py[i] = hy(c);
                    vx[i] = vy[i] = 0;
                }
                continue;
            }
            if (cloud && b[i] < 0.02) continue;
            if (wait[i] > 0) {
                wait[i] -= dt;
                if (!cloud) continue;
            }
            let tx, ty, k;
            if (cloud) {
                const x = (sx[i] - cx) / vw,
                    y = (sy[i] - cy) / vh;
                sx[i] = cx + (x * c1 - y * s1) * vw;
                sy[i] = cy + (x * s1 + y * c1) * vh;
                tx = sx[i];
                ty = sy[i];
                k = 60;
            } else {
                tx = hx(c);
                ty = hy(c);
                k = 95;
                b[i] += (goal - b[i]) * min(1, grip * 2.6);
                if (hypot(px[i] - tx, py[i] - ty) < P * 14 || goal === 0)
                    coral[i] = goal ? TC[c] : coral[i];
            }
            let ax = (tx - px[i]) * k,
                ay = (ty - py[i]) * k;
            const dx = px[i] - ptr.x,
                dy = py[i] - ptr.y,
                q = dx * dx + dy * dy;
            if (q < R * R && scene !== WRITING) {
                const d = sqrt(q) + 0.01,
                    m = (1 - d / R) * 5200;
                ax += (dx / d) * m;
                ay += (dy / d) * m;
            }
            vx[i] = (vx[i] + ax * dt) * f;
            vy[i] = (vy[i] + ay * dt) * f;
            px[i] += vx[i] * dt;
            py[i] += vy[i] * dt;
        }
    }
    function render() {
        glaze();
        if (gl) {
            if (!at) return;
            let n = 0;
            for (let i = 0; i < NA; i++)
                if (b[i] > 0.06) {
                    sheet[n++] = px[i] * dpr;
                    sheet[n++] = py[i] * dpr;
                    sheet[n++] = min(1.45, b[i]);
                    sheet[n++] = coral[i];
                }
            gl.viewport(0, 0, cv.width, cv.height);
            gl.uniform3f(at.u, cv.width, cv.height, P * dpr);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.bufferData(
                gl.ARRAY_BUFFER,
                sheet.subarray(0, n),
                gl.DYNAMIC_DRAW,
            );
            gl.drawArrays(gl.POINTS, 0, n / 4);
            return;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "#0a0a0a";
        ctx.fillRect(0, 0, cv.width, cv.height);
        const h = DS / 2;
        for (let i = 0; i < NA; i++)
            if (b[i] > 0.06)
                ctx.drawImage(
                    dots,
                    min(10, round(b[i] * 10)) * DS,
                    coral[i] * DS,
                    DS,
                    DS,
                    px[i] * dpr - h,
                    py[i] * dpr - h,
                    DS,
                    DS,
                );
    }

    let last = 0;
    function advance(dt) {
        clock += dt;
        tick += dt;
        if (lap.q !== lap.to && !lap.drag)
            lap.q =
                lap.to > lap.q
                    ? min(lap.to, lap.q + dt / 1.1)
                    : max(lap.to, lap.q - dt / 1.1);
        if (tick > (lap.q % 1 ? 1 / 30 : 1 / 15)) {
            const d = min(0.1, tick);
            tick = 0;
            if (!cloud) {
                paint(d);
                if (globe.fly) {
                    erect(...globe.fly);
                    globe.fly = null;
                }
            }
            if (mix > 0) {
                if (!cloud && !busy) mix = max(0, mix - 0.09);
                letters();
            }
        }
        step(dt);
        render();
    }
    function frame(now) {
        if (signal.aborted) return;
        const dt = min(0.034, (now - last) / 1000 || 0.016);
        last = now;
        if (!still.matches) advance(dt);
        requestAnimationFrame(frame);
    }

    /* ---------- input ---------- */
    function pick(i) {
        globe.pick = i;
        globe.up = -1;
        root.querySelectorAll("#places button").forEach((e, j) =>
            e.setAttribute("aria-pressed", j === i),
        );
        if (i >= 0) {
            const p = PLACES[i],
                from = p[3] || HOME,
                a = vec(...from),
                z = vec(p[1], p[2]),
                m = [0, 1, 2].map((k) => a[k] + z[k]);
            let lon = (Math.atan2(m[0], m[2]) / PI) * 180;
            const lat = (Math.atan2(m[1], hypot(m[0], m[2])) / PI) * 180;
            lon += 360 * round((globe.lon - lon) / 360);
            globe.tl = lon;
            globe.tt = clamp(lat * 0.8, -40, 45);
            if (!narrow) {
                globe.tl = p[1] + 360 * round((globe.lon - p[1]) / 360);
                globe.tt = clamp(p[2] * 0.7, -40, 45);
            } else if (LANDMARKS[p[0]]) {
                const d = ((from[0] - p[1] + 540) % 360) - 180;
                globe.tl =
                    p[1] +
                    clamp(d * 0.4, -16, 16) +
                    360 * round((globe.lon - p[1]) / 360);
                globe.tt = clamp(p[2] + 24, -20, 62);
            }
        } // on a phone the place sits low on the globe, so its landmark has room to rise
        if (still.matches && scene === TRAVEL) {
            globe.lon = globe.tl;
            globe.lat = globe.tt;
            settle();
        }
    }
    function turn(to, now) {
        if (to && !lap.to) lap.t0 = clock + (now || still.matches ? -4.5 : 1);
        lap.to = to;
        if (now) lap.q = to;
        const was = top0;
        root.classList.toggle("turned", !!to); // on a phone the list folds up to make room
        if (scene === WORK) measure();
        lap.shift = now || scene !== WORK ? 0 : was - top0;
        $("turn").setAttribute("aria-pressed", !!to);
        $("turn").textContent = to ? "Turn it back" : "Turn my laptop around";
        if (still.matches && scene === WORK) {
            lap.q = to;
            settle();
        }
    }
    on($("turn"), "click", () => turn(1 - lap.to));
    root.querySelectorAll("#portfolio li:not(.more) a").forEach((a, i) => {
        const open = () => {
            if (lap.to) {
                lap.t0 = clock - i * TURN - 2.5;
                if (still.matches) {
                    lap.t0 -= 3;
                    settle();
                }
            }
        };
        on(a, "pointerenter", (e) => {
            if (e.pointerType === "mouse") open();
        });
        on(a, "focus", open);
    }); // point at a project and the laptop opens it
    root.querySelectorAll("#jobs a").forEach((a, i) => {
        const lead = () => {
            trail.on = i;
            if (still.matches && scene === ABOUT) settle();
        };
        on(a, "pointerenter", lead);
        on(a, "focus", lead);
    });
    function settle() {
        paint(0);
        snap();
        render();
    }
    on($("places"), "click", (e) => {
        const q = e.target.closest("button");
        if (q) {
            const i = +q.id.slice(6);
            pick(globe.pick === i ? -1 : i);
        }
    });
    on($("places"), "pointerover", (e) => {
        const q = e.target.closest("button");
        if (q && e.pointerType === "mouse") {
            const i = +q.id.slice(6);
            if (globe.pick < 0) {
                globe.tl =
                    PLACES[i][1] +
                    360 * round((globe.lon - PLACES[i][1]) / 360);
                globe.tt = clamp(PLACES[i][2] * 0.8, -40, 45);
                globe.rest = 2.5;
            }
        }
    });

    let down = null,
        hold = 0;
    const onPin = (e) => {
        let best = -1,
            near = e.pointerType === "mouse" ? 13 : 24;
        if (scene === TRAVEL && globe.pick < 0 && !cloud)
            globe.pins.forEach((p, i) => {
                const d = p
                    ? hypot(
                          (p[0] + 0.5) * P - e.clientX,
                          (p[1] + 0.5) * P - e.clientY,
                      )
                    : 99;
                if (d < near) {
                    near = d;
                    best = i;
                }
            });
        return best;
    };
    const onLap = ({ clientX: x, clientY: y }) => {
        if (x < lap.x || x > lap.x + lap.w || y < lap.y) return false;
        if (!lap.edge) return true;
        const [[x0, y0], [x1, y1]] = lap.edge, // beside the screen it is narrower than at the front
            half = x0 + (x1 - x0) * clamp((y - y0) / (y1 - y0));
        return abs(x - (lap.x + lap.w / 2)) < half + 4 - (lap.x + lap.w / 2);
    };
    on(cv, "pointerdown", (e) => {
        if (e.button) return;
        if (!$("acts").hidden) {
            menu(false); // a tap beside the menu only closes it
            return;
        }
        try {
            cv.setPointerCapture(e.pointerId);
        } catch {}
        ptr.x = e.clientX;
        ptr.y = e.clientY;
        down = {
            x: e.clientX,
            y: e.clientY,
            lx: e.clientX,
            ly: e.clientY,
            moved: false,
            globe:
                scene === TRAVEL &&
                hypot(e.clientX - globe.cx, e.clientY - globe.cy) < globe.r,
            lap: scene === WORK && !cloud && onLap(e),
            q: lap.q,
            pin: onPin(e),
            pane: onPane(e),
        };
        hold = setTimeout(() => {
            if (
                down &&
                !down.moved &&
                !down.pane && // a slow tap on the window is still a tap
                !still.matches &&
                !busy
            ) {
                held = true;
                mix = 1;
                scatter();
            }
        }, 230);
    });
    on(window, "pointermove", (e) => {
        if (!down && e.pointerType !== "mouse") return; // a finger on a link must not dent the picture
        ptr.x = e.clientX;
        ptr.y = e.clientY;
        if (!down) {
            cv.dataset.at =
                (scene === WORK && onLap(e)) || onPin(e) >= 0 || onPane(e)
                    ? "lap"
                    : scene === TRAVEL &&
                        hypot(e.clientX - globe.cx, e.clientY - globe.cy) <
                            globe.r
                      ? "globe"
                      : e.clientX < vw / 2
                        ? "back"
                        : "next";
            return;
        }
        if (hypot(e.clientX - down.x, e.clientY - down.y) > 9)
            down.moved = true;
        if (down.moved && down.globe && !held) {
            if (globe.pick >= 0) pick(-1);
            globe.drag = true;
            globe.tl -= ((e.clientX - down.lx) / globe.r) * 60;
            globe.tt = clamp(
                globe.tt + ((e.clientY - down.ly) / globe.r) * 60,
                -60,
                60,
            );
            if (still.matches) {
                globe.lon = globe.tl;
                globe.lat = globe.tt;
                settle();
            }
        }
        if (down.moved && down.lap && !held && !still.matches) {
            lap.drag = true;
            lap.q = clamp(
                down.q +
                    ((down.q > 0.5 ? -1 : 1) * abs(e.clientX - down.x)) /
                        (lap.w * 0.8),
            );
        }
        down.lx = e.clientX;
        down.ly = e.clientY;
    });
    function release(e) {
        clearTimeout(hold);
        if (!down) return;
        const d = down,
            dx = e.clientX - d.x;
        down = null;
        if (lap.drag) {
            lap.drag = false;
            turn(
                e.type === "pointercancel"
                    ? round(d.q)
                    : abs(lap.q - d.q) > 0.18
                      ? 1 - round(d.q)
                      : round(d.q),
            );
        } else if (d.lap && !d.moved && !held && e.type !== "pointercancel")
            turn(1 - lap.to);
        else if (globe.drag) {
            globe.drag = false;
            globe.rest = 3;
        } else if (e.type === "pointercancel") {
            if (held) go(scene);
        } else if (!held && !d.moved && d.pin >= 0) pick(d.pin);
        else if (
            d.pane &&
            hypot(dx, e.clientY - d.y) < 30 && // a finger slips a little
            touchPane(e)
        ) {
            // the window answered
        } else if (held || !d.moved) go(scene + (e.clientX < vw / 2 ? -1 : 1));
        else if (
            e.pointerType !== "mouse" &&
            abs(dx) > 50 &&
            abs(dx) > abs(e.clientY - d.y)
        )
            go(scene + (dx < 0 ? 1 : -1));
        held = false;
        if (e.pointerType !== "mouse") ptr.x = ptr.y = -9999;
    }
    on(window, "pointerup", release);
    on(window, "pointercancel", release);
    on(document.documentElement, "pointerleave", () => {
        ptr.x = ptr.y = -9999;
    });
    // A box that scrolls lies over the dots; a sideways swipe or a tap beside its own controls still turns the page.
    function pages(box, own, live = () => true) {
        let from = null;
        on(box, "pointerdown", (e) => {
            from = live()
                ? { x: e.clientX, y: e.clientY, top: box.scrollTop }
                : null;
        });
        on(box, "pointercancel", () => {
            from = null;
        });
        on(box, "pointerup", (e) => {
            const a = from;
            from = null;
            if (
                !a ||
                e.button ||
                abs(box.scrollTop - a.top) > 3 ||
                e.offsetX > box.clientWidth
            )
                return;
            const dx = e.clientX - a.x,
                dy = e.clientY - a.y;
            if (hypot(dx, dy) < 30 && onPane(e) && touchPane(e)) return;
            if (hypot(dx, dy) < 9) {
                if (!e.target.closest(own))
                    go(scene + (e.clientX < vw / 2 ? -1 : 1));
            } else if (
                e.pointerType !== "mouse" &&
                abs(dx) > 50 &&
                abs(dx) > abs(dy)
            )
                go(scene + (dx < 0 ? 1 : -1));
        });
    }
    IDS.forEach((id) =>
        pages($(id), "a,button,.win,#shows", () =>
            $(id).classList.contains("long"),
        ),
    );
    {
        const list = $("shows");
        pages(list, ".ticket");
        const fade = () => {
            list.classList.toggle(
                "end",
                list.scrollTop + list.clientHeight > list.scrollHeight - 4,
            );
            list.classList.toggle("start", list.scrollTop < 4);
        };
        on(list, "scroll", fade, { passive: true });
        // the list has no height until its page is on show
        const watch = new ResizeObserver(fade);
        watch.observe(list);
        signal.addEventListener("abort", () => watch.disconnect());
    }
    let wheelAt = 0;
    on(
        window,
        "wheel",
        (e) => {
            if (
                e.ctrlKey ||
                e.target.closest?.(".win,#shows") ||
                $(IDS[scene]).classList.contains("long")
            )
                return;
            const n = performance.now();
            if (abs(e.deltaY) + abs(e.deltaX) < 12 || n - wheelAt < 1100)
                return;
            wheelAt = n;
            go(scene + (e.deltaY + e.deltaX > 0 ? 1 : -1));
        },
        { passive: true },
    );
    on(window, "keydown", (e) => {
        if (
            scene === RAYCAST &&
            !busy &&
            hits.length &&
            (e.metaKey || e.ctrlKey) &&
            e.key.toLowerCase() === "k"
        ) {
            e.preventDefault();
            menu($("acts").hidden);
            return;
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (scene === RAYCAST && !busy && paletteKey(e)) return;
        if (
            $("shows").contains(document.activeElement) &&
            /Up|Down/.test(e.key)
        )
            return;
        const d = {
            ArrowRight: 1,
            ArrowDown: 1,
            PageDown: 1,
            ArrowLeft: -1,
            ArrowUp: -1,
            PageUp: -1,
        }[e.key];
        if (d) {
            e.preventDefault();
            go(scene + d);
        }
    });
    on($("scenes"), "click", (e) => {
        const a = e.target.closest("a");
        if (a && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            go(IDS.indexOf(a.dataset.section));
        }
    });
    let rs = 0,
        ruler = 0;
    const refit = () => {
        clearTimeout(rs);
        rs = setTimeout(() => {
            if (root.clientWidth !== vw || root.clientHeight !== vh) {
                size();
                render();
            }
        }, 120);
    };
    on(window, "resize", refit);
    // The page's box and the words in it can change without a resize event: a toolbar slides in, a font arrives, a list fills up.
    const fit = new ResizeObserver((all) => {
        if (all.some((e) => e.target === root)) refit();
        cancelAnimationFrame(ruler);
        ruler = requestAnimationFrame(() => {
            if (cloud) return; // the page is measured when its dots land
            measure();
            if (still.matches) settle();
        });
    });
    fit.observe(root);
    root.querySelectorAll("section,section>*,#cmds").forEach((e) =>
        fit.observe(e),
    );
    signal.addEventListener("abort", () => {
        fit.disconnect();
        cancelAnimationFrame(ruler);
    });

    search();
    show(max(0, IDS.indexOf(initial)));
    size();
    render();
    document.fonts
        .load(`700 20px ${family}`)
        .catch(() => {})
        .then(() => document.fonts.ready)
        .then(() => {
            if (signal.aborted) return;
            plates.clear();
            measure();
            if (still.matches) settle();
        });
    on(still, "change", () => {
        size();
        render();
    });
    requestAnimationFrame(frame);
    return () => {
        stop.abort();
        glass?.drop();
        clearTimeout(timer);
        clearTimeout(hold);
        clearTimeout(rs);
        clearTimeout(said);
    };
}
