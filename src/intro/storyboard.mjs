// Draws the menu storyboard as still line-art panels.
// Run: node src/intro/storyboard.mjs   ->   writes storyboard/index.html
// The site's intro (src/components/Intro.astro) imports the scene functions from here, so the
// planning sheet and the real thing are drawn by the same code.

import { writeFileSync } from "node:fs";
import { skinVolumes, headArt, COMMAND, HELLO } from "./figures.mjs";
import { portrait, EXPR } from "./portrait.mjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const W = 640;
export const H = 360;
const f = (v) => +v.toFixed(1);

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
const pl = (list, cls = "") => `<polyline points="${pts(list)}"${cls ? ` class="${cls}"` : ""}/>`;
const pg = (list, cls = "") => `<polygon points="${pts(list)}"${cls ? ` class="${cls}"` : ""}/>`;
const ln = (x1, y1, x2, y2, cls = "") =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"${cls ? ` class="${cls}"` : ""}/>`;
const rect = (x, y, w, h, rx = 0, cls = "") =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${rx ? ` rx="${rx}"` : ""}${cls ? ` class="${cls}"` : ""}/>`;
const circ = (x, y, r, cls = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"${cls ? ` class="${cls}"` : ""}/>`;
const path = (d, cls = "") => `<path d="${d}"${cls ? ` class="${cls}"` : ""}/>`;

/** Smooth line through points. */
function smooth(list, cls = "") {
  let d = `M${f(list[0][0])},${f(list[0][1])}`;
  for (let i = 1; i < list.length - 1; i++) {
    const mx = (list[i][0] + list[i + 1][0]) / 2;
    const my = (list[i][1] + list[i + 1][1]) / 2;
    d += ` Q${f(list[i][0])},${f(list[i][1])} ${f(mx)},${f(my)}`;
  }
  const last = list[list.length - 1];
  d += ` L${f(last[0])},${f(last[1])}`;
  return path(d, cls);
}

// ---------- characters ----------

/**
 * Head. view: "plain" (generic), "front" (you: hair + glasses), "back" (you: hair only).
 * Drawn in units of the head radius so it can be rotated for tumbling.
 */
function head(x, y, r, view = "plain", rot = 0) {
  let s = `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${r})" stroke-width="${+(2.4 / r).toFixed(3)}">`;
  s += `<circle r="1" class="pf"/>`;
  if (view === "front") {
    s += path(
      "M-1.1,-0.12 C-1.34,-1.08 -0.56,-1.52 0.05,-1.33 C0.72,-1.56 1.34,-0.98 1.1,-0.12 C0.88,-0.56 0.46,-0.72 0.1,-0.58 C-0.3,-0.42 -0.76,-0.58 -1.1,-0.12 Z",
      "k",
    );
    s += `<rect x="-0.8" y="-0.26" width="0.66" height="0.5" rx="0.14" class="pf"/>`;
    s += `<rect x="0.14" y="-0.26" width="0.66" height="0.5" rx="0.14" class="pf"/>`;
    s += path("M-0.14,-0.06 L0.14,-0.06 M-0.8,-0.08 L-1,-0.16 M0.8,-0.08 L1,-0.16");
    s += `<circle cx="-0.47" cy="0" r="0.07" class="k"/><circle cx="0.47" cy="0" r="0.07" class="k"/>`;
    s += path("M-0.2,0.56 Q0,0.68 0.2,0.56");
  } else if (view === "back") {
    s += path(
      "M-1.12,0.45 C-1.4,-1.08 -0.56,-1.5 0.05,-1.33 C0.72,-1.56 1.4,-1.02 1.12,0.45 C0.75,1.02 -0.75,1.02 -1.12,0.45 Z",
      "k",
    );
    s += path("M-0.55,-1.2 L-0.7,-1.62 L-0.3,-1.3 M0.0,-1.3 L0.08,-1.7 L0.3,-1.3 M0.55,-1.2 L0.86,-1.52 L0.8,-1.05");
  }
  return s + "</g>";
}

/**
 * Stick person from joints.
 * j: { head, sh, hip, la:[elbow,hand], ra:[elbow,hand], ll:[knee,foot], rl:[knee,foot] }
 */
function person(j, o = {}) {
  const r = o.r ?? 12;
  let s = "";
  s += pl([j.head, j.sh, j.hip]);
  if (j.la) s += pl([j.sh, ...j.la]);
  if (j.ra) s += pl([j.sh, ...j.ra]);
  if (j.ll) s += pl([j.hip, ...j.ll]);
  if (j.rl) s += pl([j.hip, ...j.rl]);
  for (const leg of [j.ll, j.rl]) {
    if (!leg || o.feet === false) continue;
    const foot = leg[leg.length - 1];
    const dir = o.footDir ?? (foot[0] < j.hip[0] ? -1 : 1);
    s += ln(foot[0], foot[1], foot[0] + dir * r * 0.55, foot[1]);
  }
  s += head(j.head[0], j.head[1], r, o.view ?? "plain", o.rot ?? 0);
  return s;
}

/** A ball of scribble. */
function tangle(cx, cy, rx, ry, count, R) {
  const p = [];
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2;
    const k = 0.35 + R() * 0.65;
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(p);
}

/** Stand-in crew member: a scribble head on a scribble body. */
function crew(x, y, s, seed) {
  const R = rng(seed);
  return `<g stroke-width="1.2">${tangle(x, y - s * 2, s * 9, s * 9, 11, R)}${tangle(x, y + s * 32, s * 15, s * 24, 22, R)}</g>`;
}

/** Hiking backpack with a bedroll on top. */
function pack(x, y, rot = 0, s = 1) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${s})" stroke-width="${+(2.4 / s).toFixed(3)}">
    ${rect(-29, 2, 9, 22, 3, "pf")}
    ${rect(-20, -24, 40, 52, 9, "pf")}
    ${path("M-20,-10 Q0,-22 20,-10")}
    ${rect(-23, -42, 46, 15, 7.5, "pf")}
    ${path("M-12,-42 L-12,-27 M12,-42 L12,-27 M-23,-34.5 q-4,0 -4,4")}
    ${rect(-12, 2, 24, 18, 4)}
    ${path("M-5,-4 L5,-4 M0,-10 L0,-4")}
    ${path("M20,-8 q11,8 4,30")}
  </g>`;
}

// ---------- the bridge ----------

function stars() {
  const R = rng(7);
  let s = "";
  for (let i = 0; i < 54; i++) {
    const x = R() * 640;
    const y = 24 + R() * 150;
    if (x > 345 && x < 405 && y > 92 && y < 128) continue;
    s += circ(x, y, 0.35 + Math.pow(R(), 2.2) * 1.2, "k");
  }
  for (const [x, y, r] of [
    [120, 70, 6],
    [470, 60, 7],
    [520, 150, 5],
    [250, 150, 5],
    [360, 84, 4],
  ]) {
    s += `<g stroke-width="1.3">${ln(x - r, y, x + r, y)}${ln(x, y - r, x, y + r)}</g>`;
  }
  return s;
}

function streaks() {
  const R = rng(21);
  const cx = 320;
  const cy = 130;
  let s = "";
  for (let i = 0; i < 190; i++) {
    const a = R() * Math.PI * 2;
    const r1 = 14 + Math.pow(R(), 0.7) * 250;
    const len = 10 + r1 * (0.25 + R() * 0.55);
    const sx = 1.35;
    s += `<line x1="${f(cx + Math.cos(a) * r1 * sx)}" y1="${f(cy + Math.sin(a) * r1)}" x2="${f(cx + Math.cos(a) * (r1 + len) * sx)}" y2="${f(cy + Math.sin(a) * (r1 + len))}" stroke-width="${f(0.8 + (r1 / 250) * 1.8)}"/>`;
  }
  return s;
}

// The bridge is a round room drawn with a real camera, so every curve agrees.
// Units are metres. Camera sits behind the commander, looking at the far wall.
const CAM = { z: -4.2, eye: 1.7, f: 330, cx: 320, cy: 130 };
const ROOM = { r: 5, top: 4, sill: 0.8, head: 3.4, span: 68 };
const proj = ([x, y, z]) => {
  const d = z - CAM.z;
  return [CAM.cx + (CAM.f * x) / d, CAM.cy - (CAM.f * (y - CAM.eye)) / d];
};
const depth = (z) => CAM.f / (z - CAM.z); // pixels per metre at that distance
const rad = (deg) => (deg * Math.PI) / 180;
const onRing = (r, deg, y) => [r * Math.sin(rad(deg)), y, r * Math.cos(rad(deg))];
const arc3 = (r, a0, a1, y, n = 40) => Array.from({ length: n + 1 }, (_, i) => proj(onRing(r, a0 + ((a1 - a0) * i) / n, y)));
const dOf = (list, close = false) => "M" + list.map((p) => `${f(p[0])},${f(p[1])}`).join(" L") + (close ? " Z" : "");
const pe = (d, attrs = "") => `<path d="${d}" ${attrs}/>`;

/** A rounded rectangle laid on the curved wall, then projected. */
function wallPanel(a0, a1, y0, y1, corner, grow = 0) {
  const R = ROOM.r;
  const s0 = rad(a0) * R - grow;
  const s1 = rad(a1) * R + grow;
  const b = y0 - grow;
  const t = y1 + grow;
  const c = corner + grow;
  const out = [];
  const edge = (p, q, n) => { for (let i = 0; i <= n; i++) out.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]); };
  const turn = (cx, cy, from) => { for (let i = 1; i < 8; i++) { const a = rad(from + (90 * i) / 8); out.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]); } };
  edge([s0 + c, t], [s1 - c, t], 48);
  turn(s1 - c, t - c, 90 - 90 * 2 + 90); // top right
  out.length -= 7;
  for (let i = 1; i < 8; i++) { const a = rad(90 - (90 * i) / 8); out.push([s1 - c + Math.cos(a) * c, t - c + Math.sin(a) * c]); }
  edge([s1, t - c], [s1, b + c], 6);
  for (let i = 1; i < 8; i++) { const a = rad(0 - (90 * i) / 8); out.push([s1 - c + Math.cos(a) * c, b + c + Math.sin(a) * c]); }
  edge([s1 - c, b], [s0 + c, b], 48);
  for (let i = 1; i < 8; i++) { const a = rad(-90 - (90 * i) / 8); out.push([s0 + c + Math.cos(a) * c, b + c + Math.sin(a) * c]); }
  edge([s0, b + c], [s0, t - c], 6);
  for (let i = 1; i < 8; i++) { const a = rad(180 - (90 * i) / 8); out.push([s0 + c + Math.cos(a) * c, t - c + Math.sin(a) * c]); }
  return out.map(([sArc, y]) => proj([R * Math.sin(sArc / R), y, R * Math.cos(sArc / R)]));
}

/**
 * A curved control desk. The top slopes up and away from whoever uses it, so we see its face.
 * c = centre of the arc on the floor plan [x, z]; r0 = user side, r1 = far side.
 */
function desk(c, r0, r1, a0, a1, o = {}) {
  const base = o.base ?? 0;
  const lo = base + (o.lo ?? 0.95);
  const hi = base + (o.hi ?? 1.25);
  const at = (r, deg, y) => proj([c[0] + r * Math.sin(rad(deg)), y, c[1] + r * Math.cos(rad(deg))]);
  const arc = (r, y, n = 30) => Array.from({ length: n + 1 }, (_, i) => at(r, a0 + ((a1 - a0) * i) / n, y));
  const top = (deg, t) => at(r0 + (r1 - r0) * t, deg, lo + (hi - lo) * t);
  let s = "";
  // end caps, then the upright face on the user's side, then the sloped top
  for (const a of [a0, a1]) s += pe(dOf([at(r0, a, base), at(r0, a, lo), at(r1, a, hi), at(r1, a, base)], true), `class="pf"`);
  s += pe(dOf([...arc(r0, lo), ...arc(r0, base).reverse()], true), `class="pf"`);
  s += pe(dOf(arc(r0, base + 0.22)), `stroke-width="1"`);
  s += pe(dOf([...arc(r0, lo), ...arc(r1, hi).reverse()], true), `class="pf"`);
  // screens and rows of keys on the top
  for (const [p0, p1, kind] of o.panels ?? []) {
    const q0 = a0 + (a1 - a0) * p0;
    const q1 = a0 + (a1 - a0) * p1;
    if (kind === "screen") {
      const n = 6;
      const edge = (t) => Array.from({ length: n + 1 }, (_, i) => top(q0 + ((q1 - q0) * i) / n, t));
      s += pe(dOf([...edge(0.22), ...edge(0.82).reverse()], true), `class="k scr" stroke-width="1"`);
    } else {
      for (const t of [0.3, 0.52, 0.74]) s += pe(dOf(Array.from({ length: 5 }, (_, i) => top(q0 + ((q1 - q0) * i) / 4, t))), `class="keys" stroke-width="1.6" stroke-dasharray="2.2 2.6"`);
    }
  }
  return s;
}

/**
 * A ball of scribble for a head or shoulders: one line that goes round and round, drifting in and
 * out so it fills the shape. Short turns keep the smoothed line out near the edge.
 */
function yarn(cx, cy, rx, ry, count, R, lo = 0.5, cls = "") {
  const p = [];
  let a = R() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    a += rad(52 + R() * 50);
    const k = lo + R() * (1.12 - lo);
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(p, cls);
}

/**
 * A seated scribble crew member in a high-backed chair, seen from behind, as separate pieces so
 * the site can animate them. `frames` are redraws of the same scribble for a boiling line.
 */
function seatedParts(r, deg, seed, base = 0) {
  const p = onRing(r, deg, base);
  const m = depth(p[2]); // pixels per metre here
  const [x, y] = proj(p);
  const up = (h) => y - h * m;
  const frames = [0, 1, 2].map((k) => {
    const R = rng(k ? seed * 31 + k * 7 : seed);
    return { body: yarn(x, up(1.03), 0.26 * m, 0.17 * m, 50, R, 0.4), head: yarn(x, up(1.32), 0.15 * m, 0.16 * m, 26, R, 0.78, "k") };
  });
  // chair foot and post
  const foot =
    `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(0.26 * m)}" ry="${f(0.26 * m * 0.22)}" class="pf" stroke-width="1.2"/>` +
    pe(`M${f(x)},${f(y)} L${f(x)},${f(up(0.45))}`, `stroke-width="1.6"`);
  const seat = `<rect x="${f(x - 0.27 * m)}" y="${f(up(0.5))}" width="${f(0.54 * m)}" height="${f(0.09 * m)}" rx="${f(0.03 * m)}" class="pf" stroke-width="1.3"/>`;
  const back =
    `<rect x="${f(x - 0.2 * m)}" y="${f(up(0.96))}" width="${f(0.4 * m)}" height="${f(0.44 * m)}" rx="${f(0.1 * m)}" class="pf" stroke-width="1.4"/>` +
    pe(`M${f(x - 0.1 * m)},${f(up(0.82))} h${f(0.2 * m)}`, `stroke-width="1"`);
  return { x, m, pivot: [x, up(0.45)], headAt: [x, up(1.2)], top: up(1.5), side: Math.sign(deg), foot, frames, seat, back };
}
const crewStill = (c) => c.foot + `<g stroke-width="1.2">${c.frames[0].body}${c.frames[0].head}</g>` + c.seat + c.back;

/** The bridge as separate layers, back to front, so the site can animate between them. */
export function bridgeParts(id) {
  const { r: R, top, sill, head, span } = ROOM;
  const glass = dOf(wallPanel(-span, span, sill, head, 0.55), true);
  const rim = dOf(wallPanel(-span, span, sill, head, 0.55, 0.2), true);
  const clip = `<clipPath id="${id}-clip">${pe(glass)}</clipPath>`;

  // wall: where it meets the ceiling and the floor, then the window rim
  let wall = pe(dOf(arc3(R, -86, 86, top, 60))) + pe(dOf(arc3(R, -86, 86, 0, 60)));
  wall += pe(dOf(arc3(R, -86, 86, top - 0.22, 60)), `stroke-width="1"`);
  wall += pe(rim, `class="pf"`);

  // outside: a planet to go with the stars
  const disc = (r, attrs) => `<circle cx="236" cy="512" r="${r}" ${attrs}/>`;
  const planet = disc(400, `class="kp"`) + disc(400, `style="fill:url(#tone);stroke:none"`) + disc(400, `style="fill:none"`) + disc(409, `style="fill:none" stroke-width="0.9"`);

  let s = "";
  // ribs: upright posts set around the curve, so they bunch up toward the sides
  for (const a of [-58, -40, -14, 14, 40, 58]) {
    const w = 0.9;
    s += pe(dOf([...[sill, head].map((y) => proj(onRing(R, a - w, y))), ...[head, sill].map((y) => proj(onRing(R, a + w, y)))], true), `class="k" stroke-width="1"`);
  }
  s += pe(glass, `stroke-width="2.4"`);

  // wall screens past each end of the glass
  for (const sd of [-1, 1]) {
    const q = [[74, 2.6], [83, 2.6], [83, 1.5], [74, 1.5]].map(([a, y]) => proj(onRing(R, sd * a, y)));
    s += pe(dOf(q, true), `class="pf"`);
    s += pe(dOf([proj(onRing(R, sd * 76, 2.3)), proj(onRing(R, sd * 81, 2.3))]) + " " + dOf([proj(onRing(R, sd * 76, 2.0)), proj(onRing(R, sd * 79.5, 2.0))]), `stroke-width="1.2"`);
  }

  // ceiling: a light ring overhead, beams out to the wall
  s += pe(dOf(arc3(2.6, -64, 64, top, 50))) + pe(dOf(arc3(2.2, -70, 70, top, 50)), `stroke-width="1.1"`);
  for (const a of [-58, -40, -14, 14, 40, 58]) s += pe(dOf([proj(onRing(2.6, a, top)), proj(onRing(R, a, top))]), `stroke-width="1.3"`);

  // floor: an inlaid ring and seams that fan out from the middle of the room
  s += pe(dOf(arc3(2.45, -86, 86, 0, 50)), `stroke-width="1"`);
  for (const a of [-62, -20, 0, 20, 62]) s += pe(dOf([proj(onRing(2.45, a, 0)), proj(onRing(a === 0 ? R : 3.4, a, 0))]), `stroke-width="1"`);

  const fittings = s;

  // helm and navigation ahead of the commander, then the side stations against the wall
  const stations = [];
  for (const sd of [-1, 1]) {
    const [a0, a1] = sd < 0 ? [-56, -30] : [30, 56];
    stations.push({ desk: desk([0, 0], 3.45, 4.0, a0, a1, { panels: [[0.1, 0.42, "screen"], [0.52, 0.9, "keys"]] }), crew: seatedParts(2.95, sd * 43, sd < 0 ? 5 : 12) });
  }
  for (const sd of [-1, 1]) {
    const [a0, a1] = sd < 0 ? [-84, -62] : [62, 84];
    stations.push({ desk: desk([0, 0], 4.25, 4.85, a0, a1, { panels: [[0.12, 0.5, "screen"], [0.6, 0.92, "keys"]] }), crew: seatedParts(3.7, sd * 72, sd < 0 ? 3 : 9) });
  }

  s = "";
  // dais: a low round step under the commander
  const Z = -0.4;
  const DZ = -0.3;
  const ring = (y, a0, a1, r = 1.45) => Array.from({ length: 41 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / 40); return proj([Math.sin(a) * r, y, DZ + Math.cos(a) * r]); });
  s += pe(dOf([...ring(0.2, 90, 270), ...ring(0, 270, 90)], true), `class="pf"`);
  s += pe(dOf(ring(0.2, 0, 360), true), `class="pf"`);
  s += pe(dOf(ring(0.2, 0, 360, 1.3), true), `stroke-width="1"`);
  // command console: wraps around the front of the commander at waist height
  s += desk([0, Z], 0.8, 1.15, -56, 56, { base: 0.2, lo: 0.85, hi: 1.2, panels: [[0.06, 0.2, "keys"], [0.24, 0.42, "screen"], [0.58, 0.76, "screen"], [0.8, 0.94, "keys"]] });
  const front = s;
  const k = (depth(Z) * 1.78) / 195;
  const feet = proj([0, 0.2, Z]);
  const figure = `<g transform="translate(${f(feet[0] - 96 * k)} ${f(feet[1] - 222 * k)}) scale(${f(k * 100) / 100})">${skinVolumes(COMMAND, { fit: "suit" })}</g>`;
  return { clip, glass, wall, stars: stars(), planet, streaks: streaks(), fittings, stations, front, figure, feet, vanish: [CAM.cx, CAM.cy] };
}

/** The whole bridge as one still drawing. view: "stars" or "streaks". */
export function bridge(view, id, o = {}) {
  const b = bridgeParts(id);
  const sky = view === "stars" ? b.stars + b.planet : b.streaks;
  return (
    b.clip +
    b.wall +
    `<g clip-path="url(#${id}-clip)">${pe(b.glass, `class="kp"`)}${sky}</g>` +
    b.fittings +
    b.stations.map((st) => st.desk + crewStill(st.crew)).join("") +
    b.front +
    (o.figure !== false ? b.figure : "")
  );
}

function bubble(x, y, w, h, tail, text) {
  const d = `M${x + 10},${y} H${x + w - 10} Q${x + w},${y} ${x + w},${y + 10} V${y + h - 10} Q${x + w},${y + h} ${x + w - 10},${y + h} H${x + 44} L${tail[0]},${tail[1]} L${x + 24},${y + h} H${x + 10} Q${x},${y + h} ${x},${y + h - 10} V${y + 10} Q${x},${y} ${x + 10},${y} Z`;
  return { shape: path(d, "pf"), text: `<text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" class="say">${text}</text>` };
}

// ---------- the room ----------

export const SCREEN = { x: 280, y: 112, w: 160, h: 90 };

/** The window on the left wall: whole, or with a hole punched through it. */
export function roomWindow(broken) {
  let s = rect(60, 70, 110, 120, 0, "pf");
  if (broken) {
    s += pg(
      [[92, 108], [112, 96], [124, 112], [146, 104], [140, 128], [156, 144], [134, 150], [128, 170], [110, 156], [88, 164], [96, 140], [80, 126]],
      "pf",
    );
    s += path("M92,108 L70,84 M146,104 L164,80 M156,144 L170,152 M128,170 L134,190 M88,164 L66,182 M80,126 L60,122");
    s += pl([[60, 176], [84, 170]]) + pl([[150, 176], [170, 168]]);
  } else {
    s += ln(115, 70, 115, 190) + ln(60, 130, 170, 130);
    s += pl([[60, 176], [78, 160], [92, 170], [115, 148], [136, 168], [152, 156], [170, 172]], "thin");
    s += circ(146, 92, 7, "thin");
  }
  return s;
}

export function room(o = {}) {
  let s = "";
  // wall meets floor
  s += ln(0, 262, 640, 262);
  s += roomWindow(o.window === "broken");
  s += ln(52, 190, 178, 190);
  // shelf and plant
  s += ln(528, 118, 622, 118) + pl([[540, 118], [540, 128], [548, 118]]) + pl([[610, 118], [610, 128], [602, 118]]);
  s += rect(540, 90, 9, 28) + rect(549, 84, 8, 34) + rect(557, 94, 10, 24) + path("M570,118 L580,90 L588,92 L579,118");
  s += pg([[598, 104], [616, 104], [613, 118], [601, 118]], "pf") + path("M607,104 C600,90 596,86 592,84 M607,104 C608,88 612,82 616,78 M607,104 C614,94 620,94 624,92");
  // desk
  s += rect(188, 214, 314, 8, 0, "pf");
  s += ln(202, 222, 202, 300) + ln(488, 222, 488, 300);
  s += rect(432, 222, 56, 52) + ln(432, 248, 488, 248) + ln(456, 235, 464, 235) + ln(456, 261, 464, 261);
  // lamp, mug, books
  s += path("M204,214 h28 M218,214 L212,182 L238,164") + pg([[232, 156], [246, 164], [258, 186], [232, 180]], "pf");
  s += rect(250, 200, 13, 14, 2, "pf") + path("M263,203 q7,0 6,5 q-1,4 -6,3");
  s += rect(452, 208, 38, 6, 0, "pf") + rect(456, 202, 30, 6, 0, "pf");
  // monitor
  s += rect(SCREEN.x - 6, SCREEN.y - 6, SCREEN.w + 12, SCREEN.h + 12, 4, "pf");
  s += `<clipPath id="${o.id}-scr"><rect x="${SCREEN.x}" y="${SCREEN.y}" width="${SCREEN.w}" height="${SCREEN.h}"/></clipPath>`;
  if (o.screen !== false) s += `<g clip-path="url(#${o.id}-scr)"><use href="#bridge-jump" transform="translate(${SCREEN.x} ${SCREEN.y}) scale(${SCREEN.w / W})"/></g>`;
  s += rect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
  s += rect(352, 208, 16, 6, 0, "pf") + ln(334, 214, 386, 214);
  return s;
}

// The wall to the right of the desk wall. For About the camera turns a quarter turn to face it: a projector on
// a stool throws a picture on the wall, and the page lays the About text over that picture.
// It is drawn face on, in the same 640 by 360 frame, as the camera sees it once it has turned.
// `eye`: how far the camera stands from each wall. It puts the corner between the two walls that far to the
// right of the middle of the desk wall, and that far to the left of the middle of this one.
export const ABOUT = { eye: 440, floor: 262, screen: { x: 120, y: 22, w: 400, h: 225 } };

export function aboutWall() {
  const { x, y, w, h } = ABOUT.screen;
  const cx = x + w / 2;
  const top = 292; // top of the projector
  const R = rng(23);
  // the thrown picture: black, with stars
  let s = `<rect id="b-screen" x="${x}" y="${y}" width="${w}" height="${h}" class="k"/>`;
  for (let i = 0; i < 56; i++) s += circ(x + 6 + R() * (w - 12), y + 6 + R() * (h - 12), 0.4 + Math.pow(R(), 2.4) * 1.1, "kp");
  // the edges of the beam, from the lens to the picture's lower corners
  s += ln(cx - 18, top + 1, x + 2, y + h + 3, "thin") + ln(cx + 18, top + 1, x + w - 2, y + h + 3, "thin");
  // stool
  s += ln(cx - 36, top + 36, cx - 45, top + 86) + ln(cx + 36, top + 36, cx + 45, top + 86) + ln(cx - 41, top + 62, cx + 41, top + 62);
  s += rect(cx - 47, top + 30, 94, 7, 2, "pf");
  // projector, seen from behind: vents, a light, and a cable off to the wall
  s += path(`M${cx + 30},${top + 22} C${cx + 62},${top + 24} ${cx + 52},${top + 46} ${cx + 84},${top + 42} S${cx + 132},${top - 10} ${cx + 168},${ABOUT.floor + 4}`);
  s += rect(cx - 34, top, 68, 30, 5, "pf");
  for (let i = 0; i < 5; i++) s += ln(cx - 24, top + 7 + i * 4, cx + 6, top + 7 + i * 4, "thin");
  s += circ(cx + 22, top + 9, 1.7, "k") + rect(cx + 15, top + 16, 14, 7, 1.5);
  s += rect(cx - 27, top + 30, 8, 2.5, 1, "k") + rect(cx + 19, top + 30, 8, 2.5, 1, "k");
  return s;
}

function chairBase() {
  const hub = [320, 303];
  const ends = [234, 306, 162, 18, 90].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [320 + Math.cos(a) * 36, 313 + Math.sin(a) * 10, Math.sin(a)];
  });
  let s = "";
  for (const [x, y, depth] of ends) {
    const r = 2.6 + depth * 0.7;
    s += ln(hub[0], hub[1], x, y) + `<ellipse cx="${f(x)}" cy="${f(y + r + 0.5)}" rx="${f(r * 1.25)}" ry="${f(r)}" class="pf"/>`;
  }
  s += ln(320, 270, 320, 303) + `<ellipse cx="320" cy="303" rx="5" ry="2.4" class="k"/>`;
  return s;
}

// Poses for the small figure, in panel coordinates.
const BODY = { headR: 13, shW: 17, hipW: 6.5, tilt: 0 };
const SIT_BACK = {
  ...BODY, view: "back",
  head: [320, 177], neck: [320, 192], chest: [320, 207], waist: [320, 233], pelvis: [320, 257],
  armL: [[288, 229], [303, 217]], armR: [[352, 229], [337, 217]],
  legL: [[298, 271], [295, 293]], legR: [[342, 271], [345, 293]],
};
const SIT_HIT = {
  ...BODY, view: "back", tilt: 14,
  head: [329, 179], neck: [325, 194], chest: [323, 208], waist: [321, 234], pelvis: [320, 257],
  armL: [[297, 196], [285, 171]], armR: [[349, 202], [367, 181]],
  legL: [[294, 268], [280, 292]], legR: [[346, 268], [362, 290]],
};
const FALL = {
  ...BODY, view: "front", mouth: "o", tilt: 210,
  head: [296, 227], neck: [304, 212], chest: [312, 198], waist: [324, 178], pelvis: [336, 160],
  armR: [[280, 196], [258, 214]], armL: [[340, 218], [364, 240]],
  legR: [[314, 128], [290, 108]], legL: [[366, 138], [390, 112]],
};
const LAND = {
  ...BODY, view: "front", mouth: "o", tilt: -90,
  head: [243, 316], neck: [258, 317], chest: [272, 318], waist: [300, 319], pelvis: [326, 320],
  armR: [[256, 296], [238, 286]], armL: [[278, 340], [262, 352]],
  legR: [[352, 306], [378, 312]], legL: [[354, 334], [380, 340]],
};

/** You at the desk, seen from behind. pose: "work" or "hit". */
export function seatedBack(pose = "work") {
  const p = seatedBackParts(pose);
  return p.figure + p.chair;
}

/** The same, with the person and the chair apart. Draw the person first: the chair goes over the legs. */
export function seatedBackParts(pose = "work") {
  // camera is behind: legs are beyond the seat, so the chair draws over them
  const figure = skinVolumes(pose === "hit" ? SIT_HIT : SIT_BACK, { fit: "home", heels: true });
  let chair = chairBase();
  chair += `<ellipse cx="320" cy="267" rx="38" ry="6.5" class="pf" stroke-width="2.6"/>`;
  chair += rect(295, 214, 50, 50, 10, "pf") + path("M305,226 h30 M305,236 h30");
  return { figure, chair };
}

function arrow(x1, y1, x2, y2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 9;
  const p1 = [x2 - Math.cos(a - 0.45) * h, y2 - Math.sin(a - 0.45) * h];
  const p2 = [x2 - Math.cos(a + 0.45) * h, y2 - Math.sin(a + 0.45) * h];
  return `<g class="cam">${ln(x1, y1, x2, y2)}<polyline points="${pts([p1, [x2, y2], p2])}" stroke-dasharray="none"/></g>`;
}

const note = (x, y, t, anchor = "start") => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="note">${t}</text>`;

function burst(x, y, r1, r2, nRays, seed) {
  const R = rng(seed);
  let s = "";
  for (let i = 0; i < nRays; i++) {
    const a = (i / nRays) * Math.PI * 2 + R() * 0.3;
    const k = 0.8 + R() * 0.5;
    s += ln(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2 * k, y + Math.sin(a) * r2 * k);
  }
  return s;
}

function pine(x, y, h) {
  const w = h * 0.36;
  return pl([
    [x, y - h],
    [x - w * 0.5, y - h * 0.62],
    [x - w * 0.2, y - h * 0.62],
    [x - w * 0.8, y - h * 0.3],
    [x - w * 0.3, y - h * 0.3],
    [x - w, y],
    [x + w, y],
    [x + w * 0.3, y - h * 0.3],
    [x + w * 0.8, y - h * 0.3],
    [x + w * 0.2, y - h * 0.62],
    [x + w * 0.5, y - h * 0.62],
    [x, y - h],
  ], "thin");
}

function cloud(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="${f(1.6 / s)}">${path(
    "M-30,8 H30 C42,8 42,-8 30,-8 C30,-22 8,-26 2,-14 C-6,-24 -24,-18 -22,-6 C-36,-8 -40,8 -30,8 Z",
  )}</g>`;
}

// ---------- the Adventures sequence, in pieces ----------

/** The slanted box on the right that the reaction still cuts into. */
export const CUT = [[474, 40], [640, 40], [640, 360], [436, 360]];
const HIT_SPEED = `<g class="thin">${ln(150, 120, 236, 146)}${ln(152, 134, 228, 158)}${ln(150, 148, 232, 172)}${ln(170, 108, 244, 134)}</g>`;
const HIT_SHARDS = pl([[178, 150], [186, 142], [192, 152]], "thin") + pl([[196, 176], [206, 172], [204, 184]], "thin") + pl([[168, 196], [176, 202], [166, 206]], "thin");
const hitBurst = () => burst(306, 170, 13, 26, 11, 4);

/** The trail you land on, back to front. Everything but the backpack, which the site drops in itself. */
function landParts() {
  let scene = "";
  scene += circ(526, 58, 20);
  scene += pl([[0, 150], [48, 112], [94, 138], [150, 70], [202, 122], [252, 96], [312, 140], [372, 84], [432, 132], [482, 112], [540, 146], [600, 104], [640, 128]]);
  scene += pl([[132, 92], [142, 100], [150, 90], [160, 100], [170, 92]], "thin") + pl([[354, 104], [364, 112], [372, 102], [382, 112], [392, 106]], "thin");
  scene += path("M0,182 Q120,152 240,178 T480,172 T640,162");
  scene += path("M96,206 C110,192 250,188 300,198 C330,206 300,220 240,222 C170,224 86,222 96,206 Z");
  scene += path("M130,204 h40 M190,210 h56 M150,214 h28 M236,202 h34", "thin");
  scene += pine(40, 232, 44) + pine(66, 240, 34) + pine(18, 244, 30) + pine(600, 230, 42) + pine(626, 240, 30);
  // trail
  scene += path("M120,360 C210,304 330,286 392,258 C424,244 470,232 540,222");
  scene += path("M500,360 C468,316 486,286 516,264 C536,250 560,240 590,232");
  // sign
  scene += ln(544, 190, 544, 230) + pg([[530, 192], [562, 192], [570, 199], [562, 206], [530, 206]], "pf");
  // hikers: pack, body, pole, then the marks by the waving hand
  const hikers = [
    {
      at: [432, 280],
      body: rect(423, 213, 18, 28, 5, "pf") + `<g transform="translate(473 185) scale(-0.42 0.42)">${skinVolumes(HELLO, { fit: "trail", head: "plain" })}</g>` + ln(438, 234, 441, 278),
      wave: path("M408,196 q-4,-5 -2,-10 M402,202 q-7,-7 -4,-16", "thin"),
    },
    {
      at: [482, 280],
      body: rect(473, 207, 18, 30, 5, "pf") + `<g transform="translate(441 185) scale(0.42)">${skinVolumes(HELLO, { fit: "trail", head: "plain" })}</g>` + ln(476, 234, 473, 279),
      wave: path("M506,196 q4,-5 2,-10 M512,202 q7,-7 4,-16", "thin"),
    },
  ];
  // you, flat on the trail
  const you = skinVolumes(LAND, { fit: "trail" });
  const thud = burst(300, 322, 62, 76, 14, 8).replace(/<line/g, '<line class="thin"');
  const dust = [path("M206,340 q-10,0 -8,-8 q-8,-6 2,-10 q2,-8 12,-4", "thin"), path("M398,336 q10,0 8,-8 q8,-6 -2,-10 q-2,-8 -12,-4", "thin")];
  const dizzy = [[226, 290], [244, 276], [262, 286]].map(([x, y]) => `<g stroke-width="1.3">${ln(x - 4, y, x + 4, y)}${ln(x, y - 4, x, y + 4)}</g>`);
  return { scene, hikers, you, thud, dust, dizzy };
}
const LAND_PACK = [298, 288, 6];

/** The cut edge of the floor, seen from below as the room slides up and away. */
function floorEdge(y) {
  let s = ln(0, y, 640, y) + ln(0, y + 12, 640, y + 12);
  for (let x = 6; x < 640; x += 16) s += ln(x, y + 12, x + 8, y, "thin");
  return s;
}
const FALL_LINES = `<g class="thin">${ln(296, 70, 296, 120)}${ln(318, 58, 318, 104)}${ln(342, 66, 342, 116)}${ln(364, 76, 364, 108)}${ln(398, 54, 398, 78)}${ln(414, 60, 414, 84)}</g>`;

/** Everything the site needs to play the backpack hit, the fall and the landing. */
export function adventureParts() {
  return {
    window: roomWindow(true),
    hit: seatedBackParts("hit"), // tips 13 degrees about TIP
    tip: [320, 322],
    speed: HIT_SPEED,
    shards: HIT_SHARDS,
    burst: hitBurst(),
    burstAt: [306, 170],
    pack: pack(0, 0, 0, 0.95), // drawn at 0,0 so the site can throw it around
    packHit: [270, 160, -24],
    packFall: [408, 122, 38],
    packLand: LAND_PACK,
    faller: skinVolumes(FALL, { fit: "home" }),
    fallerAt: [324, 178],
    fallLines: FALL_LINES,
    floorEdge,
    cloud,
    land: landParts(),
    landAt: [310, 320],
  };
}

// ---------- panels ----------

const panels = [];
const add = (p) => panels.push(p);

// 1. Bridge
add({
  group: "Opening",
  title: "Bridge",
  art: `<g transform="translate(104 -8) scale(0.88)">${bridge("stars", "p1")}</g>`,
  over:
    `<g transform="translate(-14 46) scale(0.7)">${portrait(EXPR.shout, "suit")}</g>` +
    path("M226,298 L640,298 L640,348 L208,348 Z", "ki") +
    `<g stroke-width="2">${path("M250,280 L338,280 L332,304 L244,304 Z", "pf")}</g>` +
    path("M608,319 l12,0 l-6,9 Z", "kp"),
  text: `<text x="291" y="297" class="name">ALEX</text><text x="256" y="332" class="line">Initiate jump to hyperspace!</text>`,
  action: "You stand on the bridge in the undersuit, back to us. Scribble crew at their stations. You shout the order. Your still and the line sit on top.",
  camera: "Framed to the right to leave room for the still. Recenters as the jump starts.",
});

// 2. Jump
add({
  group: "Opening",
  title: "Jump",
  art:
    `<use href="#bridge-jump"/>` +
    path("M493,341 a11,11 0 1 1 -5,-9", "thin") +
    pl([[481, 325], [488, 332], [479, 336]], "thin") +
    rect(64, 326, 132, 24, 12, "pf"),
  text: note(130, 342, "click anywhere", "middle") + note(502, 345, "loops"),
  action: "Stars stretch into streaks. This is the loading loop. A hint fades in after a moment.",
  camera: "Still locked. A small shake sells the speed.",
});

// 3. Pull back
{
  const sx = 96;
  const sy = 16;
  const k = 0.7;
  let art = "";
  art += ln(0, 322, 640, 322);
  art += rect(sx - 12, sy - 12, W * k + 24, H * k + 24, 8, "pf");
  art += `<clipPath id="p3-scr"><rect x="${sx}" y="${sy}" width="${W * k}" height="${H * k}"/></clipPath>`;
  art += `<g clip-path="url(#p3-scr)"><use href="#bridge-jump" transform="translate(${sx} ${sy}) scale(${k})"/></g>`;
  art += rect(sx, sy, W * k, H * k);
  art += rect(300, sy + H * k + 12, 40, 20, 0, "pf") + ln(250, 322, 390, 322);
  art += pl([[250, 360], [262, 338], [378, 338], [390, 360]]);
  art += headArt([320, 382], 50, 0, "back", "full", 2.4);
  art += arrow(84, 40, 34, 14) + arrow(556, 40, 606, 14) + arrow(70, 250, 24, 286) + arrow(570, 250, 616, 286);
  add({
    group: "Opening",
    title: "Pull back",
    art,
    text: "",
    action: "On click, the picture shrinks. A monitor edge closes in around it. The back of your head rises into frame.",
    camera: "Straight back, out of the screen.",
  });
}

// 4. Home
add({
  group: "Home",
  title: "Home",
  art: room({ id: "p4" }) + seatedBack(),
  text: "",
  action: "Desk, chair, window. The monitor still plays the jump. You sit with your back to us, same as on the bridge, now in the wool jacket and jeans.",
  camera: "Settles and holds. The header links work from here.",
});

// 6. Hit
{
  let art = room({ id: "p6", window: "broken" });
  art += `<g transform="rotate(13 320 322)">${seatedBack("hit")}</g>`;
  art += HIT_SPEED;
  art += pack(270, 160, -24, 0.95);
  art += hitBurst();
  art += HIT_SHARDS;
  add({
    group: "Adventures",
    title: "Hit",
    art,
    over:
      `<clipPath id="p6-cut"><polygon points="${pts(CUT)}"/></clipPath>` +
      pg(CUT, "pf") +
      `<g clip-path="url(#p6-cut)"><g transform="translate(674 46) scale(-0.68 0.68)">${portrait(EXPR.hit, "wool")}</g></g>` +
      `<g stroke-width="3">${pg(CUT)}</g>`,
    text: `<text x="210" y="94" class="sfx" transform="rotate(-12 210 94)">WHUMP</text><text x="486" y="86" class="sfx big">!?</text>`,
    action: "Click Adventures. A hiking backpack bursts through the window and hits you from the side. You never turn around, so a reaction still cuts in on the right to show your face.",
    camera: "Holds. The hit does the work.",
  });
}

// 7. Fall
{
  let art = "";
  // room sliding up and away
  art += ln(202, 0, 202, 36) + ln(488, 0, 488, 36);
  art += floorEdge(36);
  art += `<g transform="translate(404 26) rotate(82)">${rect(-9, -16, 18, 22, 4, "pf")}${ln(0, 6, 0, 14)}${ln(-10, 14, 10, 14)}</g>`;
  // sky
  art += cloud(108, 170, 1.1) + cloud(540, 128, 0.9) + cloud(470, 262, 0.7);
  // speed lines
  art += FALL_LINES;
  // you, tumbling
  art += skinVolumes(FALL, { fit: "home" });
  art += pack(408, 122, 38, 0.9);
  // the trail world coming up
  art += pl([[0, 346], [58, 318], [108, 340], [180, 300], [238, 334], [300, 312], [378, 342], [450, 296], [520, 332], [590, 312], [640, 338]]);
  art += pl([[166, 310], [176, 316], [184, 308], [194, 314]], "thin") + pl([[438, 306], [448, 312], [456, 304], [464, 310]], "thin");
  art += arrow(604, 96, 604, 250);
  add({
    group: "Adventures",
    title: "Fall",
    art,
    text: note(632, 30, "bottom of the page", "end") + note(596, 176, "camera", "end"),
    action: "You and the pack drop off the bottom of the page. The room slides up and away. Peaks rise from below.",
    camera: "Chases you straight down.",
  });
}

// 8. Land
{
  const L = landParts();
  let art = L.scene + L.hikers.map((h) => h.body + h.wave).join("") + L.you;
  art += pack(LAND_PACK[0], LAND_PACK[1], LAND_PACK[2], 0.95);
  art += L.thud + L.dust.join("") + L.dizzy.join("");
  add({
    group: "Adventures",
    title: "Land",
    art,
    text: "",
    action: "You land flat on a trail in a big open vista, now in the shell and fleece. The pack lands on top of you. Two hikers wave.",
    camera: "Stops hard on landing. Holds on the wave.",
  });
}

// 9. Cut
{
  let art = "";
  art += rect(64, 96, 248, 104) + rect(328, 96, 116, 104) + rect(460, 96, 116, 222);
  art += rect(64, 214, 116, 104) + rect(196, 214, 248, 104);
  const mtn = (x, y, w, h) =>
    pl([[x + w * 0.1, y + h * 0.8], [x + w * 0.36, y + h * 0.36], [x + w * 0.5, y + h * 0.56], [x + w * 0.66, y + h * 0.26], [x + w * 0.9, y + h * 0.8]], "thin");
  art += mtn(64, 96, 248, 104) + mtn(328, 96, 116, 104) + mtn(460, 150, 116, 150) + mtn(64, 214, 116, 104) + mtn(196, 214, 248, 104);
  art += rect(163, 31, 5, 5, 0, "k") + ln(64, 70, 142, 70, "thin");
  add({
    group: "Adventures",
    title: "Cut",
    art,
    text:
      `<text x="64" y="38" class="brand">Alex Xu</text>` +
      `<text x="64" y="66" class="nav">Adventures</text><text x="168" y="66" class="nav dim">QOTD</text><text x="230" y="66" class="nav dim">Links</text>`,
    action: "Hard cut to the gallery page as it is today. No fade.",
    camera: "None. The story is over and the page takes over.",
  });
}

// ---------- page ----------

const frame = (p, i) => `
      <figure class="panel">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Panel ${i + 1}: ${p.title}. ${p.action}">
          <rect width="${W}" height="${H}" class="sheet"/>
          <g class="ink" filter="url(#wobble)">${p.art}</g>
          ${p.over ? `<g class="ink">${p.over}</g>` : ""}
          ${p.text}
        </svg>
        <figcaption>
          <p class="head"><span class="num">${i + 1}</span><span class="title">${p.title}</span>${p.flag ? `<span class="flag">${p.flag}</span>` : ""}</p>
          <p>${p.action}</p>
          <p class="camera"><span>Camera</span> ${p.camera}</p>
        </figcaption>
      </figure>`;

const groups = [];
panels.forEach((p, i) => {
  let g = groups.find((x) => x.name === p.group);
  if (!g) groups.push((g = { name: p.group, html: "" }));
  g.html += frame(p, i);
});

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Menu storyboard</title>
<style>
  :root { --paper: #fff; --ink: #242422; --muted: #696963; --rule: #deded8; --i: #242422; --p: #fff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  main { width: min(1180px, calc(100% - 2 * clamp(16px, 4vw, 48px))); margin: 0 auto; padding: clamp(28px, 5vw, 56px) 0 80px; }
  h1 { margin: 0; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 30px; font-weight: 400; letter-spacing: -0.03em; line-height: 1.1; }
  .lede { margin: 10px 0 0; max-width: 620px; color: var(--muted); font-size: 16px; }
  h2 { margin: 44px 0 14px; padding-bottom: 8px; border-bottom: 1px solid var(--rule); font-family: "Helvetica Neue", Arial, sans-serif; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 28px 24px; }
  .panel { margin: 0; }
  .panel svg { display: block; width: 100%; height: auto; border: 1.5px solid var(--ink); }
  .sheet { fill: var(--paper); }
  .ink { fill: none; stroke: var(--ink); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .ink .pf { fill: var(--paper); }
  .ink .k { fill: var(--ink); }
  .ink .ki { fill: var(--ink); stroke: none; }
  .ink .kp { fill: var(--paper); stroke: none; }
  .ink .pl { fill: none; stroke: var(--paper); }
  .name { font: 600 13px "Helvetica Neue", Arial, sans-serif; letter-spacing: 0.16em; fill: var(--ink); text-anchor: middle; }
  .line { font: 24px "Hoefler Text", Baskerville, Georgia, serif; fill: var(--paper); }
  .sfx.big { font-size: 30px; }
  .ink .thin { stroke-width: 1.5; }
  .ink .cam { stroke-width: 1.6; stroke-dasharray: 5 5; }
  .say { font: italic 15px Georgia, serif; fill: var(--ink); }
  .note { font: italic 12px Georgia, serif; fill: var(--muted); }
  .sfx { font: italic 700 19px Georgia, serif; fill: var(--ink); letter-spacing: 0.04em; }
  .brand { font: 26px "Hoefler Text", Baskerville, Georgia, serif; fill: var(--ink); letter-spacing: -0.04em; }
  .nav { font: 14px Georgia, serif; fill: var(--ink); }
  .nav.dim { fill: var(--muted); }
  figcaption { padding-top: 10px; font-size: 15px; }
  figcaption p { margin: 0 0 4px; }
  .head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 4px; }
  .num { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 12px; font-weight: 600; color: var(--muted); min-width: 14px; }
  .title { font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 19px; letter-spacing: -0.01em; }
  .flag { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; border: 1px solid var(--ink); padding: 1px 6px; }
  .camera { color: var(--muted); font-size: 14px; }
  .camera span { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; margin-right: 4px; }
  .open { margin: 0; padding: 0; list-style: none; max-width: 620px; font-size: 15px; }
  .open li { padding: 6px 0; border-bottom: 1px solid var(--rule); }
  .open b { font-weight: 400; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 17px; margin-right: 6px; }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
</style>
</head>
<body>
<svg class="defs" aria-hidden="true">
  <defs>
    <pattern id="tone" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.7" cy="1.7" r="0.78" style="fill:var(--i);stroke:none"/></pattern>
    <filter id="wobble" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <g id="bridge-jump" class="ink">${bridge("streaks", "bj")}</g>
  </defs>
</svg>
<main>
  <h1>Menu storyboard</h1>
  <p class="lede">Draft 2. Still frames only, black ink on paper. Small figures wear the outfit for each scene. Portrait stills sit on top when you speak or react. Dashed arrows are camera moves.</p>
${groups.map((g) => `  <h2>${g.name}</h2>\n  <div class="grid">${g.html}\n  </div>`).join("\n")}
  <h2>Parked for later</h2>
  <ul class="open">
    <li><b>The trip back</b> How you get from the trail to the desk again.</li>
    <li><b>QOTD and Links</b> What crashes into the room for each, and which way you leave.</li>
    <li><b>Timing</b> No limits set yet.</li>
    <li><b>Dark mode</b> Flip to light lines on dark once the site has a dark theme.</li>
    <li><b>Hikers</b> Generic for now.</li>
    <li><b>Outfit change</b> You leave the room in the wool jacket and land in trail gear. How the swap happens is open.</li>
  </ul>
</main>
</body>
</html>
`;

// Only write the planning sheet when this file is run directly, not when the site imports it.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), "../../storyboard", "index.html");
  writeFileSync(out, html);
  console.log(`wrote ${out} (${panels.length} panels, ${Math.round(html.length / 1024)} KB)`);
}
