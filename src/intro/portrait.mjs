// Portrait still test: the character as a dialogue portrait, drawn by hand (no skeleton).
// Run: node storyboard/portrait.mjs   ->   writes storyboard/portrait.html
//
// One head, drawn once. Expressions swap eyes, brows, mouth and a head tilt.
// Outfits swap everything below the neck: space suit, wool jacket, fleece and shell.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const f = (v) => +v.toFixed(1);
const pt = (p) => `${f(p[0])},${f(p[1])}`;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};
const path = (d, cls = "", extra = "") => `<path d="${d}"${cls ? ` class="${cls}"` : ""}${extra ? ` ${extra}` : ""}/>`;
const sw = (w) => `stroke-width="${w}"`;
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((c) => u * u * u * p0[c] + 3 * u * u * t * p1[c] + 3 * u * t * t * p2[c] + t * t * t * p3[c]);
};

function catmull(pts, per) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push(
        [0, 1].map(
          (c) =>
            0.5 *
            (2 * P[i][c] +
              (-P[i - 1][c] + P[i + 1][c]) * t +
              (2 * P[i - 1][c] - 5 * P[i][c] + 4 * P[i + 1][c] - P[i + 2][c]) * t * t +
              (-P[i - 1][c] + 3 * P[i][c] - 3 * P[i + 1][c] + P[i + 2][c]) * t * t * t),
        ),
      );
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** A brush stroke: a line through points with its own thickness at each point. */
function stroke(pts, radii, per = 8) {
  const c = catmull(pts, per);
  const n = c.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const t = norm(sub(c[Math.min(n - 1, i + 1)], c[Math.max(0, i - 1)]));
    const nn = [-t[1], t[0]];
    const u = i / per;
    const k = Math.min(radii.length - 2, Math.floor(u));
    const r = radii[k] + (radii[k + 1] - radii[k]) * Math.min(1, u - k);
    L.push(add(c[i], mul(nn, r)));
    R.push(sub(c[i], mul(nn, r)));
  }
  return "M" + [...L, ...R.reverse()].map(pt).join(" L") + " Z";
}

/** Closed shape with its own corner radius at each point. */
function roundPoly(pts, radii) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = add(p, mul(norm(sub(pts[(i + n - 1) % n], p)), radii[i]));
    const b = add(p, mul(norm(sub(pts[(i + 1) % n], p)), radii[i]));
    d += `${i ? "L" : "M"}${pt(a)} Q${pt(p)} ${pt(b)} `;
  }
  return d + "Z";
}

const toned = (d, w = 2.2) => path(d, "pf", sw(w)) + `<path d="${d}" style="fill:url(#tone);stroke:none"/>`;
const haloed = (d, w = 1.7) => path(d, "ki") + path(d, "pl", sw(w));

// ---------- head and neck, drawn once (360 x 464) ----------

const NECK = "M156,270 C157,320 156,356 150,384 L150,432 L246,432 L246,384 C232,364 225,346 222,300 L222,270 Z";
const NECK_LINES = "M156,296 C157,330 156,360 150,381 M222,314 C224,344 232,366 244,380";
const CHIN_SHADOW = "M150,270 L240,270 L230,322 C212,342 184,336 150,304 Z";

const EAR = "M116,198 C102,188 95,206 99,222 C102,236 110,244 119,242";
const EAR_IN = "M104,206 C110,210 110,222 106,230";
const FACE =
  "M114,180 C112,214 118,246 134,268 C150,290 180,312 200,318 C212,320 226,310 238,294 C250,276 260,254 263,236 C264,224 259,216 259,207 C259,196 265,186 265,172 L265,134 L114,134 Z";
const NOSE = "M216,246 L223,262 L214,264";

// short hair: tight sides, fringe stops well above the brows
const HAIR =
  "M121,224 Q110,212 111,196 Q98,190 95,167.6 Q90,139.4 108,117.2 L100,108.4 Q112,108.4 120,103.9 Q142,86.2 176,83.2 L182,72.8 Q190,80.2 202,81.7 Q236,81.7 258,96.5 L272,90.6 Q270,101 274,108.4 Q288,126.1 286,148.3 Q286,172 272,204 Q272,188 268,172 " +
  "Q263,165.3 257,170.5 Q255,160.2 248,149.8 Q245,163.1 235,172 Q234,158.7 225,146.8 Q220,161.6 208,174 Q208,157.2 200,146.8 Q194,161.6 181,170.5 Q182,157.2 172,146.8 Q165,161.6 152,172 Q153,160.2 145,151.3 Q139,164.6 131,180 Q131,169 127,163.1 Q121,190 121,224 Z";
const CLUMPS =
  "M248,149.8 Q246,143.1 249,136.5 M225,146.8 Q222,139.4 225,132 M200,146.8 Q196,139.4 197,132 M172,146.8 Q167,140.2 166,133.5 M145,151.3 Q139,144.6 137,138 M111,196 Q106,184 107,172 M270,170.5 Q275,163.1 275,155.7 M150,99.5 Q140,93.6 128,93.6 M228,90.6 Q242,90.6 252,95";

const streaks = [];
for (let i = 0; i < 22; i++) {
  if ([4, 11, 16].includes(i)) continue;
  const x = 122 + i * 6.8;
  const yb = 112.8 + 0.0019 * (x - 196) ** 2;
  const len = [9, 16, 7, 13, 19, 8, 14][i % 7];
  const lean = (x - 196) * 0.1;
  const a = [x - lean * 0.5, yb - len / 2];
  const b = [x + lean * 0.5, yb + len / 2];
  streaks.push(stroke([a, mul(add(a, b), 0.5), b], [0.2, 2.4, 0.2], 4));
}

const NEAR = { x0: 142, x1: 191, y: 222, hu: 12.5, hl: 8.5, r: 12.5, rx: 0.86, outer: "left" };
const FAR = { x0: 217, x1: 252, y: 222, hu: 12.5, hl: 8.5, r: 12.5, rx: 0.7, outer: "right" };

function eye(g, e, id) {
  const { x0, x1, y, hu, hl, r } = g;
  const w = x1 - x0;
  const o = e.open ?? 1;
  if (e.closed) {
    return path(stroke([[x0, y + 4], [(x0 + x1) / 2, y - hu * 0.5], [x1, y + 4]], [0.7, 2.4, 0.7]), "ki");
  }
  const U = [[x0, y], [x0 + w * 0.24, y - hu * 1.35 * o], [x1 - w * 0.28, y - hu * 1.35 * o], [x1, y]];
  const L = [[x0, y], [x0 + w * 0.25, y + hl * 1.35 * o], [x1 - w * 0.25, y + hl * 1.3 * o], [x1, y]];
  const open = `M${pt(U[0])} C${pt(U[1])} ${pt(U[2])} ${pt(U[3])} C${pt(L[2])} ${pt(L[1])} ${pt(L[0])} Z`;
  const k = e.iris ?? 1;
  const cx = (x0 + x1) / 2 + (e.look?.[0] ?? 0);
  const cy = y - 0.5 + (e.look?.[1] ?? 0);
  const rx = r * g.rx * k;
  const ry = r * k;
  let s = `<clipPath id="${id}"><path d="${open}"/></clipPath><g clip-path="url(#${id})">`;
  s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" class="ki"/>`;
  s += `<circle cx="${f(cx - rx * 0.36)}" cy="${f(cy - ry * 0.42)}" r="${f(Math.max(1.5, r * 0.25 * k))}" class="kp"/>`;
  if (k > 0.8) s += path(`M${f(cx - rx * 0.5)},${f(cy + ry * 0.62)} Q${f(cx + rx * 0.1)},${f(cy + ry * 0.86)} ${f(cx + rx * 0.62)},${f(cy + ry * 0.3)}`, "pl", sw(1.5));
  s += "</g>";
  const up = [0, 0.25, 0.5, 0.75, 1].map((t) => add(bez(...U, t), [0, -0.8]));
  const left = g.outer === "left";
  s += path(stroke(up, left ? [1.3, 2.6, 2.5, 1.9, 0.6] : [0.6, 1.9, 2.5, 2.6, 1.3]), "ki");
  const corner = left ? U[0] : U[3];
  s += path(stroke([add(corner, [left ? 3 : -3, -1]), add(corner, [left ? -5 : 5, -4 * o])], [1.7, 0.2], 4), "ki");
  const low = [0.3, 0.4, 0.5, 0.6, 0.7].map((t) => bez(...L, t));
  s += path("M" + low.map(pt).join(" L"), "", sw(1.3));
  return s;
}

const BROWS = {
  command: [[[136, 186], [162, 182], [193, 191]], [[213, 191], [234, 183], [257, 186]]],
  calm: [[[136, 190], [162, 185], [193, 187]], [[214, 187], [236, 184], [257, 189]]],
  up: [[[136, 181], [162, 171], [192, 176]], [[214, 176], [236, 170], [257, 179]]],
  soft: [[[136, 187], [162, 179], [193, 184]], [[214, 184], [236, 179], [257, 186]]],
  angry: [[[136, 183], [162, 183], [194, 194]], [[212, 194], [234, 185], [257, 183]]],
};
const MOUTHS = {
  smirk: path("M193,288 C202,292 214,291 225,283") + path("M201,297 L212,297", "", sw(1.2)),
  flat: path("M198,289 C204,290 212,290 218,288"),
  gasp: path("M197,284 C204,279 214,279 220,284 C223,296 217,306 208,306 C200,306 195,296 197,284 Z", "ki") + path("M202,300 Q208,296 215,300", "pl", sw(1.6)),
  shout:
    path("M186,280 C198,274 216,274 229,279 C232,295 224,309 208,309 C194,309 184,295 186,280 Z", "ki") +
    path("M191,281 C200,278 215,278 224,281 L223,286 C214,284 201,284 192,286 Z", "kp") +
    path("M197,303 Q208,296 219,302", "pl", sw(1.8)),
  grin: path("M189,283 C202,288 214,288 227,281 C223,300 195,302 189,283 Z", "ki") + path("M198,294 Q208,291 218,293", "pl", sw(1.8)),
};

// wellington frames: bold, flat on top, narrower and rounder at the bottom, keyhole bridge
const FRAMES =
  roundPoly([[126, 200], [201, 202], [194, 247], [135, 247]], [6, 6, 15, 15]) +
  " " +
  roundPoly([[211, 203], [264, 201], [257, 245], [217, 247]], [5, 5, 13, 13]) +
  " M201,209 C204,203 208,203 211,209 M126,207 L108,203";
const RIVETS = [[133.5, 201], [138, 201.2], [252.5, 202], [257, 201.8]];

// ---------- outfits: everything below the neck ----------

const TEE = path("M140,378 L256,378 L256,464 L140,464 Z", "kp") + path("M150,380 C170,400 224,401 244,380") + path("M144,385 C166,411 228,412 250,385", "", sw(1.3));

const OUTFITS = {
  // Bridge. White armor plates over a grey undersuit. Add a helmet to the neck ring and it is EVA-ready.
  // The collar is part of the undersuit, and the same grey shows between the plates.
  suit: (id) => {
    const tone = (shape) => shape.replace("/>", ` class="kp"/>`) + shape.replace("/>", ` style="fill:url(#tone);stroke:none"/>`);
    // undersuit, then the back of the neck ring with the undersuit showing inside it
    let back = toned("M12,464 C16,424 48,398 98,386 L140,372 C160,366 236,366 256,372 L298,386 C338,398 348,428 350,464 Z", 2.4);
    back += `<ellipse cx="198" cy="380" rx="72" ry="27" class="pf"/>` + tone(`<ellipse cx="198" cy="380" rx="62" ry="20"/>`);
    back += path("M136,380 A62,20 0 0 1 260,380 A62,11 0 0 0 136,380 Z", "ki") + `<ellipse cx="198" cy="380" rx="62" ry="20"/>`;
    let s = tone(`<path d="M130,392 L266,392 L270,464 L126,464 Z"/>`);
    // collar: widens at the base and fills the ring
    s += `<clipPath id="${id}c"><rect width="360" height="380"/><ellipse cx="198" cy="380" rx="62" ry="20"/></clipPath><g clip-path="url(#${id}c)">`;
    s += toned("M132,408 C140,380 146,346 151,318 C164,332 180,346 197,354 C208,348 220,338 229,326 C234,350 246,380 266,408 Z");
    s += path("M152,331 C166,344 181,357 197,365 C209,359 220,350 231,339 M197,354 L197,408", "", sw(1.4));
    s += path("M163,351 C162,368 158,386 152,400 M222,355 C227,372 236,388 246,400", "", sw(1));
    s += "</g>";
    // pack harness: black straps run from under the ring to the back
    s += path("M132,398 L144,402 L140,464 L126,464 Z", "ki") + path("M264,398 L252,402 L256,464 L270,464 Z", "ki");
    // shoulder plates: hard facets, a black top panel, a second plate tucked under
    s += path("M14,464 L22,440 L44,424 L52,464 Z", "pf") + path("M382,464 L374,440 L352,424 L344,464 Z", "pf");
    s += path("M34,464 L38,430 L62,404 L100,391 L122,398 L128,420 L120,464 Z", "pf");
    s += path("M362,464 L358,430 L334,404 L296,391 L274,398 L268,420 L276,464 Z", "pf");
    s += path("M50,432 L68,412 L100,400 L116,405 L119,418 L94,422 L70,436 L58,452 Z", "ki");
    s += path("M346,432 L328,412 L296,400 L280,405 L277,418 L302,422 L326,436 L338,452 Z", "ki");
    s += path("M72,458 L84,444 L112,436 M324,458 L312,444 L284,436", "", sw(1.3));
    s += `<circle cx="110" cy="450" r="2" class="ki"/><circle cx="286" cy="450" r="2" class="ki"/>`;
    // chest plate: two halves that meet on a centre seam, a chevron lame under them
    s += path("M150,400 L198,412 L246,400 L250,430 L240,464 L156,464 L146,430 Z", "pf");
    s += path("M198,407 L198,448 M148,438 L198,452 L248,438", "", sw(1.5));
    s += path("M154,446 L198,459 L242,446", "", sw(1));
    // control unit on one side, the mark on the other
    s += `<rect x="210" y="419" width="30" height="13" rx="2" class="ki"/>`;
    s += `<g style="fill:var(--p);stroke:none"><rect x="214" y="423" width="11" height="2.4" rx="1.2"/><circle cx="231" cy="424.2" r="1.6"/><circle cx="236" cy="424.2" r="1.6"/><rect x="214" y="427.4" width="6" height="1.6" rx="0.8"/></g>`;
    s += path("M172,417 L174.4,423.6 L181,426 L174.4,428.4 L172,435 L169.6,428.4 L163,426 L169.6,423.6 Z", "ki");
    // neck ring, front half
    s += path("M126,380 A72,27 0 0 0 270,380 L260,380 A62,20 0 0 1 136,380 Z", "pf");
    s += `<rect x="189" y="399" width="18" height="8" rx="2" class="pf" ${sw(1.5)}/>`;
    s += path("M156,395 l-2,6 M240,395 l2,6", "", sw(1.4));
    return { back, front: s };
  },

  // Home. Black wool shirt-jacket with raglan sleeves, worn open over a white tee.
  wool: () => {
    let s = TEE;
    s += path("M16,464 C20,428 50,404 98,390 L142,376 C156,404 168,436 176,464 Z", "ki");
    s += path("M346,464 C342,430 332,404 294,390 L252,376 C240,404 228,436 222,464 Z", "ki");
    s += haloed("M153,350 C140,356 128,366 120,378 L152,428 L174,412 C164,394 157,372 153,350 Z");
    s += haloed("M240,352 C252,358 262,368 268,380 L240,428 L220,412 C230,394 237,372 240,352 Z");
    s += path("M124,386 C108,408 96,436 92,464 M266,388 C284,410 298,438 302,464", "pl", sw(1.5));
    s += path("M150,432 C156,444 162,454 167,464 M242,432 C238,444 234,454 231,464", "pl", sw(1.2));
    s += path("M54,428 C72,416 92,410 110,410 M318,428 C308,418 296,412 284,410", "pl", sw(1.3));
    s += `<circle cx="237" cy="447" r="3.2" class="pl" ${sw(1.3)}/>`;
    return { back: "", front: s };
  },

  // Trail. Quarter-zip fleece under an open rain shell, pack straps and a chest strap.
  trail: () => {
    // hood bunched behind the neck
    const back =
      path("M112,392 C100,356 120,326 154,318 C156,340 154,362 148,380 Z", "pf") +
      path("M284,392 C296,358 276,330 238,322 C238,344 242,364 250,382 Z", "pf") +
      path("M122,372 C120,352 130,336 146,328 M276,372 C280,354 270,340 248,332", "", sw(1.2));
    // fleece
    let s = toned("M120,380 L276,380 L276,464 L120,464 Z");
    s += toned("M146,390 C147,366 150,348 153,336 C168,346 184,352 198,353 C210,352 222,347 230,340 C234,358 242,374 252,390 Z");
    s += path("M146,390 C170,404 226,404 252,390 M155,345 C170,355 185,361 198,362 C210,361 221,357 231,350", "", sw(1.3));
    s += path("M198,353 L198,440 M192,440 h12", "", sw(1.6)) + `<rect x="194.5" y="351" width="7" height="12" rx="2" class="pf" ${sw(1.4)}/>`;
    // shell, worn open
    s += path("M16,464 C20,428 50,404 98,390 L138,376 C146,400 158,434 172,464 Z", "pf");
    s += path("M346,464 C342,430 332,404 294,390 L256,376 C250,400 240,434 226,464 Z", "pf");
    s += path("M131,381 C139,404 151,436 164,464 M263,381 C257,404 247,436 234,464", "", sw(1.2));
    s += path("M142,338 C130,350 122,366 120,384 L156,424 L164,404 C154,386 146,362 142,338 Z", "pf");
    s += path("M246,342 C258,352 268,366 272,384 L240,424 L232,404 C240,386 246,364 246,342 Z", "pf");
    s += path("M40,442 C52,430 66,424 80,422 M320,442 C310,432 300,426 292,424", "", sw(1.2));
    // pack
    s += haloed("M92,392 C92,414 96,440 100,464 L124,464 C120,440 116,414 116,386 Z", 2);
    s += haloed("M280,386 C280,414 276,440 272,464 L296,464 C300,440 304,414 304,392 Z", 2);
    s += path("M119,447 L277,447", "pl", sw(9)) + path("M119,447 L277,447", "", sw(5.5));
    s += `<rect x="188" y="441" width="20" height="12" rx="2" class="pf" ${sw(1.6)}/>` + path("M198,441 v12", "", sw(1.3));
    s += path("M104,400 L110,458 M292,400 L286,458", "pl", `${sw(1.2)} stroke-dasharray="3 4"`);
    return { back, front: s };
  },
};

/** Shout marks: sharp black triangles fanning out from the mouth, tip first. */
function shoutMarks(mouth) {
  let s = "";
  for (const [deg, d0, len, wide] of [[-40, 36, 46, 8], [-7, 40, 70, 10.5], [27, 36, 44, 8]]) {
    const a = (deg * Math.PI) / 180;
    const u = [Math.cos(a), Math.sin(a)];
    const n = [-u[1], u[0]];
    const tip = add(mouth, mul(u, d0));
    const end = add(mouth, mul(u, d0 + len));
    const d = `M${pt(tip)} L${pt(add(end, mul(n, wide)))} L${pt(add(end, mul(n, -wide)))} Z`;
    s += path(d, "", `style="fill:var(--p);stroke:var(--p);stroke-linejoin:miter" stroke-width="5"`) + path(d, "", `style="fill:var(--i);stroke:var(--i);stroke-linejoin:miter" stroke-width="0.8"`);
  }
  return s;
}

let uid = 0;
export function portrait(e, outfit) {
  const id = `p${++uid}`;
  const fit = OUTFITS[outfit](id);
  let s = fit.back + path(NECK, "kp");
  s += `<clipPath id="${id}n"><path d="${NECK}"/></clipPath><g clip-path="url(#${id}n)">${path(CHIN_SHADOW, "ki")}</g>`;
  s += path(NECK_LINES) + fit.front;

  // head
  s += `<g transform="rotate(${e.tilt ?? 0} 190 310) translate(${e.shift?.[0] ?? 0} ${e.shift?.[1] ?? 0})">`;
  s += path(EAR, "pf") + path(EAR_IN, "", sw(1.4)) + path(FACE, "pf", sw(2.6));
  s += `<clipPath id="${id}f"><path d="${FACE}"/></clipPath><g clip-path="url(#${id}f)"><path d="${HAIR}" transform="translate(3 10)" style="fill:url(#tone);stroke:none"/></g>`;
  if (e.blush) s += path("M146,256 l-5,8 M154,257 l-5,8 M162,258 l-5,8 M236,257 l-4,8 M243,256 l-4,8", "", sw(1.3));
  s += eye(NEAR, e.eye ?? {}, `${id}a`) + eye(FAR, e.eye ?? {}, `${id}b`);
  s += path(NOSE, "", sw(1.8)) + MOUTHS[e.mouth];
  s += path(HAIR, "ki") + path(CLUMPS, "pl", sw(1.3)) + streaks.map((d) => path(d, "kp")).join("");
  const brows = BROWS[e.brows].map((b, i) => stroke(b, i === 0 ? [0.9, 2.5, 2.2] : [2.2, 2.5, 0.9]));
  s += brows.map((d) => path(d, "", `style="fill:var(--p);stroke:var(--p)" ${sw(2.6)}`)).join("") + brows.map((d) => path(d, "ki")).join("");
  s += `<g${e.glasses ? ` transform="${e.glasses}"` : ""}>${path(FRAMES, "pl", sw(7.6))}${path(FRAMES, "", sw(4.6))}`;
  s += RIVETS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.85" class="kp"/>`).join("") + "</g>";
  s += "</g>";
  if (e.extra) s += e.extra;
  return s;
}

export const EXPR = {
  shout: { brows: "angry", eye: { open: 1.12, iris: 0.82 }, mouth: "shout", tilt: -5, shift: [0, -2], extra: shoutMarks([212, 290]) },
  command: { brows: "command", eye: { open: 0.86, look: [1.5, 0] }, mouth: "smirk", tilt: -3 },
  calm: { brows: "calm", eye: { open: 0.66, look: [0, 3.5] }, mouth: "flat", tilt: 4 },
  hit: {
    brows: "up",
    eye: { open: 1.4, iris: 0.5 },
    mouth: "gasp",
    tilt: -7,
    shift: [0, -3],
    glasses: "rotate(7 196 224) translate(3 5)",
    extra:
      [[[80, 96], [52, 80]], [[70, 128], [40, 124]], [[98, 68], [84, 42]]].map(([a, b]) => path(stroke([a, b], [2.6, 0.3], 4), "ki")).join("") +
      path("M292,214 C286,226 288,236 295,236 C302,236 303,226 292,214 Z", "pf", sw(1.6)),
  },
  hello: { brows: "soft", eye: { closed: true }, mouth: "grin", tilt: 5, blush: true },
};

const card = (e, outfit, label) =>
  `<figure><svg viewBox="0 0 360 464" role="img" aria-label="${label}"><rect width="360" height="464" style="fill:var(--p)"/><g class="ink" filter="url(#wob)">${portrait(e, outfit)}</g></svg><figcaption>${label}</figcaption></figure>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Portrait still test</title>
<style>
  :root { --paper: #fff; --ink: #242422; --muted: #696963; --rule: #deded8; --i: #242422; --p: #fff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  main { width: min(1080px, calc(100% - 2 * clamp(16px, 4vw, 48px))); margin: 0 auto; padding: clamp(28px, 5vw, 56px) 0 80px; }
  h1 { margin: 0; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 30px; font-weight: 400; letter-spacing: -0.03em; line-height: 1.1; }
  h2 { margin: 0 0 6px; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 23px; font-weight: 400; letter-spacing: -0.02em; }
  .lede, .sub { margin: 10px 0 0; max-width: 640px; color: var(--muted); font-size: 16px; }
  .sub { margin: 0 0 16px; font-size: 15px; }
  section { padding: 28px 0; border-top: 1px solid var(--rule); margin-top: 28px; }
  section + section { margin-top: 0; }
  .row { display: grid; gap: 16px; }
  .three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .five { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  figure { margin: 0; }
  figure svg, svg.frame { display: block; width: 100%; height: auto; border: 1.5px solid var(--ink); }
  figcaption { margin-top: 6px; font: 12px "Helvetica Neue", Arial, sans-serif; color: var(--muted); }
  .ink { fill: none; stroke: var(--i); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .ink .pf { fill: var(--p); }
  .ink .k { fill: var(--i); }
  .ink .ki { fill: var(--i); stroke: none; }
  .ink .kp { fill: var(--p); stroke: none; }
  .ink .pl { fill: none; stroke: var(--p); }
  .ink .scene { stroke-width: 2.4; }
  .ink text { stroke: none; }
  .name { font: 600 13px "Helvetica Neue", Arial, sans-serif; letter-spacing: 0.16em; fill: var(--i); text-anchor: middle; }
  .line { font: 24px "Hoefler Text", Baskerville, Georgia, serif; fill: var(--p); }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
  @media (max-width: 760px) { .three { grid-template-columns: 1fr; } .five { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
</head>
<body>
<svg class="defs" aria-hidden="true">
  <defs>
    <pattern id="tone" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.7" cy="1.7" r="0.78" style="fill:var(--i);stroke:none"/></pattern>
    <filter id="wob" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
</svg>
<main>
  <h1>Portrait still test</h1>
  <p class="lede">The character as a dialogue portrait. Shorter hair, wellington frames, and an outfit for each scene. Black ink on paper. The storyboard shows the stills in use.</p>

  <section>
    <h2>One outfit per scene</h2>
    <p class="sub">The head is drawn once. Everything below the neck swaps.</p>
    <div class="row three">
      ${card(EXPR.command, "suit", "Bridge: space suit")}
      ${card(EXPR.calm, "wool", "Home: wool jacket, open, white tee")}
      ${card(EXPR.hello, "trail", "Trail: fleece, rain shell, pack straps")}
    </div>
  </section>

  <section>
    <h2>Expressions</h2>
    <p class="sub">Only the eyes, brows, mouth and head tilt change. Any expression works with any outfit.</p>
    <div class="row five">
      ${card(EXPR.calm, "wool", "Working")}
      ${card(EXPR.command, "wool", "Sure of it")}
      ${card(EXPR.shout, "suit", "Shouting")}
      ${card(EXPR.hit, "wool", "Hit by the backpack")}
      ${card(EXPR.hello, "wool", "Hello")}
    </div>
  </section>
</main>
</body>
</html>
`;

// Only write the planning sheet when this file is run directly, not when the site imports it.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), "../../storyboard", "portrait.html");
  writeFileSync(out, html);
  console.log(`wrote ${out} (${Math.round(html.length / 1024)} KB)`);
}
