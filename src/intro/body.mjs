// One body for every scene. What the old figure lacked:
//   - limbs of fixed length that start at the shoulders and hips, so a pose cannot break the proportions
//   - hands with a palm, fingers and a thumb
//   - one head (the portrait's hair and glasses) drawn from the front, from behind and from above
// The planning sheet for it is src/intro/figure-sheet.mjs.

import { ribbon, outlined, haloed, bend, bendR } from "./figures.mjs";

const f = (v) => +v.toFixed(3);
const rad = (d) => (d * Math.PI) / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};
const turn = (v, deg) => [v[0] * Math.cos(rad(deg)) - v[1] * Math.sin(rad(deg)), v[0] * Math.sin(rad(deg)) + v[1] * Math.cos(rad(deg))];
const path = (d, cls = "", extra = "") => `<path d="${d}"${cls ? ` class="${cls}"` : ""}${extra ? ` ${extra}` : ""}/>`;
const seg = (...p) => "M" + p.map((q) => `${f(q[0])},${f(q[1])}`).join(" L");
/** Which way a limb points: 0 is down the page, 90 right, 180 up, -90 left. */
const dir = (deg) => [Math.sin(rad(deg)), Math.cos(rad(deg))];
/** The rotate() angle that turns "along x" onto a direction. */
const svgDeg = (v) => (Math.atan2(v[1], v[0]) * 180) / Math.PI;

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

// ---------- head ----------
// Drawn in units of the head's radius, centred on the middle of the skull. The top of the hair (three tufts,
// as on the portrait) is the same line from the front and from behind.

const CROWN =
  "M-0.93,0.14 Q-1.04,-0.2 -0.96,-0.5 L-1.1,-0.62 Q-0.96,-0.66 -0.9,-0.76 L-1.06,-0.94 Q-0.88,-0.9 -0.76,-0.96 Q-0.5,-1.22 -0.14,-1.27 L-0.04,-1.48 Q0.08,-1.3 0.22,-1.28 Q0.58,-1.24 0.8,-0.98 L1.04,-1.08 Q0.94,-0.9 0.95,-0.76 L1.1,-0.56 Q0.98,-0.52 0.98,-0.4 Q1.03,-0.1 0.93,0.14";
const FRINGE =
  " Q0.9,-0.1 0.84,-0.32 L0.7,-0.12 L0.56,-0.5 L0.4,-0.16 L0.22,-0.56 L0.04,-0.2 L-0.16,-0.58 L-0.36,-0.2 L-0.54,-0.5 L-0.7,-0.14 L-0.84,-0.32 Q-0.9,-0.1 -0.93,0.14 Z";
const NAPE =
  " Q0.9,0.36 0.7,0.46 L0.6,0.66 L0.48,0.52 L0.36,0.74 L0.23,0.58 L0.1,0.8 L-0.03,0.6 L-0.16,0.78 L-0.28,0.56 L-0.4,0.72 L-0.5,0.5 L-0.62,0.62 L-0.7,0.46 Q-0.9,0.36 -0.93,0.14 Z";
const EARS = "M-0.86,0 C-1.07,-0.1 -1.1,0.36 -0.84,0.43 Z M0.86,0 C1.07,-0.1 1.1,0.36 0.84,0.43 Z";
const FACE =
  "M-0.82,-0.2 C-0.86,0.35 -0.62,0.86 -0.2,1.08 C-0.08,1.14 0.08,1.14 0.2,1.08 C0.62,0.86 0.86,0.35 0.82,-0.2 C0.8,-0.9 0.4,-1.1 0,-1.1 C-0.4,-1.1 -0.8,-0.9 -0.82,-0.2 Z";
// white lines on the black hair: locks falling from the crown
const LOCKS_BACK =
  "M-0.5,-0.36 Q-0.58,-0.08 -0.52,0.22 M-0.2,-0.3 Q-0.25,0.08 -0.17,0.44 M0.18,-0.34 Q0.25,0.06 0.14,0.46 M0.5,-0.38 Q0.59,-0.1 0.5,0.24 M-0.78,-0.46 Q-0.84,-0.3 -0.82,-0.14 M0.78,-0.48 Q0.85,-0.32 0.83,-0.14";
const LOCKS_FRONT = "M0.56,-0.5 q-0.04,-0.1 0,-0.2 M0.22,-0.56 q-0.05,-0.1 -0.02,-0.21 M-0.16,-0.58 q-0.06,-0.1 -0.05,-0.21 M-0.54,-0.5 q-0.08,-0.09 -0.09,-0.2";

/** A row of short white dashes across the hair: the shine, as on the portrait. */
function shine(n, x0, x1, yAt, lean = 0.12) {
  const lens = [0.12, 0.2, 0.09, 0.16, 0.24, 0.1, 0.18];
  let d = "";
  for (let i = 0; i < n; i++) {
    if (i % 5 === 3) continue;
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    const y = yAt(x);
    const h = lens[i % lens.length] / 2;
    const dx = x * lean * h * 2;
    d += `M${f(x - dx)},${f(y - h)} Q${f(x + 0.036)},${f(y)} ${f(x + dx)},${f(y + h)} Q${f(x - 0.036)},${f(y)} ${f(x - dx)},${f(y - h)} Z `;
  }
  return path(d, "kp");
}

const open = (c, r, tilt, lw) => `<g transform="translate(${f(c[0])} ${f(c[1])}) rotate(${f(tilt)}) scale(${f(r)})" stroke-width="${f(lw / r)}">`;

/** The head from behind. Hair over the skull, cut short: it stops in a jagged line at the nape, and the ears show. */
export function headBack(c, r, tilt = 0, lw = 1.7) {
  let s = open(c, r, tilt, lw);
  s += path(CROWN + NAPE, "ki") + path(EARS, "pf");
  s += shine(13, -0.62, 0.62, (x) => -0.86 + 0.24 * x * x);
  s += path(LOCKS_BACK, "pl", `stroke-width="${f(Math.max(0.035, 0.75 / r))}"`);
  return s + "</g>";
}

function roundPoly(pts, radii) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = add(p, mul(norm(sub(pts[(i + n - 1) % n], p)), radii[i]));
    const b = add(p, mul(norm(sub(pts[(i + 1) % n], p)), radii[i]));
    d += `${i ? "L" : "M"}${f(a[0])},${f(a[1])} Q${f(p[0])},${f(p[1])} ${f(b[0])},${f(b[1])} `;
  }
  return d + "Z";
}
// wellington frames: flat on top, narrower and rounder at the bottom
const FRAMES =
  roundPoly([[-0.84, -0.1], [-0.1, -0.08], [-0.17, 0.42], [-0.75, 0.42]], [0.06, 0.06, 0.17, 0.17]) +
  " " +
  roundPoly([[0.1, -0.08], [0.84, -0.1], [0.75, 0.42], [0.17, 0.42]], [0.06, 0.06, 0.17, 0.17]);
const MOUTHS = {
  smile: path("M-0.2,0.74 Q0.02,0.86 0.22,0.72"),
  flat: path("M-0.14,0.78 L0.16,0.77"),
  o: `<ellipse cx="0.02" cy="0.8" rx="0.14" ry="0.18" class="ki"/>`,
};

/** The head from the front, at the size of the small figure: the portrait's hair and glasses, a plain face. */
export function headFront(c, r, tilt = 0, o = {}) {
  const lw = o.lw ?? 1.7;
  const shock = o.mouth === "o";
  let s = open(c, r, tilt, lw);
  s += path(EARS, "pf") + path(FACE, "pf");
  s += `<ellipse cx="-0.46" cy="0.17" rx="0.06" ry="${shock ? 0.06 : 0.09}" class="ki"/><ellipse cx="0.46" cy="0.17" rx="0.06" ry="${shock ? 0.06 : 0.09}" class="ki"/>`;
  const thinW = `stroke-width="${f(Math.max(0.05, (lw * 0.6) / r))}"`;
  s += path(`M0.02,0.4 L-0.07,0.58 L0.03,0.6 M-0.7,${shock ? "-0.3 l0.24,-0.05" : "-0.24 l0.26,0.03"} M0.7,${shock ? "-0.3 l-0.24,-0.05" : "-0.24 l-0.26,0.03"}`, "", thinW);
  s += MOUTHS[o.mouth ?? "smile"];
  s += path(CROWN + FRINGE, "ki") + shine(13, -0.62, 0.62, (x) => -0.9 + 0.2 * x * x) + path(LOCKS_FRONT, "pl", `stroke-width="${f(Math.max(0.035, 0.7 / r))}"`);
  const fw = Math.max(0.085, (lw * 1.05) / r);
  s += path(FRAMES + " M-0.1,0.02 C-0.04,-0.05 0.04,-0.05 0.1,0.02 M-0.84,-0.04 L-0.95,-0.08 M0.84,-0.04 L0.95,-0.08", "", `stroke-width="${f(fw)}"`);
  return s + "</g>";
}

/**
 * The head from straight above, face towards the top of the page and tipped forward over the desk.
 * R is half its width. Locks swirl out from the crown; the fringe and the top of the glasses show at the front.
 */
export function headTop(c, R, rot = 0, lw = 2.1) {
  let s = open(c, R, rot, lw);
  // ears, then the glasses: only the top of the frame shows past the fringe
  s += `<ellipse cx="-0.98" cy="0.1" rx="0.15" ry="0.2" class="pf"/><ellipse cx="0.98" cy="0.1" rx="0.15" ry="0.2" class="pf"/>`;
  s += path("M-0.7,-1.07 Q0,-1.15 0.7,-1.07", "", `stroke-width="0.085"`) + path("M-0.7,-1.07 L-0.8,-0.86 M0.7,-1.07 L0.8,-0.86", "", `stroke-width="0.05"`);
  const hair =
    "M-1,0.15 C-1.03,-0.4 -0.87,-0.8 -0.64,-0.98 L-0.7,-1.17 L-0.49,-1.05 L-0.4,-1.27 L-0.22,-1.08 L-0.07,-1.31 L0.08,-1.08 L0.25,-1.28 L0.37,-1.05 L0.59,-1.18 L0.62,-0.98 " +
    "C0.87,-0.8 1.03,-0.4 1,0.15 C0.98,0.74 0.62,1.17 0.04,1.2 L-0.02,1.3 L-0.1,1.19 C-0.64,1.14 -0.98,0.72 -1,0.15 Z";
  s += path(hair, "ki");
  // locks: curved lines out from the crown, which sits towards the back
  const crown = [0.06, 0.34];
  let d = "";
  for (const [deg, len, bow] of [[-172, 0.86, 0.2], [-140, 1.0, 0.22], [-108, 1.26, 0.2], [-78, 1.3, 0.18], [-48, 1.08, 0.2], [-14, 0.8, 0.2], [24, 0.62, 0.18], [70, 0.56, 0.16], [118, 0.58, 0.16], [156, 0.68, 0.18]]) {
    const u = [Math.cos(rad(deg)), Math.sin(rad(deg))];
    const n = [-u[1], u[0]];
    const a = add(crown, mul(u, 0.15));
    const b = add(crown, mul(u, len * 0.8));
    const m = add(lerp(a, b, 0.5), mul(n, bow * len * 0.5));
    d += `M${f(a[0])},${f(a[1])} Q${f(m[0])},${f(m[1])} ${f(b[0])},${f(b[1])} `;
  }
  s += path(d + `M${f(crown[0] + 0.09)},${f(crown[1] - 0.02)} q-0.1,-0.08 -0.16,0.02 q-0.02,0.1 0.08,0.1`, "pl", `stroke-width="0.036"`);
  // shine: dashes across the front of the crown
  let sh = "";
  for (let i = 0; i < 11; i++) {
    if (i === 4 || i === 8) continue;
    const a = rad(-158 + i * 13.6);
    const h = [0.07, 0.11, 0.05, 0.09, 0.12, 0.06][i % 6];
    const u = [Math.cos(a), Math.sin(a)];
    const p = add(crown, mul(u, 0.96 - Math.abs(i - 5) * 0.022));
    const q = add(p, mul(u, -h * 2));
    const n = [-u[1] * 0.034, u[0] * 0.034];
    const mid = lerp(p, q, 0.5);
    sh += `M${f(p[0])},${f(p[1])} Q${f(mid[0] + n[0])},${f(mid[1] + n[1])} ${f(q[0])},${f(q[1])} Q${f(mid[0] - n[0])},${f(mid[1] - n[1])} ${f(p[0])},${f(p[1])} Z `;
  }
  s += path(sh, "kp");
  return s + "</g>";
}

// ---------- hands ----------
// A hand is drawn with the wrist at 0,0 and the fingers along x, in units of its own length. The thumb is on
// the side where y is below zero; "flip" puts it on the other side.

const KNUCKLE = 0.48;
const FINGERS = [[-0.2, 0.9], [-0.068, 1], [0.068, 0.94], [0.2, 0.8]]; // where each finger starts across the hand, and how far it reaches

function handShapes(kind, s) {
  const P = (list) => list.map(([x, y]) => [x * s, y * s]);
  const Rr = (list) => list.map((v) => v * s);
  const finger = ([y, reach], deg) => {
    const a = rad(deg);
    const len = reach - KNUCKLE;
    return ribbon(P([[KNUCKLE - 0.05, y], [KNUCKLE + Math.cos(a) * len, y + Math.sin(a) * len]]), Rr([0.066, 0.052]), 4);
  };
  const palm = ribbon(P([[0.05, 0], [0.3, 0], [0.5, 0]]), Rr([0.19, 0.26, 0.275]), 5, "end");
  const fist = ribbon(P([[0.05, 0], [0.28, 0], [0.46, 0]]), Rr([0.19, 0.27, 0.235]), 5);
  const thumb = (pts, radii = [0.082, 0.072, 0.058]) => ribbon(P(pts), Rr(radii), 5);
  const line = (d) => d.replace(/-?\d*\.?\d+/g, (v) => f(+v * s));
  switch (kind) {
    case "flat":
      return { ds: [palm, ...FINGERS.map((fg, i) => finger(fg, [-6, -2, 2, 7][i])), thumb([[0.18, -0.2], [0.36, -0.38], [0.52, -0.47]])] };
    case "splay":
      return { ds: [palm, ...FINGERS.map((fg, i) => finger(fg, [-25, -8, 7, 23][i])), thumb([[0.18, -0.2], [0.32, -0.4], [0.4, -0.55]])] };
    case "fist":
      // the thumb lies along the near edge of the fist, drawn over it with its own line
      return { ds: [fist], top: [thumb([[0.22, -0.2], [0.42, -0.27], [0.6, -0.2]], [0.075, 0.072, 0.06])], lines: line("M0.5,-0.06 L0.67,-0.05 M0.52,0.05 L0.69,0.05 M0.5,0.15 L0.65,0.13") };
    case "point":
      return {
        ds: [fist, ribbon(P([[0.42, -0.17], [1.04, -0.2]]), Rr([0.068, 0.052]), 4), thumb([[0.16, -0.2], [0.36, -0.3], [0.54, -0.31]], [0.08, 0.07, 0.055])],
        lines: line("M0.52,0.01 L0.69,0.01 M0.5,0.13 L0.65,0.11 M0.5,-0.1 L0.6,-0.09"),
      };
    default: // "relaxed": fingers together and loosely curled
      return {
        ds: [ribbon(P([[0.05, 0], [0.34, 0], [0.64, 0.03], [0.92, 0.1]]), Rr([0.17, 0.215, 0.185, 0.1]), 5), thumb([[0.2, -0.16], [0.42, -0.27], [0.58, -0.25]], [0.075, 0.066, 0.052])],
        lines: line("M0.52,-0.06 L0.9,0.04 M0.5,0.07 L0.84,0.15"),
      };
  }
}

/**
 * A hand. at = the wrist, v = the way the fingers point, size = its length.
 * o.flip puts the thumb on the other side, o.glove makes it black, o.w is the line weight.
 */
export function handArt(kind, at, v, size, o = {}) {
  const h = handShapes(kind, size);
  const w = o.w ?? 2.1;
  const draw = (ds) => (o.glove ? haloed(ds, w * 0.5) : outlined(ds, w * (o.thin ?? 1)));
  const body = draw(h.ds) + (h.top ? draw(h.top) : "");
  const lines = h.lines ? `<path d="${h.lines}" style="fill:none;stroke:var(--${o.glove ? "p" : "i"})" stroke-width="${f(w * 0.55)}"/>` : "";
  return `<g transform="translate(${f(at[0])} ${f(at[1])}) rotate(${f(svgDeg(v))})${o.flip ? " scale(1 -1)" : ""}">${body}${lines}</g>`;
}

// ---------- body ----------
// Everything is measured in head heights, so a pose can only choose angles. A limb is [upper, lower] angles
// (see dir) with an optional [.., .., short1, short2] for parts that point at or away from the camera, or
// { to: [x, y], out: 1 | -1 } to put the hand or foot at a spot (from the hips, in head heights) and let the
// elbow or knee fall where it must. With local: true the angles turn with the body, so a pose can be drawn
// standing and then tipped over with lean.

const HH = 2.24; // head height, in head radii
export const PROP = { waist: 0.7, chest: 0.75, top: 0.62, neck: 0.3, sh: 0.5, hip: 0.27, upper: 1.35, fore: 1.15, hand: 0.72, thigh: 1.75, shin: 1.6 };

function solve(J, T, a, b, out) {
  const d = sub(T, J);
  const len = Math.hypot(d[0], d[1]) || 1;
  const reach = Math.min(len, a + b - 0.01);
  const u = mul(d, 1 / len);
  const along = (a * a - b * b + reach * reach) / (2 * reach);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  return [add(add(J, mul(u, along)), mul([-u[1], u[0]], off * out)), add(J, mul(u, reach))];
}

export function bones(p) {
  const r = p.r ?? 12.5;
  const hh = r * HH;
  const up = (a) => [Math.sin(rad(a)), -Math.cos(rad(a))];
  const across = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
  const lean = p.lean ?? 0;
  const top = lean + (p.bend ?? 0);
  const tilt = top + (p.head ?? 0);
  const pelvis = p.at;
  const waist = add(pelvis, mul(up(lean), PROP.waist * hh));
  const chest = add(waist, mul(up((lean + top) / 2), PROP.chest * hh));
  const S = add(chest, mul(up(top), PROP.top * hh));
  const chin = add(S, mul(up((top + tilt) / 2), PROP.neck * hh));
  const head = add(chin, mul(up(tilt), 1.14 * r));
  const limb = (J, spec, a, b, spin) => {
    if (!Array.isArray(spec)) {
      const [k1, k2] = spec.short ?? [1, 1];
      const [M, E] = solve(J, add(pelvis, mul(spec.to, hh)), a * k1, b * k2, spec.out ?? 1);
      return [J, M, E];
    }
    const M = add(J, mul(dir(spec[0] - spin), a * (spec[2] ?? 1)));
    return [J, M, add(M, mul(dir(spec[1] - spin), b * (spec[3] ?? 1)))];
  };
  const arms = {};
  const legs = {};
  for (const [side, sd] of [["L", -1], ["R", 1]]) {
    const sh = add(add(S, mul(across(top), sd * PROP.sh * hh)), mul(up(top), -0.1 * hh));
    arms[side] = limb(sh, p[`arm${side}`] ?? [sd * 8, sd * 4], PROP.upper * hh, PROP.fore * hh, p.local ? top : 0);
    const hip = add(pelvis, mul(across(lean), sd * PROP.hip * hh));
    legs[side] = limb(hip, p[`leg${side}`] ?? [sd * 5, sd * 3], PROP.thigh * hh, PROP.shin * hh, p.local ? lean : 0);
  }
  return { r, hh, k: hh / 28, up, across, lean, top, tilt, pelvis, waist, chest, S, chin, head, arms, legs };
}

let clips = 0;

/**
 * The dressed figure for a pose. fit: "home" (black shirt-jacket, white tee, baggy jeans), "suit" (the bridge),
 * "trail" (shell, fleece, pack straps). Returns { legs, body } so a chair can go between them, and all.
 */
export function figure(p, o = {}) {
  const b = bones(p);
  const { k, hh, r } = b;
  const fit = o.fit ?? "home";
  const back = (p.view ?? "back") === "back";
  const w = o.w ?? 2.1;
  const dark = fit === "home";
  const cloth = fit === "suit" ? "tone" : "p";
  const wrap = (ds, ww = w) => (dark ? haloed(ds, ww) : outlined(ds, ww, cloth));
  const Rk = (a) => a.map((v) => v * k);
  const U = b.up(b.top);
  const X = b.across(b.top);
  /** A spot on the body: down the spine from a point, and across. In units that grow with the figure. */
  const at = (base, down = 0, side = 0) => add(add(base, mul(U, -down * k)), mul(X, side * k));
  const ink = "var(--i)";
  const paper = "var(--p)";
  const thin = (ds, color = dark ? paper : ink, ww = w * 0.62) => `<g style="stroke:${color};fill:none" stroke-width="${f(ww)}">${ds.map((d) => path(d)).join("")}</g>`;
  const poly = (pts) => seg(...pts) + " Z";

  // trousers and shoes
  const legW = fit === "home" ? bendR(10.6, 9.6, 8.8) : fit === "trail" ? bendR(9, 7.4, 6.2) : bendR(8.8, 6.9, 5.4);
  const shoes = [];
  const trousers = [];
  const greaves = [];
  for (const [side, sd] of [["L", -1], ["R", 1]]) {
    const [J, K, A] = b.legs[side];
    const shin = norm(sub(A, K));
    const foot = p.feet?.[side] ?? (p.seated && back ? "heel" : sd * 62);
    shoes.push(
      foot === "heel"
        ? ribbon([add(A, mul(shin, 1 * k)), add(A, mul(shin, 8 * k))], Rk([6.2, 7]), 5)
        : ribbon([add(A, mul(shin, 0.5 * k)), add(A, mul(turn(shin, -foot), 13 * k))], Rk([5.8, 4.6]), 5),
    );
    trousers.push(ribbon(bend(J, K, A), Rk(legW), 6));
    if (fit === "suit") greaves.push(ribbon([lerp(K, A, 0.2), lerp(K, A, 0.6), lerp(K, A, 0.9)], Rk([6.6, 7.2, 5.6]), 5));
  }
  const X0 = b.across(b.lean);
  const hips = ribbon([add(b.legs.L[0], mul(X0, -2.5 * k)), add(b.pelvis, mul(b.up(b.lean), -2 * k)), add(b.legs.R[0], mul(X0, 2.5 * k))], Rk([8.8, 9.6, 8.8]), 5);
  let legs = haloed(shoes, w * 0.5) + outlined(p.seated ? trousers : [...trousers, hips], w, cloth);
  if (greaves.length) legs += outlined(greaves, w * 0.8);

  // body: wide at the shoulder, boxy, flat hem
  const hem = fit === "home" ? 13 : fit === "trail" ? 11 : 9;
  const torso = ribbon([at(b.S, -3), b.S, b.chest, b.waist, add(b.pelvis, mul(b.up(b.lean), -hem * k))], Rk([7, 18.8, 17.4, 15.5, 16.5]), 8, "end");
  const clip = `bc${++clips}`;
  let body = (p.seated ? outlined([hips], w, cloth) : "") + `<clipPath id="${clip}">${path(torso)}</clipPath>` + wrap([torso]);

  let after = "";
  const wl = (PROP.top + PROP.chest) * 28; // from the shoulder line down to the waist
  if (fit === "suit") {
    // white armor over the grey undersuit: a hard shell, belt and hip plates, the pack between the shoulder blades
    const sw2 = 17;
    const mirror = (half) => [...half.map(([a, c]) => at(b.S, a, -c)), ...half.reverse().map(([a, c]) => at(b.S, a, c))];
    body += outlined([poly(mirror([[-3, 6], [-1, sw2 - 1], [9, sw2 + 1.5], [wl * 0.62, sw2 - 2], [wl + 1, 11.5], [wl + 4, 5.5]]))], w * 0.8);
    const belt = poly(mirror([[wl + 6, 0], [wl + 6, 15.2], [wl + 10.5, 15.8], [wl + 10.5, 0]]));
    const plates = [-1, 1].map((sd) => poly([[wl + 12.5, 5], [wl + 12.5, 15.6], [wl + 23, 16.4], [wl + 26, 11], [wl + 21, 6]].map(([a, c]) => at(b.S, a, sd * c))));
    body += outlined(plates, w * 0.7) + `<g style="fill:${ink};stroke:none">${path(belt)}</g>`;
    if (back) {
      after += outlined([poly(mirror([[0, 5.5], [1.5, 7.5], [wl * 0.52, 7.5], [wl * 0.52 + 4, 4.5]]))], w * 0.7);
      after += `<g style="fill:${ink};stroke:none">${path(poly(mirror([[4, 0], [4, 4.6], [7.4, 4.6], [7.4, 0]])))}</g>`;
      after += thin([seg(at(b.S, 12, -4), at(b.S, 12, 4)), seg(at(b.S, 15.5, -4), at(b.S, 15.5, 4)), seg(at(b.S, wl * 0.52 + 6, 0), at(b.S, wl + 3, 0))], ink, w * 0.5);
    }
  } else if (fit === "home" && back) {
    // a seam across the shoulder blades and a pleat under it
    after += thin([seg(at(b.S, 8, -15.5), at(b.S, 10.5, -6), at(b.S, 10.5, 6), at(b.S, 8, 15.5)), seg(at(b.S, 10.5, 0), at(b.S, wl + 6, 0))], paper, w * 0.45);
  } else if (fit === "home") {
    // worn open: the white tee shows down the front
    after += path(ribbon([at(b.S, -3), b.chest, b.waist, add(b.pelvis, mul(b.up(b.lean), -8 * k))], Rk([5.5, 6.5, 7, 7.5]), 6, "start end"), "", `style="fill:${paper};stroke:none"`);
    after += thin([seg(at(b.S, 1, -4.5), at(b.S, 5), at(b.S, 1, 4.5))], ink);
  } else if (fit === "trail" && !back) {
    const v = at(b.S, 14);
    after += path(poly([at(b.S, -2, -6.5), v, at(b.S, -2, 6.5)]), "", `style="fill:url(#tone);stroke:none"`);
    after += thin([seg(at(b.S, -2, -6.5), v, at(b.S, -2, 6.5)), seg(v, add(b.pelvis, mul(b.up(b.lean), -hem * k)))], ink);
    after += `<g style="stroke:${ink};fill:none" stroke-width="${f(3.4 * k)}">${path(seg(at(b.S, 0, -11), at(b.S, wl + 2, -11)) + " " + seg(at(b.S, 0, 11), at(b.S, wl + 2, 11)))}</g>`;
  }

  // neck, then what goes round it
  let neck = "";
  const throat = outlined([ribbon([lerp(b.head, b.chin, 0.5), at(b.S, 2)], Rk([4.6, 5.2]), 4)], w, cloth);
  const band = (lift, wide, radii) => ribbon([at(b.S, -lift + 2.5, -wide), at(b.S, -lift, 0), at(b.S, -lift + 2.5, wide)], Rk(radii), 5);
  if (fit === "suit") neck += outlined([band(5.5, 7.5, [2.6, 3, 2.6])], w * 0.7);
  else if (fit === "home" && back) neck += haloed([band(6.5, 8, [2.6, 3, 2.6])], w * 0.6);
  else if (fit === "trail" && back) neck += outlined([band(5, 9, [4, 5, 4])], w * 0.8);

  // sleeves and hands
  const under = p.under ?? [];
  let before = "";
  let over = "";
  for (const [side, sd] of [["L", -1], ["R", 1]]) {
    const [J, E, Wr] = b.arms[side];
    const fore = norm(sub(Wr, E));
    const [kind = "relaxed", cock = 0, flip = sd > 0] = p.hands?.[side] ?? [];
    const hidden = under.includes(side);
    const sleeve = ribbon(bend(J, E, Wr), Rk(fit === "suit" ? bendR(8, 6.9, 5.9) : bendR(7.6, 6.3, 4.9)), 6);
    let s = handArt(kind, add(Wr, mul(fore, 2.5 * k)), turn(fore, cock), PROP.hand * hh, { flip, glove: fit === "suit", w: w * 0.9 }) + wrap([sleeve]);
    if (!hidden) {
      // no seam where the sleeve meets the shoulder
      const dot = `<circle cx="${f(J[0])}" cy="${f(J[1])}" r="${f(10.5 * k)}"/>`;
      s += `<g clip-path="url(#${clip})" style="stroke:none"><g style="fill:var(--${dark ? "i" : "p"})">${dot}</g>${cloth === "tone" ? `<g style="fill:url(#tone)">${dot}</g>` : ""}</g>`;
    }
    const c = add(Wr, mul(fore, -3.5 * k));
    const n = [-fore[1], fore[0]];
    if (!hidden) s += thin([seg(add(c, mul(n, 4.4 * k)), add(c, mul(n, -4.4 * k)))]);
    if (fit === "suit") {
      const upper = norm(sub(E, J));
      const acr = [-upper[1], upper[0]];
      const bandAt = lerp(J, E, 0.52);
      // forearm guard, then a big pauldron with a black band at its edge
      s += outlined([ribbon([lerp(E, Wr, 0.22), lerp(E, Wr, 0.8)], Rk([7.2, 6.4]), 5)], w * 0.7);
      s += outlined([ribbon([add(J, mul(upper, -3 * k)), lerp(J, E, 0.3), lerp(J, E, 0.58)], Rk([9.6, 10.8, 9.2]), 5, "end")], w * 0.8);
      s += `<g style="stroke:${ink};fill:none;stroke-linecap:butt" stroke-width="${f(2.6 * k)}">${path(seg(add(bandAt, mul(acr, 8.6 * k)), add(bandAt, mul(acr, -8.6 * k))))}</g>`;
    }
    if (hidden) before += s;
    else over += s;
  }

  const head = back ? headBack(b.head, r, b.tilt, w * 0.8) : headFront(b.head, r, b.tilt, { mouth: p.mouth, lw: w * 0.8 });
  body = before + (back ? throat : "") + body + (back ? "" : throat) + neck + over + after + head;
  return { legs, body, all: legs + body, bones: b };
}

// ---------- from above (the QOTD desk) ----------

/** Where the elbow goes for a shoulder and a wrist seen from above. It bends out to the right. */
function elbowOut(S, Wr, a, b) {
  return solve(S, Wr, a, b, 1)[0];
}

/**
 * The writing hand and its pen, drawn with the pen's tip at 0,0 and the wrist at `grip`. Seen from above:
 * the back of the hand, three fingers curled under, the first finger and thumb pinching the pen near its
 * tip. The pen leans back over the hand, so it is drawn on top and looks short.
 */
export function penHand(grip = [48, 76], w = 2.1) {
  const len = Math.hypot(grip[0], grip[1]);
  const u = [-grip[0] / len, -grip[1] / len]; // from the wrist towards the tip
  const n = [-u[1], u[0]]; // towards the little finger
  const k = len / 90;
  const P = (list) => list.map(([a, c]) => add(add(grip, mul(u, a * k)), mul(n, c * k)));
  const Rk = (list) => list.map((v) => v * k);
  const line = (pts, ww = w * 0.6) => `<g style="fill:none;stroke:var(--i)" stroke-width="${f(ww)}">${path(seg(...P(pts)))}</g>`;
  // back of the hand and the three curled fingers, as one shape with lines between the fingers
  let s = outlined([ribbon(P([[-6, 5], [20, 7], [40, 9]]), Rk([19, 25, 22]), 5), ribbon(P([[36, 29], [52, 29]]), Rk([9, 7.5]), 4), ribbon(P([[42, 18], [61, 18]]), Rk([9.5, 8]), 4), ribbon(P([[46, 7], [68, 8]]), Rk([9, 7]), 4)], w);
  s += line([[49, 23.5], [64, 24]]) + line([[52, 12.5], [70, 13.5]]) + line([[30, -6], [34, 4]], w * 0.45) + line([[26, 16], [31, 24]], w * 0.45);
  // thumb, then the first finger
  s += outlined([ribbon(P([[8, -15], [32, -27], [54, -24], [68, -13]]), Rk([10, 9.5, 7.8, 6]), 5)], w);
  s += outlined([ribbon(P([[36, -3], [56, -6], [75, -2]]), Rk([10, 8.5, 6.4]), 5)], w);
  // the pen
  const pen = seg(...P([[86, -0.4], [31, -15]]));
  s += `<path d="${pen}" style="fill:none;stroke:var(--p);stroke-linecap:butt" stroke-width="${f(10 * k)}"/><path d="${pen}" style="fill:none;stroke:var(--i)" stroke-width="${f(6.2 * k)}"/>`;
  s += path(poly3(P([[91, 0], [82, -4.6], [83.4, 3.6]])), "ki");
  // the two fingertips that hold it
  s += outlined([ribbon(P([[64, -3], [76, -1.5]]), Rk([7.4, 6.2]), 4)], w * 0.8) + outlined([ribbon(P([[61, -17], [69, -11.5]]), Rk([6.6, 5.6]), 4)], w * 0.8);
  return s;
}
const poly3 = (pts) => seg(...pts) + " Z";

export const ABOVE = {
  head: [320, 338],
  R: 54,
  shoulderL: [186, 394],
  shoulderR: [454, 394],
  elbowL: [112, 352],
  wristL: [188, 224],
  upper: 104,
  fore: 168,
  grip: [48, 76],
};

/**
 * You from above, writing. tip = where the pen's tip is. Returns the pieces back to front:
 * chair, back (the jacket: shoulders and both sleeves), hands, head.
 */
export function fromAbove(tip = [404, 150], w = 2.1) {
  const A = ABOVE;
  const chair = `<rect x="232" y="448" width="176" height="34" rx="14" class="pf"/>`;
  const Wr = add(tip, A.grip);
  const E = elbowOut(A.shoulderR, Wr, A.upper, A.fore);
  const shoulders = ribbon([[180, 398], [248, 406], [320, 410], [392, 406], [460, 398]], [38, 47, 51, 47, 38], 6);
  const armL = ribbon(bend(A.shoulderL, A.elbowL, A.wristL, 0.78), bendR(31, 27, 21.5, 0.78), 6);
  const armR = ribbon(bend(A.shoulderR, E, Wr, 0.78), bendR(31, 27, 21.5, 0.78), 6);
  const foreL = norm(sub(A.wristL, A.elbowL));
  const foreR = norm(sub(Wr, E));
  const cuff = (at, v) => {
    const c = add(at, mul(v, -12));
    const n = [-v[1], v[0]];
    return seg(add(c, mul(n, 19)), add(c, mul(n, -19)));
  };
  let back = haloed([armL, armR, shoulders], w);
  back += `<g style="fill:none;stroke:var(--p)" stroke-width="${f(w * 0.7)}">${path(cuff(A.wristL, foreL))}${path(cuff(Wr, foreR))}${path("M268,402 Q320,436 372,402 M210,430 Q320,458 430,430 M320,444 L320,462")}</g>`;
  const handL = handArt("flat", add(A.wristL, mul(foreL, 6)), turn(foreL, 8), 104, { flip: true, w });
  const handR = `<g transform="translate(${f(tip[0])} ${f(tip[1])})">${penHand(A.grip, w)}</g>`;
  return { chair, handL, handR, back, head: headTop(A.head, A.R, 0, w), all: chair + handL + handR + back + headTop(A.head, A.R, 0, w) };
}

// ---------- crew ----------

function smooth(list, attrs = "") {
  let d = `M${f(list[0][0])},${f(list[0][1])}`;
  for (let i = 1; i < list.length - 1; i++) d += ` Q${f(list[i][0])},${f(list[i][1])} ${f((list[i][0] + list[i + 1][0]) / 2)},${f((list[i][1] + list[i + 1][1]) / 2)}`;
  const last = list[list.length - 1];
  return `<path d="${d} L${f(last[0])},${f(last[1])}" ${attrs}/>`;
}
/** A ball of scribble: one line that goes round and round, drifting in and out so it fills the shape. */
function yarn(cx, cy, rx, ry, count, R, lo = 0.5, attrs = "") {
  const p = [];
  let a = R() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    a += rad(52 + R() * 50);
    const k = lo + R() * (1.12 - lo);
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(p, attrs);
}
/** A limb of scribble: the same round-and-round line, stretched from a to b. */
function yarnAlong(a, b, wide, count, R) {
  const u = norm(sub(b, a));
  const n = [-u[1], u[0]];
  const c = lerp(a, b, 0.5);
  const half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + wide * 0.5;
  const p = [];
  let t = R() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    t += rad(60 + R() * 55);
    const k = 0.25 + R() * 0.85;
    p.push(add(add(c, mul(u, Math.cos(t) * half * (0.6 + R() * 0.45))), mul(n, Math.sin(t) * wide * k)));
  }
  return smooth(p);
}

/**
 * A scribble crew member seated in a chair, seen from behind. Still a scribble, but with a person's
 * proportions: head, shoulders and back, arms out to the desk, hips on the seat, legs down to the floor.
 * The chair has a low back, so the person shows above it.
 * x, y = where the chair stands; m = how many drawing units to the metre.
 */
export function crewSeated(x, y, m, seed = 5, lw = 1.2) {
  const R = rng(seed);
  const up = (h) => y - h * m;
  const sw = `stroke-width="${f(lw)}"`;
  let s = `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(0.26 * m)}" ry="${f(0.06 * m)}" class="pf" ${sw}/>` + path(seg([x, y], [x, up(0.46)]), "", `stroke-width="${f(lw * 1.3)}"`);
  // legs from the knee down, and feet: they are past the seat, so the seat goes over them
  let legs = "";
  for (const sd of [-1, 1]) legs += yarnAlong([x + sd * 0.12 * m, up(0.54)], [x + sd * 0.14 * m, up(0.08)], 0.075 * m, 38, R) + yarn(x + sd * 0.16 * m, up(0.045), 0.085 * m, 0.04 * m, 10, R, 0.6);
  s += `<g ${sw}>${legs}</g>`;
  s += `<rect x="${f(x - 0.25 * m)}" y="${f(up(0.56))}" width="${f(0.5 * m)}" height="${f(0.08 * m)}" rx="${f(0.03 * m)}" class="pf" ${sw}/>`;
  // hips and back, shoulders, arms out to the desk
  let body = yarn(x, up(0.8), 0.17 * m, 0.25 * m, 44, R, 0.3) + yarn(x, up(1.03), 0.25 * m, 0.14 * m, 52, R, 0.25);
  for (const sd of [-1, 1]) {
    const el = [x + sd * 0.26 * m, up(0.78)];
    body += yarnAlong([x + sd * 0.21 * m, up(1.1)], el, 0.055 * m, 26, R);
  }
  s += `<g ${sw}>${body}</g>`;
  // the chair's low back on its post
  s += `<rect x="${f(x - 0.035 * m)}" y="${f(up(0.66))}" width="${f(0.07 * m)}" height="${f(0.1 * m)}" class="k" stroke-width="${f(lw * 0.6)}"/>`;
  s += `<rect x="${f(x - 0.19 * m)}" y="${f(up(0.86))}" width="${f(0.38 * m)}" height="${f(0.22 * m)}" rx="${f(0.07 * m)}" class="pf" stroke-width="${f(lw * 1.15)}"/>`;
  // head, with a rim of paper so it stays clear of anything black behind it
  s += `<ellipse cx="${f(x)}" cy="${f(up(1.3))}" rx="${f(0.125 * m)}" ry="${f(0.145 * m)}" class="kp"/>`;
  s += `<g ${sw}>${yarn(x, up(1.3), 0.1 * m, 0.12 * m, 30, R, 0.74, `class="k"`)}</g>`;
  return s;
}
