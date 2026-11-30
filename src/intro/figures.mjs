// Figure drawing tests: the same character and poses drawn six ways.
// Run: node storyboard/figures.mjs   ->   writes storyboard/figures.html
//
// Every figure comes from one posable skeleton. A "skin" turns the skeleton
// into a drawing. Change a pose once and every style follows.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const f = (v) => +v.toFixed(1);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};
const rot = (v, deg) => {
  const a = (deg * Math.PI) / 180;
  return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
};
const path = (d, cls = "", extra = "") => `<path d="${d}"${cls ? ` class="${cls}"` : ""}${extra ? ` ${extra}` : ""}/>`;
const seg = (...p) => "M" + p.map((q) => `${f(q[0])},${f(q[1])}`).join(" L");

// ---------- shapes ----------

function catmull(pts, per) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const q = [0, 1].map(
        (c) =>
          0.5 *
          (2 * P[i][c] +
            (-P[i - 1][c] + P[i + 1][c]) * t +
            (2 * P[i - 1][c] - 5 * P[i][c] + 4 * P[i + 1][c] - P[i + 2][c]) * t * t +
            (-P[i - 1][c] + 3 * P[i][c] - 3 * P[i + 1][c] + P[i + 2][c]) * t * t * t),
      );
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** A soft tube through points, with its own thickness at each point. The building block for every body part. */
export function ribbon(pts, radii, per = 8, flat = "") {
  const c = catmull(pts, per);
  const n = c.length;
  const L = [];
  const R = [];
  const nrm = [];
  for (let i = 0; i < n; i++) {
    const t = norm(sub(c[Math.min(n - 1, i + 1)], c[Math.max(0, i - 1)]));
    const nn = [-t[1], t[0]];
    const u = i / per;
    const k = Math.min(radii.length - 2, Math.floor(u));
    const r = radii[k] + (radii[k + 1] - radii[k]) * Math.min(1, u - k);
    nrm.push([nn, r]);
    L.push(add(c[i], mul(nn, r)));
    R.push(sub(c[i], mul(nn, r)));
  }
  const cap = (center, [nn, r], start) => {
    const a0 = Math.atan2(nn[1], nn[0]) + (start ? Math.PI : 0);
    const o = [];
    for (let k = 1; k < 6; k++) {
      const a = a0 - (k * Math.PI) / 6;
      o.push([center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]);
    }
    return o;
  };
  const all = [...L, ...(flat.includes("end") ? [] : cap(c[n - 1], nrm[n - 1], false)), ...R.reverse(), ...(flat.includes("start") ? [] : cap(c[0], nrm[0], true))];
  return seg(...all) + " Z";
}

/** Tighter elbows and knees: extra points close to the joint. */
export const bend = (a, b, c, t = 0.8) => [a, lerp(a, b, t), b, lerp(b, c, 1 - t), c];
export const bendR = (ra, rb, rc, t = 0.8) => [ra, ra + (rb - ra) * t, rb, rb + (rc - rb) * (1 - t), rc];

/**
 * Line around a group of shapes, with no lines where they overlap each other.
 * The ink layer sits slightly down and right, so the line is thin on top and heavy underneath.
 */
export function outlined(ds, w, fill = "p", off = 0.45) {
  const body = ds.map((d) => path(d)).join("");
  const tone = fill === "tone" ? `<g style="fill:url(#tone);stroke:none">${body}</g>` : "";
  return `<g style="fill:var(--i);stroke:var(--i)" stroke-width="${f(w * 1.7)}" transform="translate(${f(w * off * 0.7)} ${f(w * off)})">${body}</g><g style="fill:var(--${fill === "tone" ? "p" : fill});stroke:none">${body}</g>${tone}`;
}

/** Solid black shapes with a thin paper gap around them. */
export function haloed(ds, w) {
  const body = ds.map((d) => path(d)).join("");
  return `<g style="fill:var(--p);stroke:var(--p)" stroke-width="${f(w * 2)}">${body}</g><g style="fill:var(--i);stroke:none">${body}</g>`;
}

// ---------- skeleton ----------

function rig(p) {
  const spine = norm(sub(p.pelvis, p.neck));
  const right = [spine[1], -spine[0]];
  const S = lerp(p.neck, p.chest, 0.45);
  return {
    spine,
    right,
    S,
    shR: add(S, mul(right, p.shW)),
    shL: add(S, mul(right, -p.shW)),
    hipR: add(p.pelvis, mul(right, p.hipW)),
    hipL: add(p.pelvis, mul(right, -p.hipW)),
  };
}

const POINTS = ["head", "neck", "chest", "waist", "pelvis"];
const LIMBS = ["armL", "armR", "legL", "legR"];

export function xform(p, fn, tilt = 0, scale = 1) {
  const q = { ...p, tilt: (p.tilt ?? 0) + tilt, headR: p.headR * scale, shW: p.shW * scale, hipW: p.hipW * scale };
  for (const k of POINTS) q[k] = fn(p[k]);
  for (const k of LIMBS) q[k] = p[k].map(fn);
  return q;
}

const spin = (p, deg, c, shift = [0, 0]) => xform(p, (v) => add(add(c, rot(sub(v, c), deg)), shift), deg);

/** Change body proportions without redrawing the pose. */
function reprop(p, { leg = 1, arm = 1, torso = 1, head = 1, width = 1 } = {}) {
  const g0 = rig(p);
  const q = { ...p, headR: p.headR * head, shW: p.shW * width, hipW: p.hipW * width };
  for (const k of ["waist", "chest", "neck"]) q[k] = add(p.pelvis, mul(sub(p[k], p.pelvis), torso));
  q.head = add(q.neck, mul(sub(p.head, p.neck), head));
  const g1 = rig(q);
  const limb = (from0, from1, pts, s) => {
    const a = add(from1, mul(sub(pts[0], from0), s));
    return [a, add(a, mul(sub(pts[1], pts[0]), s))];
  };
  q.armL = limb(g0.shL, g1.shL, p.armL, arm);
  q.armR = limb(g0.shR, g1.shR, p.armR, arm);
  q.legL = limb(g0.hipL, g1.hipL, p.legL, leg);
  q.legR = limb(g0.hipR, g1.hipR, p.legR, leg);
  if (p.ground) {
    const dy = p.ground - Math.max(q.legL[1][1], q.legR[1][1]);
    return xform(q, (v) => [v[0], v[1] + dy]);
  }
  return q;
}

// Poses are drawn in a 190 x 250 cell. Feet stand at y 222.
const BASE = { headR: 12.5, shW: 17, hipW: 6.5, tilt: 0 };

export const HELLO = {
  ...BASE,
  view: "front",
  ground: 222,
  tilt: 5,
  head: [94, 42],
  neck: [95, 58],
  chest: [96, 80],
  waist: [98, 104],
  pelvis: [100, 122],
  armL: [[70, 96], [84, 116]],
  armR: [[131, 70], [139, 40]],
  legL: [[88, 172], [80, 222]],
  legR: [[107, 174], [106, 222]],
};

export const COMMAND = {
  ...BASE,
  view: "back",
  point: "armR",
  ground: 222,
  tilt: -3,
  head: [94, 42],
  neck: [94, 58],
  chest: [94, 80],
  waist: [95, 104],
  pelvis: [96, 122],
  armL: [[59, 92], [80, 114]],
  armR: [[134, 64], [160, 50]],
  legL: [[84, 174], [73, 222]],
  legR: [[112, 174], [121, 222]],
};

const FLAIL = {
  ...BASE,
  view: "front",
  mouth: "o",
  head: [93, 44],
  neck: [94, 60],
  chest: [97, 82],
  waist: [101, 104],
  pelvis: [99, 124],
  armL: [[56, 58], [38, 34]],
  armR: [[136, 56], [152, 28]],
  legL: [[72, 160], [50, 186]],
  legR: [[130, 156], [116, 192]],
};

// ---------- heads ----------

const FACE =
  "M-0.82,-0.2 C-0.86,0.35 -0.62,0.86 -0.2,1.08 C-0.08,1.14 0.08,1.14 0.2,1.08 C0.62,0.86 0.86,0.35 0.82,-0.2 C0.8,-0.9 0.4,-1.1 0,-1.1 C-0.4,-1.1 -0.8,-0.9 -0.82,-0.2 Z";
const EARS = "M-0.83,0.02 C-1.02,-0.06 -1.04,0.34 -0.8,0.4 M0.83,0.02 C1.02,-0.06 1.04,0.34 0.8,0.4";
const HAIR_F =
  "M-0.93,0.12 C-1.1,-0.6 -0.82,-1.26 -0.15,-1.35 C0.5,-1.46 1.12,-0.95 0.95,0.1 C0.92,-0.1 0.86,-0.26 0.75,-0.38 L0.62,-0.1 L0.46,-0.5 L0.3,-0.14 L0.1,-0.56 L-0.1,-0.18 L-0.32,-0.58 L-0.52,-0.2 L-0.68,-0.46 C-0.8,-0.3 -0.9,-0.1 -0.93,0.12 Z";
const HAIR_B =
  "M-0.96,0.3 C-1.12,-0.6 -0.82,-1.28 -0.1,-1.35 C0.55,-1.43 1.12,-0.9 0.97,0.3 C0.94,0.6 0.8,0.84 0.62,0.96 L0.5,0.88 L0.4,1.1 L0.24,0.94 L0.1,1.16 L-0.04,0.96 L-0.2,1.14 L-0.34,0.94 L-0.48,1.08 L-0.6,0.9 C-0.8,0.78 -0.93,0.56 -0.96,0.3 Z";
const SHINE = "M-0.52,-0.9 C-0.26,-1.08 0.2,-1.1 0.5,-0.94 M0.58,-0.76 C0.66,-0.7 0.72,-0.62 0.76,-0.54";
const STRANDS = "M-0.6,-1.05 C-0.5,-0.8 -0.5,-0.6 -0.56,-0.4 M-0.2,-1.25 C-0.16,-0.95 -0.2,-0.75 -0.26,-0.5 M0.2,-1.3 C0.2,-1 0.14,-0.8 0.12,-0.56 M0.6,-1.15 C0.56,-0.9 0.5,-0.7 0.46,-0.5";

export function headArt(c, r, tilt, view, mode, lw, mouth) {
  const u = (w) => +(w / r).toFixed(3);
  let s = `<g transform="translate(${f(c[0])} ${f(c[1])}) rotate(${f(tilt)}) scale(${f(r)})" stroke-width="${u(lw)}">`;
  if (mode === "stick") {
    s += `<circle r="1" class="pf"/>`;
    if (view === "front") {
      s += path("M-1.1,-0.12 C-1.34,-1.08 -0.56,-1.52 0.05,-1.33 C0.72,-1.56 1.34,-0.98 1.1,-0.12 C0.88,-0.56 0.46,-0.72 0.1,-0.58 C-0.3,-0.42 -0.76,-0.58 -1.1,-0.12 Z", "k");
      s += `<rect x="-0.8" y="-0.26" width="0.66" height="0.5" rx="0.14" class="pf"/><rect x="0.14" y="-0.26" width="0.66" height="0.5" rx="0.14" class="pf"/>`;
      s += path("M-0.14,-0.06 L0.14,-0.06 M-0.2,0.56 Q0,0.68 0.2,0.56") + `<circle cx="-0.47" cy="0" r="0.07" class="ki"/><circle cx="0.47" cy="0" r="0.07" class="ki"/>`;
    } else {
      s += path("M-1.12,0.45 C-1.4,-1.08 -0.56,-1.5 0.05,-1.33 C0.72,-1.56 1.4,-1.02 1.12,0.45 C0.75,1.02 -0.75,1.02 -1.12,0.45 Z", "k");
    }
    return s + "</g>";
  }
  s += path(EARS, "pf") + path(FACE, "pf");
  if (mode === "plain") {
    s += path("M-0.98,-0.1 C-1.08,-1.3 1.08,-1.3 0.98,-0.1 C0.5,-0.3 -0.5,-0.3 -0.98,-0.1 Z", "ki");
    if (view === "front") s += `<circle cx="-0.4" cy="0.2" r="0.09" class="ki"/><circle cx="0.4" cy="0.2" r="0.09" class="ki"/>` + path("M-0.25,0.68 Q0,0.84 0.25,0.68");
    return s + "</g>";
  }
  const hair = view === "front" ? HAIR_F : HAIR_B;
  if (mode === "loose") {
    s += path(hair, "pf") + path(STRANDS, "", `stroke-width="${u(lw * 0.8)}"`);
  } else {
    s += path(hair, "ki") + path(SHINE, "", `style="stroke:var(--p)" stroke-width="0.075"`);
  }
  if (view === "front") {
    const gw = u(Math.max(1.1, lw * 0.8));
    s += `<g stroke-width="${gw}"><rect x="-0.8" y="-0.1" width="0.68" height="0.5" rx="0.16" class="pf"/><rect x="0.12" y="-0.1" width="0.68" height="0.5" rx="0.16" class="pf"/>${path("M-0.12,0.1 C-0.05,0.04 0.05,0.04 0.12,0.1")}</g>`;
    s += `<ellipse cx="-0.45" cy="0.17" rx="0.055" ry="0.085" class="ki"/><ellipse cx="0.45" cy="0.17" rx="0.055" ry="0.085" class="ki"/>`;
    const o = mouth === "o";
    const marks = `M0.02,0.42 L-0.06,0.58 L0.03,0.6 ${o ? "" : "M-0.16,0.8 Q0.02,0.88 0.18,0.78 "}M-0.68,${o ? "-0.2 l0.2,0.03" : "-0.02 l0.2,-0.05"} M0.22,${o ? "-0.17 l0.2,-0.03" : "-0.05 l0.2,-0.02"}`;
    s += `<g stroke-width="${u(Math.max(0.9, lw * 0.6))}">${path(marks)}${o ? `<ellipse cx="0.02" cy="0.82" rx="0.13" ry="0.17" class="ki"/>` : ""}</g>`;
  }
  return s + "</g>";
}

// ---------- skins ----------

/** 0. What the storyboard uses now. */
function skinStick(p, o = {}) {
  const k = o.k ?? 1;
  const g = rig(p);
  const w = 2.4 * (o.wk ?? 1);
  const d = [seg(p.head, p.neck, p.pelvis), seg(g.S, ...p.armL), seg(g.S, ...p.armR), seg(p.pelvis, ...p.legL), seg(p.pelvis, ...p.legR)].join(" ");
  return path(d, "", `stroke-width="${w}"`) + headArt(p.head, p.headR * 0.95, p.tilt, p.view, "stick", w);
}

/** 1. Still a stick figure, but every part is a tapered brush stroke. */
function skinInk(p, o = {}) {
  const k = o.k ?? 1;
  const g = rig(p);
  const R = (a) => a.map((v) => v * k);
  const ds = [];
  ds.push(ribbon([lerp(p.head, p.neck, 0.55), g.S, p.chest, p.waist, add(p.pelvis, mul(g.spine, 3 * k))], R([1.7, 4.3, 4.6, 3, 3.8])));
  ds.push(ribbon([g.hipL, p.pelvis, g.hipR], R([3.6, 3.9, 3.6])));
  for (const [sh, arm] of [[g.shL, p.armL], [g.shR, p.armR]]) ds.push(ribbon([add(g.S, mul(g.spine, -1 * k)), ...bend(sh, arm[0], arm[1], 0.72)], R([2.6, ...bendR(3.3, 2.3, 0.8, 0.72)]), 6));
  for (const [hip, leg, side] of [[g.hipL, p.legL, -1], [g.hipR, p.legR, 1]]) {
    ds.push(ribbon(bend(hip, leg[0], leg[1], 0.72), R(bendR(3.9, 2.8, 1.3, 0.72)), 6));
    const toe = rot(norm(sub(leg[1], leg[0])), -62 * side);
    ds.push(ribbon([leg[1], add(leg[1], mul(toe, 8.5 * k))], R([1.4, 0.4]), 4));
  }
  return ds.map((d) => path(d, "ki")).join("") + headArt(p.head, p.headR, p.tilt, p.view, "full", 1.5 * (o.wk ?? 1), p.mouth);
}

/**
 * 2 to 5. A dressed body. With no "fit" it wears the test outfit from this sheet.
 * fit: "suit" (grey undersuit), "home" (black jacket, white tee, baggy jeans), "trail" (shell, fleece, pack straps).
 */
export function skinVolumes(p, o = {}) {
  const k = o.k ?? 1;
  const w = (o.w ?? 2.1) * (o.wk ?? 1);
  const fit = o.fit;
  const dark = o.dark || fit === "home";
  const cloth = fit === "suit" ? "tone" : "p";
  const g = rig(p);
  const R = (a) => a.map((v) => v * k * (o.fat ?? 1));
  const wrap = dark ? haloed : (ds, ww) => outlined(ds, ww, cloth);
  const detail = dark ? "var(--p)" : "var(--i)";
  const at = (base, along = 0, across = 0) => add(add(base, mul(g.spine, along * k)), mul(g.right, across * k));
  const thin = (ds, color = detail, ww = w * 0.62) => `<g style="stroke:${color};fill:none" stroke-width="${f(ww)}">${ds.map((d) => path(d)).join("")}</g>`;
  const all = [];
  let s = "";

  // trousers and shoes
  const legW = fit === "home" ? bendR(10.8, 9.8, 9) : bendR(8.8, 6.9, 5.3);
  const legs = [[g.hipL, p.legL, -1], [g.hipR, p.legR, 1]].map(([hip, leg, side]) => {
    const shin = norm(sub(leg[1], leg[0]));
    const toe = rot(shin, -62 * side);
    return {
      leg: ribbon(bend(hip, leg[0], leg[1]), R(legW), 6),
      shoe: o.heels
        ? ribbon([add(leg[1], mul(shin, 2 * k)), add(leg[1], mul(shin, 9.5 * k))], R([6, 6.8]), 5)
        : ribbon([add(leg[1], mul(shin, 0.5 * k)), add(leg[1], mul(toe, 13 * k))], R([5.8, 4.6]), 5),
      hip, knee: leg[0], foot: leg[1],
    };
  });
  s += haloed(legs.map((l) => l.shoe), w * 0.5) + outlined(legs.map((l) => l.leg), w, cloth);
  all.push(...legs.map((l) => l.leg));
  if (fit === "suit") {
    // shin greaves; thighs and knees stay grey
    const plates = [];
    for (const l of legs) {
      plates.push(ribbon([lerp(l.knee, l.foot, 0.2), lerp(l.knee, l.foot, 0.6), lerp(l.knee, l.foot, 0.9)], R([6.6, 7.2, 5.6]), 5));
    }
    s += outlined(plates, w * 0.8);
  }

  // neck (the undersuit's collar covers it)
  s += outlined([ribbon([lerp(p.head, p.neck, 0.5), at(p.neck, 4)], R([4.4, 4.8]), 4)], w, cloth);

  // body: wide at the shoulder, boxy, flat hem
  const hemAt = o.coat ? 50 : fit === "home" ? 15 : 9;
  const spinePts = [at(p.neck, -1), g.S, p.chest, p.waist, at(p.pelvis, o.coat ? 9 : hemAt)];
  const spineR = [7, p.shW / k + 2, p.shW / k + 0.5, 15.5, 16.5];
  if (o.coat) {
    spinePts.push(at(p.pelvis, hemAt));
    spineR.push(20);
  }
  const torso = ribbon(spinePts, R(spineR), 8, "end");
  const clip = `tc${(skinVolumes.n = (skinVolumes.n ?? 0) + 1)}`;
  s += `<clipPath id="${clip}">${path(torso)}</clipPath>` + wrap([torso], w);
  all.push(torso);

  const lines = [];
  const collar = [];
  let after = "";
  const front = p.view !== "back";
  const v = at(g.S, fit ? 14 : 11);
  if (fit === "suit") {
    // white armor over the grey undersuit: a back or chest plate, shoulder caps come with the sleeves
    const sw2 = p.shW / k;
    const poly = (pts) => seg(...pts) + " Z";
    const mirror = (half) => [...half.map(([a, c]) => at(g.S, a, -c)), ...half.reverse().map(([a, c]) => at(g.S, a, c))];
    const wl = Math.hypot(p.waist[0] - g.S[0], p.waist[1] - g.S[1]) / k;
    // hard shell: wide across the shoulder blades, cut in under the arms, narrow at the waist
    const shell = poly(mirror([[-3, 6], [-1, sw2 - 1], [9, sw2 + 1.5], [wl * 0.62, sw2 - 2], [wl + 1, 11.5], [wl + 4, 5.5]]));
    s += outlined([shell], w * 0.8);
    // belt and hip plates
    const belt = poly(mirror([[wl + 6, 0], [wl + 6, 15.2], [wl + 10.5, 15.8], [wl + 10.5, 0]]));
    const hips = [-1, 1].map((sd) => poly([[wl + 12.5, 5], [wl + 12.5, 15.6], [wl + 23, 16.4], [wl + 26, 11], [wl + 21, 6]].map(([a, c]) => at(g.S, a, sd * c))));
    s += outlined(hips, w * 0.7) + `<g style="fill:var(--i);stroke:none">${path(belt)}</g>`;
    if (!front) {
      // slim life-support pack between the shoulder blades, spine channel below it
      const pack = poly(mirror([[0, 5.5], [1.5, 7.5], [wl * 0.52, 7.5], [wl * 0.52 + 4, 4.5]]));
      after += outlined([pack], w * 0.7);
      after += `<g style="fill:var(--i);stroke:none">${path(poly(mirror([[4, 0], [4, 4.6], [7.4, 4.6], [7.4, 0]])))}</g>`;
      after += thin([seg(at(g.S, 12, -4), at(g.S, 12, 4)), seg(at(g.S, 15.5, -4), at(g.S, 15.5, 4)), seg(at(g.S, wl * 0.52 + 6, 0), at(g.S, wl + 3, 0))], "var(--i)", w * 0.5);
      after += thin([seg(at(g.S, 9, -(sw2 - 2.5)), at(g.S, wl * 0.6, -(sw2 - 5.5)), at(g.S, wl - 1, -8)), seg(at(g.S, 9, sw2 - 2.5), at(g.S, wl * 0.6, sw2 - 5.5), at(g.S, wl - 1, 8))], "var(--i)", w * 0.42);
    } else {
      after += thin([seg(at(g.S, 6, 0), at(g.S, wl + 2, 0)), seg(at(g.S, wl * 0.6, -(sw2 - 4)), at(g.S, wl * 0.78, 0), at(g.S, wl * 0.6, sw2 - 4))], "var(--i)", w * 0.5);
      after += thin([seg(at(g.S, 0, -8.5), at(g.S, wl, -10)), seg(at(g.S, 0, 8.5), at(g.S, wl, 10))], "var(--i)", w * 0.95);
      after += `<g style="fill:var(--i);stroke:none">${path(poly([[11, 3], [11, 9], [13.6, 9], [13.6, 3]].map(([a, c]) => at(g.S, a, c))))}</g>`;
    }
    // neck ring
    after += outlined([ribbon([at(p.neck, 3.5, -7.5), at(p.neck, 5, 0), at(p.neck, 3.5, 7.5)], R([2.6, 3, 2.6]), 5)], w * 0.7);
  } else if (fit === "home") {
    // jacket worn open: the white tee shows down the front
    if (front) {
      after += path(ribbon([at(g.S, -3), p.chest, p.waist, at(p.pelvis, 8)], R([5.5, 6.5, 7, 7.5]), 6, "start end"), "", `style="fill:var(--p);stroke:none"`);
      after += thin([seg(at(p.pelvis, 8, -7.5), at(p.pelvis, 8, 7.5)), seg(at(g.S, 1, -4), at(g.S, 4), at(g.S, 1, 4))], "var(--i)");
    }
  } else if (fit === "trail") {
    if (front) {
      const tri = seg(at(g.S, -2, -6.5), v, at(g.S, -2, 6.5)) + " Z";
      after += path(tri, "", `style="fill:url(#tone);stroke:none"`);
      collar.push(seg(at(g.S, -2, -6.5), v, at(g.S, -2, 6.5)), seg(v, at(p.pelvis, hemAt)));
      after += `<g style="stroke:var(--i);fill:none" stroke-width="${f(3.4 * k)}">${path(seg(at(g.S, 0, -11), at(p.waist, 8, -11)) + " " + seg(at(g.S, 0, 11), at(p.waist, 8, 11)))}</g>`;
    }
  } else if (!front) {
    if (!o.plain) lines.push(ribbon([at(g.S, -8), at(g.S, 17)], R([12.5, 5]), 6));
  } else {
    collar.push(seg(at(g.S, -1, -7), v, at(g.S, -1, 7)));
    collar.push(seg(at(v, 0, -2), at(v, 11, -2.8)) + " " + seg(at(v, 0, 2), at(v, 9.5, 2.8)));
    if (!o.coat) lines.push(seg(at(p.pelvis, 4.5, -10.5), at(p.waist, 3, -7.5), at(p.waist, 3, 7.5), at(p.pelvis, 4.5, 10.5)));
    else lines.push(seg(v, at(p.pelvis, hemAt)));
  }
  if (!o.coat && !fit) lines.push(seg(at(p.pelvis, 4.5, -16), at(p.pelvis, 4.5, 16)));
  s += thin(lines);

  // sleeves and hands
  for (const [side, arm, name] of [[-1, p.armL, "armL"], [1, p.armR, "armR"]]) {
    const sh = at(g.S, 7, side * (p.shW / k - 5.5));
    const fore = norm(sub(arm[1], arm[0]));
    const hand = ribbon([arm[1], add(arm[1], mul(fore, 7.5 * k))], R([4.3, 3.4]), 5);
    const sleeve = ribbon(bend(sh, arm[0], arm[1]), R(bendR(8, 6.9, 5.9)), 6);
    const cuff = [add(arm[1], mul(fore, -3.5 * k)), [-fore[1], fore[0]]];
    const hands = [hand];
    if (p.point === name) hands.push(ribbon([add(arm[1], mul(fore, 6 * k)), add(arm[1], mul(fore, 16 * k))], R([2.1, 1.6]), 4));
    s += (fit === "suit" ? haloed(hands, w * 0.5) : outlined(hands, w)) + wrap([sleeve], w);
    // no seam where the sleeve meets the shoulder
    const dot = `<circle cx="${f(sh[0])}" cy="${f(sh[1])}" r="${f(11.5 * k * (o.fat ?? 1))}"/>`;
    s += `<g clip-path="url(#${clip})" style="stroke:none"><g style="fill:var(--${dark ? "i" : "p"})">${dot}</g>${cloth === "tone" ? `<g style="fill:url(#tone)">${dot}</g>` : ""}</g>`;
    s += thin([seg(add(cuff[0], mul(cuff[1], 5.4 * k)), add(cuff[0], mul(cuff[1], -5.4 * k)))]);
    if (fit === "suit") {
      const up = norm(sub(arm[0], sh));
      const across = [-up[1], up[0]];
      const band = lerp(sh, arm[0], 0.56);
      // forearm guard, then a big pauldron with a black band at its edge
      s += outlined([ribbon([lerp(arm[0], arm[1], 0.22), lerp(arm[0], arm[1], 0.8)], R([7.2, 6.4]), 5)], w * 0.7);
      s += outlined([ribbon([add(sh, mul(up, -3 * k)), lerp(sh, arm[0], 0.34), lerp(sh, arm[0], 0.62)], R([9.6, 10.8, 9.2]), 5, "end")], w * 0.8);
      s += `<g style="stroke:var(--i);fill:none;stroke-linecap:butt" stroke-width="${f(2.6 * k)}">${path(seg(add(band, mul(across, 8.6 * k)), add(band, mul(across, -8.6 * k))))}</g>`;
    }
  }
  s += after + thin(collar);
  s += headArt(p.head, p.headR, p.tilt, p.view, o.head ?? o.hair ?? "full", w * 0.8, p.mouth);
  if (o.sketch) s += `<g style="fill:none" stroke-width="0.75" filter="url(#wob2)">${all.map((d) => path(d)).join("")}</g>`;
  return s;
}

// ---------- sheet ----------

const CELL = 190;
const SHEET_W = 180 + CELL * 3;
const SHEET_H = 250;

function sheet(skin, tune = (p) => p, k = 3.3) {
  let s = "";
  // face, large
  const big = tune({ ...HELLO, ground: 0, tilt: 3, armL: [[72, 100], [70, 128]], armR: [[121, 100], [124, 128]] });
  const face = xform(big, (v) => add([88, 90], mul(sub(v, big.head), k)), 0, k);
  s += `<clipPath id="pc${(sheet.n = (sheet.n ?? 0) + 1)}"><rect x="2" y="2" width="174" height="226"/></clipPath><g clip-path="url(#pc${sheet.n})">${skin(face, { k, wk: 1.5 })}</g>`;
  // poses
  const shift = (p, dx) => xform(p, (v) => [v[0] + dx, v[1]]);
  s += `<g class="floor">${path(`M${180 + 26},228 h${CELL - 52} M${180 + CELL + 26},228 h${CELL - 52}`)}</g>`;
  s += skin(shift(tune(COMMAND), 180));
  s += skin(shift(tune(HELLO), 180 + CELL));
  s += skin(spin(shift(tune(FLAIL), 180 + CELL * 2), -42, [180 + CELL * 2 + 96, 112]));
  s += `<g class="lab"><text x="88" y="245">Face</text><text x="${180 + CELL / 2}" y="245">Giving the order</text><text x="${180 + CELL * 1.5}" y="245">Hello</text><text x="${180 + CELL * 2.5}" y="245">Falling</text></g>`;
  return s;
}

const styles = [
  {
    tag: "Now",
    name: "Stick figure",
    desc: "What the storyboard uses. One line weight, a circle for a head.",
    good: "Nothing to get wrong.",
    hard: "Looks plotted, not drawn.",
    art: sheet(skinStick),
  },
  {
    tag: "Figure 1",
    name: "Ink gesture",
    desc: "Still a stick figure at heart. But each limb is a brush stroke that swells and tapers, the spine curves, and the head is a real head.",
    good: "Reads at tiny sizes. Cheapest to animate.",
    hard: "No clothes, no hands. Limited acting.",
    art: sheet(skinInk),
  },
  {
    tag: "Figure 2",
    name: "Clean volumes",
    desc: "A body with weight: hoodie, trousers, shoes, mitten hands. Even outline. Black only on hair and shoes.",
    good: "Reads as a person. Clothes can change per page, like hiking gear.",
    hard: "More to draw for every pose.",
    art: sheet((p, o) => skinVolumes(p, o)),
  },
  {
    tag: "Figure 3",
    name: "Spot black",
    desc: "The same body with a black hoodie. Big black shapes steer the eye, the way manga pages use them.",
    good: "Strong silhouette against busy line-art backgrounds.",
    hard: "Black overlapping black needs care in every pose.",
    art: sheet((p, o) => skinVolumes(p, { ...o, dark: true })),
  },
  {
    tag: "Figure 4",
    name: "Long and loose",
    desc: "Taller, smaller head, long coat. Thin line with a second sketchy pass left in, like a sketchbook page.",
    good: "The most art-school of the set.",
    hard: "Messy at small sizes. Hardest to keep consistent.",
    art: sheet(
      (p, o) => skinVolumes(p, { ...o, w: 1.25, coat: true, sketch: true, hair: "loose" }),
      (p) => reprop(p, { leg: 1.2, arm: 1.08, head: 0.84 }),
    ),
  },
  {
    tag: "Wildcard",
    name: "Small and round",
    desc: "Big head, short body. The face and glasses do the acting.",
    good: "Your face reads from across the room. Good for the comedy beats.",
    hard: "Cute, not cool. The bridge scene loses its swagger.",
    art: sheet(
      (p, o) => skinVolumes(p, { ...o, fat: 1.12 }),
      (p) => reprop(p, { leg: 0.5, arm: 0.6, torso: 0.62, head: 1.7, width: 0.86 }),
      2.1,
    ),
  },
];

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Figure drawing tests</title>
<style>
  :root { --paper: #fff; --ink: #242422; --muted: #696963; --rule: #deded8; --i: #242422; --p: #fff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  main { width: min(1180px, calc(100% - 2 * clamp(16px, 4vw, 48px))); margin: 0 auto; padding: clamp(28px, 5vw, 56px) 0 80px; }
  h1 { margin: 0; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 30px; font-weight: 400; letter-spacing: -0.03em; line-height: 1.1; }
  .lede { margin: 10px 0 0; max-width: 640px; color: var(--muted); font-size: 16px; }
  .style { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 24px; padding: 28px 0; border-top: 1px solid var(--rule); margin-top: 28px; }
  .style + .style { margin-top: 0; }
  .tag { margin: 0 0 6px; font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  h2 { margin: 0 0 8px; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 23px; font-weight: 400; letter-spacing: -0.02em; line-height: 1.15; }
  .about p { margin: 0 0 10px; font-size: 15px; }
  .about .k { display: block; font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  svg.sheet { display: block; width: 100%; height: auto; border: 1.5px solid var(--ink); }
  .ink { fill: none; stroke: var(--i); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ink .pf { fill: var(--p); }
  .ink .k { fill: var(--i); }
  .ink .ki { fill: var(--i); stroke: none; }
  .ink .floor { stroke: var(--rule); stroke-width: 1.5; }
  .lab text { font: 11px "Helvetica Neue", Arial, sans-serif; fill: var(--muted); text-anchor: middle; stroke: none; }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
  @media (max-width: 860px) { .style { grid-template-columns: 1fr; gap: 14px; } }
</style>
</head>
<body>
<svg class="defs" aria-hidden="true">
  <defs>
    <filter id="wob" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="wob2" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="29" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
</svg>
<main>
  <h1>Figure drawing tests</h1>
  <p class="lede">The same character in the same three poses, drawn six ways. Glasses and hair stay. Shading is left out on purpose so you can judge the drawing itself.</p>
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
    <svg class="sheet" viewBox="0 0 ${SHEET_W} ${SHEET_H}" role="img" aria-label="${st.name}: face, giving the order, hello, falling">
      <rect width="${SHEET_W}" height="${SHEET_H}" style="fill:var(--p)"/>
      <g class="ink" filter="url(#wob)">${st.art}</g>
    </svg>
  </section>`,
  )
  .join("\n")}
</main>
</body>
</html>
`;

// Only write the planning sheet when this file is run directly, not when the site imports it.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), "../../storyboard", "figures.html");
  writeFileSync(out, html);
  console.log(`wrote ${out} (${styles.length} styles, ${Math.round(html.length / 1024)} KB)`);
}
