// Art style tests: the same two frames (Jump, Land) drawn six ways.
// Run: node storyboard/styles.mjs   ->   writes storyboard/styles.html

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 640;
const H = 360;
const f = (v) => +v.toFixed(1);
let uid = 0;

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pts = (list) => list.map((p) => `${f(p[0])},${f(p[1])}`).join(" ");
const poly = (list) => "M" + list.map((p) => `${f(p[0])},${f(p[1])}`).join(" L") + " Z";
const at = (cls, extra = "") => `${cls ? ` class="${cls}"` : ""}${extra ? ` ${extra}` : ""}`;
const pl = (list, cls = "", extra = "") => `<polyline points="${pts(list)}"${at(cls, extra)}/>`;
const pg = (list, cls = "", extra = "") => `<polygon points="${pts(list)}"${at(cls, extra)}/>`;
const ln = (x1, y1, x2, y2, cls = "", extra = "") =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"${at(cls, extra)}/>`;
const rect = (x, y, w, h, rx = 0, cls = "", extra = "") =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${rx ? ` rx="${rx}"` : ""}${at(cls, extra)}/>`;
const circ = (x, y, r, cls = "", extra = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"${at(cls, extra)}/>`;
const path = (d, cls = "", extra = "") => `<path d="${d}"${at(cls, extra)}/>`;
const sw = (w, inner) => `<g stroke-width="${w}">${inner}</g>`;
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function clipTo(d, inner) {
  const id = `c${uid++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
}

/** Dot shading. a and b are grey levels at each end of the gradient: 1 is white, 0 is black. */
function tone(clipD, { x1 = 0, y1 = 0, x2 = 0, y2 = 360, a = 0.6, b = a } = {}) {
  const id = `t${uid++}`;
  const g = (v) => {
    const c = Math.round(v * 255);
    return `rgb(${c},${c},${c})`;
  };
  return (
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${g(a)}"/><stop offset="1" stop-color="${g(b)}"/></linearGradient>` +
    clipTo(
      clipD,
      `<g filter="url(#halftone)"><rect width="${W}" height="${H}" fill="url(#softdots)" stroke="none"/><rect width="${W}" height="${H}" fill="url(#${id})" opacity="0.5" stroke="none"/></g>`,
    )
  );
}

/** Parallel pen lines inside a shape. bbox keeps the line count down. */
function hatch(clipD, [bx, by, bw, bh], { angle = 45, gap = 4, w = 0.8, seed = 1, jitter = 0.3, breaks = 0 } = {}) {
  const R = rng(seed * 97 + 13);
  const rad = Math.hypot(bw, bh) / 2 + 2;
  let d = "";
  for (let o = -rad; o <= rad; o += gap * (1 + (R() - 0.5) * 2 * jitter)) {
    if (!breaks) {
      d += `M${f(-rad)},${f(o)}H${f(rad)}`;
      continue;
    }
    let x = -rad + R() * 20;
    while (x < rad) {
      const x2 = Math.min(rad, x + 10 + R() * 54);
      d += `M${f(x)},${f(o)}H${f(x2)}`;
      x = x2 + (3 + R() * 26) * breaks * 2;
    }
  }
  return clipTo(clipD, `<path d="${d}" transform="translate(${f(bx + bw / 2)} ${f(by + bh / 2)}) rotate(${angle})" stroke-width="${w}"/>`);
}

/** Focus lines: thin wedges that point at a centre. */
function wedges(cx, cy, { n = 80, r0 = 20, r1 = 470, seed = 1, sx = 1.35, wMin = 0.3, wMax = 2.2 } = {}) {
  const R = rng(seed);
  let d = "";
  const P = (r, a) => `${f(cx + Math.cos(a) * r * sx)},${f(cy + Math.sin(a) * r)}`;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const ri = r0 * (1 + R() * 2.2) + R() * R() * 120;
    const hw = ((wMin + R() * (wMax - wMin)) * Math.PI) / 180;
    d += `M${P(ri, a)}L${P(r1, a - hw)}L${P(r1, a + hw)}Z`;
  }
  return d;
}

function star(cx, cy, rIn, rOut, n, sy = 1, seed = 1) {
  const R = rng(seed);
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = (i % 2 ? rIn : rOut) * (0.85 + R() * 0.3);
    p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy]);
  }
  return poly(p);
}

// ---------- characters ----------

const HAIR_FRONT =
  "M-1.1,-0.12 C-1.34,-1.08 -0.56,-1.52 0.05,-1.33 C0.72,-1.56 1.34,-0.98 1.1,-0.12 C0.88,-0.56 0.46,-0.72 0.1,-0.58 C-0.3,-0.42 -0.76,-0.58 -1.1,-0.12 Z";
const HAIR_BACK =
  "M-1.12,0.45 C-1.4,-1.08 -0.56,-1.5 0.05,-1.33 C0.72,-1.56 1.4,-1.02 1.12,0.45 C0.75,1.02 -0.75,1.02 -1.12,0.45 Z";
const TUFTS = "M-0.55,-1.2 L-0.7,-1.62 L-0.3,-1.3 M0.0,-1.3 L0.08,-1.7 L0.3,-1.3 M0.55,-1.2 L0.86,-1.52 L0.8,-1.05";

function head(x, y, r, view = "plain", rot = 0, w = 2.4) {
  const solid = view.startsWith("solid");
  let s = `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${r})" stroke-width="${+(w / r).toFixed(3)}">`;
  s += `<circle r="1" class="${solid ? "ki" : "pf"}"/>`;
  if (view.endsWith("front")) {
    s += path(HAIR_FRONT, solid ? "ki" : "k");
    const g = solid ? "kp" : "pf";
    s += `<rect x="-0.8" y="-0.26" width="0.66" height="0.5" rx="0.14" class="${g}"/><rect x="0.14" y="-0.26" width="0.66" height="0.5" rx="0.14" class="${g}"/>`;
    if (!solid) s += path("M-0.14,-0.06 L0.14,-0.06 M-0.8,-0.08 L-1,-0.16 M0.8,-0.08 L1,-0.16");
    s += `<circle cx="-0.47" cy="0" r="0.08" class="ki"/><circle cx="0.47" cy="0" r="0.08" class="ki"/>`;
    s += path("M-0.2,0.56 Q0,0.68 0.2,0.56", "", solid ? `style="stroke:var(--p)" stroke-width="0.09"` : "");
  } else if (view.endsWith("back")) {
    s += path(HAIR_BACK, solid ? "ki" : "k") + path(TUFTS, "", solid ? `stroke-width="0.2"` : "");
  }
  return s + "</g>";
}

function fig(j, o = {}) {
  const w = o.w ?? 2.4;
  const r = o.r ?? 12;
  const lines = [[j.head, j.sh, j.hip]];
  for (const k of ["la", "ra", "ll", "rl"]) if (j[k]) lines.push([k[1] === "a" ? j.sh : j.hip, ...j[k]]);
  if (o.feet !== false) {
    for (const leg of [j.ll, j.rl]) {
      if (!leg) continue;
      const ft = leg[leg.length - 1];
      const dir = ft[0] < j.hip[0] ? -1 : 1;
      lines.push([ft, [ft[0] + dir * r * 0.55, ft[1]]]);
    }
  }
  const body = lines.map((l) => pl(l)).join("");
  let s = "";
  if (o.halo) {
    s += `<g style="stroke:var(--p)" stroke-width="${w + o.halo * 2}">${body}</g>`;
    s += circ(j.head[0], j.head[1], r * 1.2 + o.halo, "kp");
  }
  return s + sw(w, body) + head(j.head[0], j.head[1], r, o.view ?? "plain", o.rot ?? 0, w);
}

function pack(x, y, rot = 0, s = 1, w = 2.4) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${s})" stroke-width="${+(w / s).toFixed(3)}">
    ${rect(-29, 2, 9, 22, 3, "pf")}${rect(-20, -24, 40, 52, 9, "pf")}${path("M-20,-10 Q0,-22 20,-10")}
    ${rect(-23, -42, 46, 15, 7.5, "pf")}${path("M-12,-42 L-12,-27 M12,-42 L12,-27")}
    ${rect(-12, 2, 24, 18, 4)}${path("M-5,-4 L5,-4 M0,-10 L0,-4 M20,-8 q11,8 4,30")}
  </g>`;
}

function packSolid(x, y, rot = 0, s = 1) {
  const edge = `style="stroke:var(--p);stroke-width:2.5"`;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${s})">
    ${rect(-29, 2, 9, 22, 3, "", `style="fill:var(--i);stroke:var(--p);stroke-width:2.5"`)}
    ${rect(-20, -24, 40, 52, 9, "", `style="fill:var(--i);stroke:var(--p);stroke-width:2.5"`)}
    ${rect(-23, -42, 46, 15, 7.5, "", `style="fill:var(--i);stroke:var(--p);stroke-width:2.5"`)}
    ${rect(-12, 2, 24, 18, 4, "kp")}${path("M-20,-10 Q0,-22 20,-10 M-12,-42 L-12,-27 M12,-42 L12,-27", "", edge)}
  </g>`;
}

/** Anonymous crew: head and shoulders. */
function bust(x, y, s) {
  const d =
    `M${f(x - 13 * s)},${f(y + 34 * s)} C${f(x - 13 * s)},${f(y + 13 * s)} ${f(x - 6 * s)},${f(y + 9 * s)} ${f(x)},${f(y + 9 * s)} ` +
    `C${f(x + 6 * s)},${f(y + 9 * s)} ${f(x + 13 * s)},${f(y + 13 * s)} ${f(x + 13 * s)},${f(y + 34 * s)} Z ` +
    `M${f(x + 7.5 * s)},${f(y)} A${f(7.5 * s)},${f(7.5 * s)} 0 1 0 ${f(x - 7.5 * s)},${f(y)} A${f(7.5 * s)},${f(7.5 * s)} 0 1 0 ${f(x + 7.5 * s)},${f(y)} Z`;
  return { d, box: [x - 14 * s, y - 8 * s, 28 * s, 43 * s] };
}

// ---------- geometry shared by every style ----------

const WIN = [[56, 28], [584, 28], [622, 206], [18, 206]];
const WIN_D = poly(WIN);
const CEIL_D = poly([[0, 0], [640, 0], [584, 28], [56, 28]]);
const LWALL_D = poly([[0, 0], [56, 28], [18, 206], [0, 214]]);
const RWALL_D = poly([[640, 0], [584, 28], [622, 206], [640, 214]]);
const FLOOR_D = poly([[0, 214], [18, 206], [622, 206], [640, 214], [640, 360], [0, 360]]);
const LC = [[0, 236], [72, 226], [72, 298], [0, 318]];
const RC = [[640, 236], [568, 226], [568, 298], [640, 318]];
const HELM_D = "M128,238 Q320,214 512,238 L512,262 Q320,238 128,262 Z";
const HELM_FACE_D = "M128,250 Q320,226 512,250 L512,262 Q320,238 128,262 Z";
const STRUTS = [[[228, 28], [236, 28], [218, 206], [210, 206]], [[404, 28], [412, 28], [430, 206], [422, 206]]];
const CREW = [[100, 232, 1.25], [540, 232, 1.25], [214, 252, 0.95], [426, 252, 0.95]];
const CAP = { head: [320, 214], sh: [320, 232], hip: [320, 288], la: [[303, 252], [311, 272]], ra: [[338, 238], [357, 218]], ll: [[305, 331]], rl: [[335, 331]] };
const VP = [320, 116];

const MTN = [[0, 150], [48, 112], [94, 138], [150, 70], [202, 122], [252, 96], [312, 140], [372, 84], [432, 132], [482, 112], [540, 146], [600, 104], [640, 128]];
const MTN_D = poly([...MTN, [640, 215], [0, 215]]);
const PEAKS = [1, 3, 5, 7, 9, 11];
const SKY_D = poly([[0, 0], [640, 0], [640, 200], [0, 200]]);
const HILL_LINE = "M0,182 Q120,152 240,178 T480,172 T640,162";
const HILL_D = HILL_LINE + " L640,360 L0,360 Z";
const LAKE_D = "M96,206 C110,192 250,188 300,198 C330,206 300,220 240,222 C170,224 86,222 96,206 Z";
const TRAIL_L = "M120,360 C210,304 330,286 392,258 C424,244 470,232 540,222";
const TRAIL_R = "M500,360 C468,316 486,286 516,264 C536,250 560,240 590,232";
const TRAIL_D = TRAIL_L + " L590,232 C560,240 536,250 516,264 C486,286 468,316 500,360 Z";
const PINES = [[40, 232, 44], [66, 240, 34], [18, 244, 30], [600, 230, 42], [626, 240, 30]];
const SUN = [526, 58, 20];
const SIGN = [[530, 192], [562, 192], [570, 199], [562, 206], [530, 206]];
const ME = { head: [246, 316], sh: [264, 317], hip: [326, 320], la: [[258, 298], [240, 288]], ra: [[276, 338], [262, 350]], ll: [[350, 306], [374, 312]], rl: [[352, 332], [378, 338]] };
const H1 = { head: [432, 202], sh: [432, 214], hip: [432, 248], la: [[420, 208], [413, 190]], ra: [[441, 230], [447, 240]], ll: [[425, 278]], rl: [[440, 278]] };
const H2 = { head: [482, 195], sh: [482, 208], hip: [482, 246], la: [[473, 226], [467, 238]], ra: [[494, 202], [502, 184]], ll: [[475, 280]], rl: [[490, 280]] };
const HAT = "M469,190 H495 M474,190 Q482,176 490,190";

function pinePts(x, y, h) {
  const w = h * 0.36;
  return [[x, y - h], [x - w * 0.5, y - h * 0.62], [x - w * 0.2, y - h * 0.62], [x - w * 0.8, y - h * 0.3], [x - w * 0.3, y - h * 0.3], [x - w, y], [x + w, y], [x + w * 0.3, y - h * 0.3], [x + w * 0.8, y - h * 0.3], [x + w * 0.2, y - h * 0.62], [x + w * 0.5, y - h * 0.62]];
}

/** Shaded face of each peak. side 1 is the right face, -1 the left. */
function facets(side) {
  return PEAKS.map((i) => {
    const p = MTN[i];
    const v = MTN[i + side];
    const h = v[1] - p[1];
    return poly([p, v, [p[0] + (v[0] - p[0]) * 0.35, v[1] + 12], [p[0] - 3 * side, p[1] + h * 0.62], [p[0] + 7 * side, p[1] + h * 0.34]]);
  });
}

function snowCaps() {
  return PEAKS.map((i) => {
    const p = MTN[i];
    const L = MTN[i - 1];
    const R = MTN[i + 1];
    const a = lerp(p, L, 0.42);
    const b = lerp(p, R, 0.42);
    return poly([p, a, [p[0] - 5, p[1] + (a[1] - p[1]) * 0.6], [p[0] + 1, (a[1] + b[1]) / 2 + 2], [p[0] + 6, p[1] + (b[1] - p[1]) * 0.6], b]);
  });
}

const RIPPLES = "M130,204 h40 M190,210 h56 M150,214 h28 M236,202 h34";
const WAVES = "M405,186 q-4,-5 -2,-10 M399,192 q-7,-7 -4,-16 M510,180 q4,-5 2,-10 M516,186 q7,-7 4,-16";

function hikers(o) {
  let s = "";
  s += sw(o.w, rect(423, 213, 18, 28, 5, o.packCls)) + fig(H1, { r: 8.5, w: o.w, halo: o.halo, view: o.view });
  s += sw(o.w, ln(447, 240, 451, 278));
  s += sw(o.w, rect(473, 207, 18, 30, 5, o.packCls)) + fig(H2, { r: 9, w: o.w, halo: o.halo, view: o.view });
  s += sw(o.w, path(HAT) + ln(467, 238, 463, 280));
  return s;
}

// ---------- 0 and 2: line drawing, with optional pen hatching ----------

function lineJump(o) {
  const R = rng(21);
  let streaks = "";
  for (let i = 0; i < (o.hatch ? 420 : 120); i++) {
    const a = R() * Math.PI * 2;
    const r1 = 14 + Math.pow(R(), 0.7) * 250;
    const len = 10 + r1 * (0.25 + R() * 0.55);
    streaks += `M${f(VP[0] + Math.cos(a) * r1 * 1.35)},${f(VP[1] + Math.sin(a) * r1)}L${f(VP[0] + Math.cos(a) * (r1 + len) * 1.35)},${f(VP[1] + Math.sin(a) * (r1 + len))}`;
  }
  let s = "";
  if (o.hatch) {
    s += hatch(CEIL_D, [0, 0, 640, 28], { angle: 90, gap: 3.2, w: 0.7, seed: 2 });
    s += hatch(LWALL_D, [0, 0, 56, 214], { angle: 78, gap: 3, w: 0.7, seed: 3 });
    s += hatch(RWALL_D, [584, 0, 56, 214], { angle: 102, gap: 3, w: 0.7, seed: 4 });
    s += hatch(FLOOR_D, [0, 206, 640, 154], { angle: 0, gap: 4.6, w: 0.7, seed: 5, breaks: 0.35 });
  }
  s += clipTo(WIN_D, path(streaks, "", `stroke-width="${o.hatch ? 0.6 : 1.4}"`));
  s += sw(o.w, ln(56, 28, 0, 0) + ln(584, 28, 640, 0) + ln(18, 206, 0, 214) + ln(622, 206, 640, 214) + path(WIN_D) + ln(232, 28, 214, 206) + ln(408, 28, 426, 206));
  s += sw(o.w, pg(LC, "pf") + pg(RC, "pf") + rect(12, 244, 44, 22, 2) + rect(584, 244, 44, 22, 2));
  s += sw(o.thin, path("M18,252 h30 M18,258 h20 M590,252 h30 M590,258 h18"));
  if (o.hatch) {
    s += hatch(poly(LC), [0, 226, 72, 92], { angle: 45, gap: 3, w: 0.6, seed: 6 }) + hatch(poly(RC), [568, 226, 72, 92], { angle: 135, gap: 3, w: 0.6, seed: 7 });
    s += sw(o.w, rect(12, 244, 44, 22, 2, "pf") + rect(584, 244, 44, 22, 2, "pf"));
  }
  for (const [x, y, k] of CREW.slice(0, 2)) {
    const b = bust(x, y, k);
    s += sw(o.thin, path(b.d, "pf")) + (o.hatch ? hatch(b.d, b.box, { angle: 50, gap: 2.2, w: 0.6, seed: x }) : "");
  }
  s += sw(o.w, path(HELM_D, "pf") + path("M188,236 v18 M320,227 v18 M452,236 v18"));
  if (o.hatch) s += hatch(HELM_FACE_D, [128, 226, 384, 36], { angle: 90, gap: 2.4, w: 0.6, seed: 8 });
  for (const [x, y, k] of CREW.slice(2)) {
    const b = bust(x, y, k);
    s += sw(o.thin, path(b.d, "pf")) + (o.hatch ? hatch(b.d, b.box, { angle: 50, gap: 2.2, w: 0.6, seed: x }) : "");
  }
  s += sw(o.w, `<ellipse cx="320" cy="334" rx="96" ry="13" class="pf"/>` + path("M206,342 Q320,366 434,342"));
  s += fig(CAP, { view: "back", r: 12.5, w: o.w });
  return { art: s };
}

function lineLand(o) {
  let s = "";
  if (o.hatch) s += hatch(SKY_D, [0, 0, 640, 150], { angle: 0, gap: 6, w: 0.6, seed: 11, breaks: 0.45 });
  s += sw(o.w, circ(...SUN, "pf") + path(MTN_D, "pf", `style="stroke:none"`) + pl(MTN));
  if (o.hatch) for (const [i, d] of facets(1).entries()) s += hatch(d, [0, 60, 640, 160], { angle: 62, gap: 2.4, w: 0.6, seed: 20 + i });
  else s += sw(o.thin, pl([[132, 92], [142, 100], [150, 90], [160, 100], [170, 92]]) + pl([[354, 104], [364, 112], [372, 102], [382, 112], [392, 106]]));
  s += path(HILL_D, "pf", `style="stroke:none"`) + sw(o.w, path(HILL_LINE));
  if (o.hatch) {
    s += hatch(HILL_D, [0, 150, 640, 90], { angle: 14, gap: 7, w: 0.55, seed: 31, breaks: 0.7 });
    const R = rng(5);
    let ticks = "";
    for (let i = 0; i < 90; i++) {
      const x = R() * 640;
      const y = 236 + R() * 124;
      ticks += `M${f(x - 3)},${f(y - 4)}L${f(x)},${f(y)}L${f(x + 3)},${f(y - 5)}`;
    }
    s += sw(0.7, path(ticks));
  }
  s += sw(o.w, path(LAKE_D, "pf"));
  s += o.hatch ? hatch(LAKE_D, [90, 190, 240, 34], { angle: 0, gap: 2.6, w: 0.6, seed: 41, breaks: 0.3 }) : sw(o.thin, path(RIPPLES));
  for (const [x, y, h] of PINES) {
    const p = pinePts(x, y, h);
    s += sw(o.thin, pg(p, "pf")) + (o.hatch ? hatch(poly(p), [x - h * 0.4, y - h, h * 0.8, h], { angle: 90, gap: 1.7, w: 0.6, seed: x }) : "");
  }
  s += path(TRAIL_D, "pf", `style="stroke:none"`) + sw(o.w, path(TRAIL_L) + path(TRAIL_R));
  if (o.hatch) {
    const R = rng(9);
    let dots = "";
    for (let i = 0; i < 160; i++) dots += circ(120 + R() * 420, 226 + R() * 134, 0.7, "ki");
    s += clipTo(TRAIL_D, dots);
  }
  s += sw(o.w, ln(544, 190, 544, 230) + pg(SIGN, "pf"));
  s += hikers({ w: o.w, packCls: "pf" }) + sw(o.thin, path(WAVES));
  s += fig(ME, { view: "front", r: 13, rot: -90, feet: false, w: o.w }) + pack(298, 288, 6, 0.95, o.w);
  s += sw(o.thin, path("M226,290 h8 M230,286 v8 M244,276 h8 M248,272 v8 M262,286 h8 M266,282 v8 M370,296 l12,-6 M376,326 l14,2 M222,330 l-12,6"));
  return { art: s };
}

// ---------- 1: ink and tone ----------

function toneJump() {
  let s = "";
  s += tone(CEIL_D, { a: 0.5 });
  s += tone(LWALL_D, { x1: 0, y1: 0, x2: 56, y2: 0, a: 0.3, b: 0.72 });
  s += tone(RWALL_D, { x1: 640, y1: 0, x2: 584, y2: 0, a: 0.3, b: 0.72 });
  s += tone(FLOOR_D, { y1: 206, y2: 360, a: 0.98, b: 0.34 });
  s += path(WIN_D, "ki") + clipTo(WIN_D, path(wedges(VP[0], VP[1], { n: 130, r0: 7, seed: 4, wMax: 2.6 }), "kp"));
  s += sw(3.4, path(WIN_D) + ln(56, 28, 0, 0) + ln(584, 28, 640, 0) + ln(18, 206, 0, 214) + ln(622, 206, 640, 214));
  s += sw(2, STRUTS.map((p) => pg(p, "pf")).join(""));
  s += sw(3, pg(LC, "pf") + pg(RC, "pf")) + rect(12, 244, 44, 22, 2, "ki") + rect(584, 244, 44, 22, 2, "ki");
  s += `<g style="stroke:var(--p)" stroke-width="1.6">${path("M18,252 h30 M18,258 h20 M590,252 h30 M590,258 h18")}</g>`;
  const crew = ([x, y, k]) => path(bust(x, y, k).d, "", `style="fill:var(--i);stroke:var(--p);stroke-width:3"`);
  s += CREW.slice(0, 2).map(crew).join("");
  s += sw(3, path(HELM_D, "pf")) + path(HELM_FACE_D, "ki");
  s += CREW.slice(2).map(crew).join("");
  s += sw(3, `<ellipse cx="320" cy="334" rx="96" ry="13" class="pf"/>`) + pg([[304, 331], [336, 331], [354, 360], [286, 360]], "ki");
  s += fig(CAP, { view: "back", r: 12.5, w: 3.6, halo: 2.6 });
  return { art: s };
}

function toneLand() {
  let s = "";
  s += tone(SKY_D, { y1: 0, y2: 150, a: 0.42, b: 1 });
  s += sw(2.6, circ(...SUN, "pf")) + path(MTN_D, "pf", `style="stroke:none"`);
  s += facets(1).map((d) => path(d, "ki")).join("") + sw(3.2, pl(MTN));
  s += path(HILL_D, "pf", `style="stroke:none"`) + tone(HILL_D, { y1: 170, y2: 360, a: 0.9, b: 0.5 }) + sw(3, path(HILL_LINE));
  s += sw(2.4, path(LAKE_D, "pf")) + path("M146,199 L196,196 L170,214 Z M224,197 L268,200 L242,216 Z", "ki") + sw(1.4, path(RIPPLES));
  for (const [x, y, h] of PINES) s += pg(pinePts(x, y, h), "", `style="fill:var(--i);stroke:var(--p);stroke-width:2.4"`);
  s += path(TRAIL_D, "pf", `style="stroke:none"`) + sw(2.6, path(TRAIL_L) + path(TRAIL_R));
  s += sw(2.4, ln(544, 190, 544, 230) + pg(SIGN, "pf"));
  s += hikers({ w: 2.4, halo: 1.6, packCls: "ki" }) + sw(1.5, path(WAVES));
  s += sw(2.6, path(star(304, 320, 62, 96, 13, 0.5, 3), "pf"));
  s += fig(ME, { view: "front", r: 13, rot: -90, feet: false, w: 3.6, halo: 2 }) + pack(298, 288, 6, 0.95, 3.2);
  const text = `<text x="78" y="300" class="kata" transform="rotate(-10 78 300)">ドサッ</text>`;
  return { art: s, text };
}

// ---------- 3: brush ink ----------

function brushJump() {
  let s = "";
  s += clipTo(WIN_D, path(wedges(VP[0], VP[1], { n: 30, r0: 34, seed: 9, wMin: 1.2, wMax: 4.6 }), "ki"));
  s += sw(5.5, path(WIN_D));
  s += sw(4.5, path("M0,238 L70,228 L70,300 M640,238 L570,228 L570,300"));
  s += sw(6.5, path("M128,246 Q320,222 512,246"));
  for (const [x, y, k] of CREW) s += circ(x, y, 7.5 * k, "ki") + `<ellipse cx="${x}" cy="${f(y + 26 * k)}" rx="${f(10 * k)}" ry="${f(15 * k)}" class="ki"/>`;
  s += sw(4.5, `<ellipse cx="320" cy="334" rx="96" ry="13" stroke-dasharray="330 60"/>`);
  s += fig(CAP, { view: "back", r: 12.5, w: 5.5 });
  s += rect(588, 318, 24, 24, 3, "ki");
  return { art: s, text: `<text x="600" y="335" text-anchor="middle" class="seal">AX</text>` };
}

function brushLand() {
  let s = "";
  s += sw(6, `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="23" stroke-dasharray="122 24" transform="rotate(-70 ${SUN[0]} ${SUN[1]})"/>`);
  s += facets(1).map((d) => path(d, "ki")).join("") + sw(5, pl(MTN));
  s += sw(4.2, path(HILL_LINE)) + sw(3, path("M112,204 H292 M134,212 H262 M156,219 H232"));
  for (const [x, y, h] of PINES) {
    const w = h * 0.36;
    s += sw(3.6, pl([[x, y - h], [x - w * 0.5, y - h * 0.62], [x + w * 0.5, y - h * 0.5], [x - w * 0.8, y - h * 0.26], [x + w * 0.8, y - h * 0.14], [x - w, y]]));
  }
  s += sw(5.5, path(TRAIL_L)) + sw(4, path(TRAIL_R));
  s += hikers({ w: 3.4, packCls: "ki" });
  s += fig(ME, { view: "front", r: 13, rot: -90, feet: false, w: 5.2 }) + pack(298, 288, 6, 0.95, 4.2);
  s += sw(4, path("M372,296 l16,-9 M380,326 l18,3 M222,332 l-16,8 M214,300 l-14,-8"));
  return { art: s };
}

// ---------- 4: linocut (white carved out of black) ----------

function linoJump() {
  let s = "";
  s += hatch(CEIL_D, [0, 0, 640, 28], { angle: 90, gap: 6, w: 1.5, seed: 2 });
  s += hatch(LWALL_D, [0, 0, 56, 214], { angle: 80, gap: 7, w: 1.5, seed: 3 }) + hatch(RWALL_D, [584, 0, 56, 214], { angle: 100, gap: 7, w: 1.5, seed: 4 });
  s += hatch(FLOOR_D, [0, 206, 640, 154], { angle: 0, gap: 7.5, w: 1.7, seed: 5, breaks: 0.5 });
  s += clipTo(WIN_D, path(wedges(VP[0], VP[1], { n: 64, r0: 16, seed: 6, wMin: 0.6, wMax: 3.2 }), "ki"));
  s += sw(3.6, path(WIN_D) + ln(232, 28, 214, 206) + ln(408, 28, 426, 206) + ln(56, 28, 0, 0) + ln(584, 28, 640, 0));
  s += sw(3, pg(LC, "pf") + pg(RC, "pf")) + rect(12, 244, 44, 22, 2, "ki") + rect(584, 244, 44, 22, 2, "ki");
  for (const [x, y, k] of CREW.slice(0, 2)) {
    const b = bust(x, y, k);
    s += sw(2.4, path(b.d, "pf")) + hatch(b.d, b.box, { angle: 50, gap: 3.6, w: 1.2, seed: x });
  }
  s += sw(3, path(HELM_D, "pf") + path("M188,236 v18 M320,227 v18 M452,236 v18"));
  for (const [x, y, k] of CREW.slice(2)) {
    const b = bust(x, y, k);
    s += sw(2.4, path(b.d, "pf")) + hatch(b.d, b.box, { angle: 50, gap: 3.6, w: 1.2, seed: x });
  }
  s += sw(3, `<ellipse cx="320" cy="334" rx="96" ry="13" class="pf"/>`);
  s += fig(CAP, { view: "back", r: 12.5, w: 3.6, halo: 2.4 });
  return { art: s, bg: "ink" };
}

function linoLand() {
  let s = "";
  s += hatch(SKY_D, [0, 0, 640, 150], { angle: 0, gap: 6.5, w: 1.7, seed: 11, breaks: 0.4 });
  s += circ(SUN[0], SUN[1], 29, "kp") + circ(...SUN, "ki");
  s += sw(3.2, path(MTN_D, "pf", `style="stroke:none"`)) + facets(-1).map((d) => path(d, "ki")).join("") + sw(3.2, pl(MTN));
  s += path(HILL_D, "pf", `style="stroke:none"`) + hatch(HILL_D, [0, 150, 640, 210], { angle: 12, gap: 9, w: 1.4, seed: 31, breaks: 0.6 }) + sw(3, path(HILL_LINE));
  s += path(LAKE_D, "ki") + `<g style="stroke:var(--p)" stroke-width="2">${path(RIPPLES)}</g>`;
  for (const [x, y, h] of PINES) s += sw(2.2, pg(pinePts(x, y, h), "pf"));
  s += path(TRAIL_D, "pf", `style="stroke:none"`) + sw(3, path(TRAIL_L) + path(TRAIL_R));
  s += sw(2.4, ln(544, 190, 544, 230) + pg(SIGN, "pf"));
  s += hikers({ w: 2.6, halo: 1.6, packCls: "ki" }) + sw(1.6, path(WAVES));
  s += fig(ME, { view: "front", r: 13, rot: -90, feet: false, w: 3.6, halo: 2 }) + pack(298, 288, 6, 0.95, 3.2);
  s += sw(2.6, path("M372,296 l16,-9 M380,326 l18,3 M222,332 l-16,8 M214,300 l-14,-8 M226,290 h8 M230,286 v8 M246,276 h8 M250,272 v8"));
  return { art: s, bg: "ink" };
}

// ---------- 5: cut paper (flat shapes, no outlines) ----------

const EDGE = `style="fill:var(--i);stroke:var(--p);stroke-width:2.5"`;

function paperJump() {
  let s = "";
  s += path(WIN_D, "ki") + clipTo(WIN_D, path(wedges(VP[0], VP[1], { n: 46, r0: 18, seed: 12, wMin: 0.8, wMax: 4.2 }), "kp"));
  s += STRUTS.map((p) => pg(p, "kp")).join("");
  s += path(FLOOR_D, "ki") + pg(LC, "kp") + pg(RC, "kp") + rect(12, 244, 44, 22, 2, "ki") + rect(584, 244, 44, 22, 2, "ki");
  s += CREW.slice(0, 2).map(([x, y, k]) => path(bust(x, y, k).d, "", EDGE)).join("");
  s += path(HELM_D, "kp");
  s += CREW.slice(2).map(([x, y, k]) => path(bust(x, y, k).d, "", EDGE)).join("");
  s += `<ellipse cx="320" cy="334" rx="96" ry="13" class="kp"/>`;
  s += fig(CAP, { view: "solid-back", r: 13, w: 7, halo: 2.4 });
  return { art: s };
}

function paperLand() {
  let s = "";
  s += circ(...SUN, "ki") + path(MTN_D, "ki") + snowCaps().map((d) => path(d, "kp")).join("");
  s += path(HILL_D, "kp") + path(LAKE_D, "ki") + rect(128, 202, 44, 3, 1.5, "kp") + rect(188, 208, 60, 3, 1.5, "kp") + rect(150, 214, 30, 3, 1.5, "kp");
  s += path("M0,238 Q160,224 320,240 T640,228 L640,360 L0,360 Z", "ki");
  for (const [x, y, h] of PINES) s += pg(pinePts(x, y, h), "", EDGE);
  s += path(TRAIL_D, "kp");
  s += rect(541, 190, 6, 42, 0, "", EDGE) + pg(SIGN, "", EDGE);
  s += hikers({ w: 4.6, halo: 1.8, packCls: "ki", view: "solid" });
  s += path(star(304, 322, 70, 100, 11, 0.42, 5), "ki") + path(star(304, 322, 54, 80, 11, 0.42, 5), "kp");
  s += fig(ME, { view: "solid-front", r: 13, rot: -90, feet: false, w: 7, halo: 2.4 }) + packSolid(298, 288, 6, 0.95);
  return { art: s };
}

// ---------- page ----------

const styles = [
  {
    tag: "Now",
    name: "Storyboard line",
    desc: "What you have. Even line, no shading. Here to compare against.",
    good: "Clear and cheap to draw.",
    hard: "Flat. Nothing says manga.",
    filter: "wobble",
    jump: lineJump({ w: 2.4, thin: 1.5, hatch: false }),
    land: lineLand({ w: 2.4, thin: 1.5, hatch: false }),
  },
  {
    tag: "Manga 1",
    name: "Ink and tone",
    desc: "Solid blacks, dot shading, focus lines, a halo around figures. The graphic, high-contrast end.",
    good: "Drama. The jump and the backpack hit land hard.",
    hard: "Every shot needs a light source decided. Dots can shimmer when things move.",
    filter: "wobble",
    jump: toneJump(),
    land: toneLand(),
  },
  {
    tag: "Manga 2",
    name: "Fine pen",
    desc: "Thin even lines. Shade is built from hatching. Lots of small marks. Quiet and patient.",
    good: "The desk and the vista. Rewards a long look.",
    hard: "Gets muddy at phone size. Hatching flickers if redrawn each frame.",
    filter: "fine",
    jump: lineJump({ w: 1.2, thin: 0.8, hatch: true }),
    land: lineLand({ w: 1.2, thin: 0.8, hatch: true }),
  },
  {
    tag: "Manga 3",
    name: "Brush ink",
    desc: "A few thick brush strokes and a lot of empty paper. Detail is left out on purpose.",
    good: "Fastest to animate. Most its own thing.",
    hard: "Small things vanish: the screen, the glasses, the crew.",
    filter: "brush",
    jump: brushJump(),
    land: brushLand(),
  },
  {
    tag: "Wildcard",
    name: "Linocut",
    desc: "White carved out of black, like a block print.",
    good: "Striking. Could double as the dark mode version.",
    hard: "Heavy. Your white text pages would feel far away from it.",
    filter: "rough",
    jump: linoJump(),
    land: linoLand(),
  },
  {
    tag: "Wildcard",
    name: "Cut paper",
    desc: "Flat black and white shapes, no outlines. Closest to the flat figures in the game we started from.",
    good: "Layers slide past each other well, so camera moves get real depth.",
    hard: "You become a silhouette. Glasses only read up close.",
    filter: "",
    jump: paperJump(),
    land: paperLand(),
  },
];

const frame = (st, key, label) => {
  const p = st[key];
  const inv = p.bg === "ink";
  return `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${st.name}: ${label}" style="--i:${inv ? "#fff" : "#242422"};--p:${inv ? "#1b1b1a" : "#fff"}">
      <rect width="${W}" height="${H}" style="fill:var(--p)"/>
      <g class="ink"${st.filter ? ` filter="url(#${st.filter})"` : ""}>${p.art}</g>${p.text ?? ""}
    </svg><figcaption>${label}</figcaption></figure>`;
};

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Art style tests</title>
<style>
  :root { --paper: #fff; --ink: #242422; --muted: #696963; --rule: #deded8; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  main { width: min(1280px, calc(100% - 2 * clamp(16px, 4vw, 48px))); margin: 0 auto; padding: clamp(28px, 5vw, 56px) 0 80px; }
  h1 { margin: 0; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 30px; font-weight: 400; letter-spacing: -0.03em; line-height: 1.1; }
  .lede { margin: 10px 0 0; max-width: 640px; color: var(--muted); font-size: 16px; }
  .style { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 24px; padding: 28px 0; border-top: 1px solid var(--rule); margin-top: 28px; }
  .style + .style { margin-top: 0; }
  .tag { margin: 0 0 6px; font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  h2 { margin: 0 0 8px; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 23px; font-weight: 400; letter-spacing: -0.02em; line-height: 1.15; }
  .about p { margin: 0 0 10px; font-size: 15px; }
  .about .k { display: block; font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  .frames { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  figure { margin: 0; }
  svg { display: block; width: 100%; height: auto; border: 1.5px solid var(--ink); }
  figcaption { padding-top: 6px; font-family: "Helvetica Neue", Arial, sans-serif; font-size: 12px; color: var(--muted); }
  .ink { fill: none; stroke: var(--i); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .ink .pf { fill: var(--p); }
  .ink .k { fill: var(--i); }
  .ink .ki { fill: var(--i); stroke: none; }
  .ink .kp { fill: var(--p); stroke: none; }
  .kata { font: 900 58px "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif; fill: #242422; stroke: #fff; stroke-width: 7; paint-order: stroke; stroke-linejoin: round; }
  .seal { font: 700 11px "Helvetica Neue", Arial, sans-serif; fill: #fff; letter-spacing: 0.04em; }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
  @media (max-width: 860px) { .style { grid-template-columns: 1fr; gap: 14px; } }
  @media (max-width: 560px) { .frames { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<svg class="defs" aria-hidden="true">
  <defs>
    <filter id="wobble" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="fine" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="rough" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="2" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="brush" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.035 0.3" numOctaves="2" seed="8" result="s"/>
      <feColorMatrix in="s" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -11 7.6" result="gaps"/>
      <feComposite in="d" in2="gaps" operator="in"/>
    </filter>
    <filter id="halftone" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope="14" intercept="-6.5"/><feFuncG type="linear" slope="14" intercept="-6.5"/><feFuncB type="linear" slope="14" intercept="-6.5"/>
      </feComponentTransfer>
      <feColorMatrix type="matrix" values="0 0 0 0 0.141  0 0 0 0 0.141  0 0 0 0 0.133  -1 0 0 0 1"/>
    </filter>
    <radialGradient id="dotg" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
    <pattern id="softdots" width="5.2" height="5.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5.2" height="5.2" fill="url(#dotg)"/></pattern>
  </defs>
</svg>
<main>
  <h1>Art style tests</h1>
  <p class="lede">The same two frames drawn six ways. Black and white only. You stay a stick figure with glasses and hair in every one. These are code-drawn sketches of each direction, not finished art.</p>
${styles
  .map(
    (st) => `  <section class="style">
    <div class="about">
      <p class="tag">${st.tag}</p>
      <h2>${st.name}</h2>
      <p>${st.desc}</p>
      <p><span class="k">Good at</span>${st.good}</p>
      <p><span class="k">Hard part</span>${st.hard}</p>
    </div>
    <div class="frames">${frame(st, "jump", "Jump")}${frame(st, "land", "Land")}</div>
  </section>`,
  )
  .join("\n")}
</main>
</body>
</html>
`;

const out = join(dirname(fileURLToPath(import.meta.url)), "styles.html");
writeFileSync(out, html);
console.log(`wrote ${out} (${styles.length} styles, ${Math.round(html.length / 1024)} KB)`);
