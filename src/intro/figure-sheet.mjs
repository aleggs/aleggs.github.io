// The planning sheet for the redrawn figure: head, hands, body, poses, and each one tried in its scene.
// Run: node src/intro/figure-sheet.mjs   ->   writes storyboard/figure.html

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { headBack, headFront, headTop, handArt, figure, fromAbove, crewSeated, ABOVE } from "./body.mjs";
import { portrait, EXPR } from "./portrait.mjs";
import { skinVolumes, COMMAND as OLD_COMMAND } from "./figures.mjs";
import { bridgeParts, room, seatedBack, overheadParts } from "./storyboard.mjs";

const f = (v) => +v.toFixed(2);
const lab = (x, y, t, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="lab">${t}</text>`;
const place = (x, y, s, art) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">${art}</g>`;

// ---------- poses ----------

const STAND_F = { view: "front", at: [0, 0] };
const STAND_B = { view: "back", at: [0, 0] };
const COMMAND = { view: "back", at: [0, 0], lean: -2, armR: [98, 104], armL: { to: [-0.6, -0.42], out: 1 }, hands: { R: ["point", 0, false], L: ["fist", 30, false] }, legL: [-7, -10], legR: [9, 8] };
const SIT = { view: "back", seated: true, at: [0, 0], armL: [-17, 148, 1, 0.5], armR: [17, -148, 1, 0.5], under: ["L", "R"], legL: [-30, -4, 0.3, 1], legR: [30, 4, 0.3, 1] };
const HIT = { view: "back", seated: true, at: [0, 0], lean: 10, bend: 6, head: 12, armL: [-118, -150], armR: [112, 150], hands: { L: ["splay", 0, false], R: ["splay", 0, true] }, legL: [-30, -30, 0.3, 0.95], legR: [30, 44, 0.3, 0.9] };
// drawn standing, then tipped over
const FALL = { view: "front", local: true, at: [0, 0], lean: 200, bend: 14, head: 6, mouth: "o", armL: [-138, -166], armR: [128, 104], hands: { L: ["splay", 0, false], R: ["splay", 0, true] }, legL: [-34, 22], legR: [44, 98, 0.9, 0.85] };
const LAND = { view: "front", local: true, at: [0, 0], lean: -90, mouth: "o", armL: [-112, -152], armR: [74, 104], hands: { L: ["splay", 0, false], R: ["splay", 0, true] }, legL: [-20, -8], legR: [24, 44] };
const FACING = { view: "front", at: [0, 0], armL: [-12, 24, 1, 0.55], armR: [12, -24, 1, 0.55], hands: { L: ["flat", 0, true], R: ["flat", 0, false] }, legL: [-10, 0, 0.3, 1], legR: [10, 0, 0.3, 1] };

// ---------- the desk chair, around a seated figure whose hips are at 0,0 ----------

function chairUnder() {
  let s = `<line x1="0" y1="12" x2="0" y2="50"/><ellipse cx="0" cy="50" rx="5" ry="2.4" class="k"/>`;
  for (const deg of [234, 306, 162, 18, 90]) {
    const a = (deg * Math.PI) / 180;
    const [x, y, d] = [Math.cos(a) * 36, 60 + Math.sin(a) * 10, Math.sin(a)];
    const r = 2.6 + d * 0.7;
    s += `<line x1="0" y1="50" x2="${f(x)}" y2="${f(y)}"/><ellipse cx="${f(x)}" cy="${f(y + r + 0.5)}" rx="${f(r * 1.25)}" ry="${f(r)}" class="pf"/>`;
  }
  return s;
}
const chairSeat = () => `<ellipse cx="0" cy="8.5" rx="37" ry="6.5" class="pf" stroke-width="2.6"/>`;
const chairBack = () => `<line x1="0" y1="3" x2="0" y2="-15" stroke-width="4.5"/><rect x="-18" y="-46" width="36" height="31" rx="9" class="pf"/><rect x="-18" y="-46" width="36" height="31" rx="9" style="fill:url(#tone)"/>`;
function seated(pose, o = {}) {
  const fig = figure(pose, o);
  return chairUnder() + fig.legs + chairSeat() + fig.body + chairBack();
}

// ---------- sections ----------

const sections = [];
const section = (title, note, w, h, art, extra = "") => sections.push({ title, note, w, h, art, extra });

// 1. head
{
  const neck = (x, y, r, back) =>
    `<path d="M${x - 0.42 * r},${y + 0.6 * r} L${x - 0.46 * r},${y + 1.7 * r} L${x + 0.46 * r},${y + 1.7 * r} L${x + 0.42 * r},${y + 0.6 * r} Z" class="kp"/>` +
    `<path d="M${x - 0.42 * r},${y + (back ? 0.7 : 0.8) * r} L${x - 0.46 * r},${y + 1.5 * r} M${x + 0.42 * r},${y + (back ? 0.7 : 0.8) * r} L${x + 0.46 * r},${y + 1.5 * r}"/>` +
    `<path d="M${x - 1.5 * r},${y + 1.86 * r} Q${x - 1.3 * r},${y + 1.52 * r} ${x - 0.5 * r},${y + 1.44 * r} Q${x},${y + (back ? 1.3 : 1.7) * r} ${x + 0.5 * r},${y + 1.44 * r} Q${x + 1.3 * r},${y + 1.52 * r} ${x + 1.5 * r},${y + 1.86 * r} Z" class="ki"/>`;
  let art = place(18, 6, 0.6, portrait(EXPR.calm, "wool"));
  art += neck(400, 150, 78, false) + headFront([400, 150], 78, 0, { lw: 3 });
  art += neck(630, 150, 78, true) + headBack([630, 150], 78, 0, 3);
  art += `<path d="M736,286 Q760,214 850,214 Q940,214 964,286 Z" class="ki"/>` + headTop([850, 166], 74, 0, 3);
  section(
    "Head",
    "One haircut from every side: three tufts on top, a jagged fringe, a row of white dashes for the shine, white lines for locks. No more plain black ball.",
    980,
    344,
    art,
    lab(126, 334, "Portrait, as it is now") + lab(400, 334, "Front") + lab(630, 334, "Behind") + lab(850, 334, "From above, face up the page"),
  );
}

// 2. hands
{
  const kinds = [["relaxed", "Relaxed"], ["flat", "Flat"], ["splay", "Spread"], ["fist", "Fist"], ["point", "Pointing"]];
  let art = "";
  let labels = "";
  kinds.forEach(([kind, name], i) => {
    const x = 34 + i * 190;
    art += `<rect x="${x - 34}" y="74" width="46" height="52" class="ki"/><path d="M${x + 6},74 v52" class="pl" stroke-width="2"/>` + handArt(kind, [x + 18, 100], [1, 0], 124, { w: 3 });
    labels += lab(x + 70, 196, name);
  });
  art += place(0, 0, 1, `<rect x="0" y="232" width="46" height="52" class="ki"/>` + handArt("point", [52, 258], [1, 0], 124, { w: 3, glove: true }));
  art += `<rect x="190" y="232" width="46" height="52" class="ki"/>` + handArt("fist", [242, 258], [1, 0], 124, { w: 3, glove: true });
  section(
    "Hands",
    "A palm, four fingers and a thumb. Five shapes cover every scene. On the bridge they are black gloves.",
    980,
    330,
    art,
    labels + lab(120, 326, "Pointing, gloved") + lab(310, 326, "Fist, gloved"),
  );
}

// 3. body
{
  let art = "";
  const top = 22;
  const hh = 28 * 2;
  for (let i = 0; i <= 7; i++) art += `<line x1="20" y1="${top + i * hh}" x2="700" y2="${top + i * hh}" class="guide"/>`;
  const y = top + 96.2 * 2;
  art += place(150, y, 2, figure(STAND_F).all) + place(390, y, 2, figure(STAND_B).all) + place(620, y, 2, figure(STAND_B, { fit: "suit" }).all);
  art += place(790, y - 2 * (222 - 122) + 200, 2, `<g transform="translate(-96 -122)">${skinVolumes(OLD_COMMAND, { fit: "suit" })}</g>`);
  section(
    "Body",
    "Seven heads tall (the grey lines are one head apart). The neck shows. Arms start at the shoulders and reach mid-thigh. Legs join at the hips. Lengths are fixed, so a pose can only change angles.",
    980,
    450,
    art,
    lab(150, 444, "Front, at home") + lab(390, 444, "Behind, at home") + lab(620, 444, "Behind, on the bridge") + lab(850, 444, "Before: the bridge figure now"),
  );
}

// 4. poses
{
  let art = "";
  const s = 1.55;
  art += place(110, 204, s, figure(COMMAND, { fit: "suit" }).all);
  art += place(330, 214, s, seated(SIT));
  art += place(535, 214, s, `<g transform="rotate(10 0 66)">${seated(HIT)}</g>`);
  art += place(900, 178, s, figure(FALL).all);
  art += place(250, 610, s, figure(LAND, { fit: "trail" }).all);
  art += place(700, 610, s, figure(FACING).all) + `<rect x="540" y="640" width="330" height="110" class="kp"/><line x1="540" y1="640" x2="870" y2="640"/>`;
  section(
    "Poses",
    "Every pose the site uses, from the same body.",
    1060,
    780,
    art,
    lab(140, 410, "Giving the order") + lab(330, 410, "At the desk") + lab(535, 410, "Hit by the backpack") + lab(940, 410, "Falling") + lab(250, 770, "Landed on the trail") + lab(700, 770, "Facing us over the desk (Links)"),
  );
}

// 5. in the scenes
const CAM = { z: -4.2, eye: 1.7, f: 330, cx: 320, cy: 130 };
const proj = ([x, y, z]) => [CAM.cx + (CAM.f * x) / (z - CAM.z), CAM.cy - (CAM.f * (y - CAM.eye)) / (z - CAM.z)];
function newBridge(id) {
  const b = bridgeParts(id);
  let s = b.clip + b.wall + `<g clip-path="url(#${id}-clip)"><path d="${b.glass}" class="kp"/>${b.stars}${b.planet}</g>` + b.fittings;
  const seats = [[2.95, -43, 5], [2.95, 43, 12], [3.7, -72, 3], [3.7, 72, 9]];
  b.stations.forEach((st, i) => {
    const [r, deg, seed] = seats[i];
    const a = (deg * Math.PI) / 180;
    const z = r * Math.cos(a);
    const [x, y] = proj([r * Math.sin(a), 0, z]);
    s += st.desk + crewSeated(x, y, CAM.f / (z - CAM.z), seed);
  });
  s += b.front;
  const k = (CAM.f / (-0.4 - CAM.z)) * 1.78 / 197;
  s += place(b.feet[0], b.feet[1] - 99.6 * k, f(k), figure(COMMAND, { fit: "suit" }).all);
  return s;
}
{
  section("On the bridge", "The new commander and crew in the real scene, at the real size. The crew are still scribbles, now with a head, shoulders, arms, hips on the seat and legs to the floor.", 640, 360, newBridge("fs1"));
  const b = bridgeParts("fs2");
  const old = b.clip + b.wall + `<g clip-path="url(#fs2-clip)"><path d="${b.glass}" class="kp"/>${b.stars}${b.planet}</g>` + b.fittings + b.stations.map((st) => st.desk + st.crew.foot + `<g stroke-width="1.2">${st.crew.frames[0].body}${st.crew.frames[0].head}</g>` + st.crew.seat + st.crew.back).join("") + b.front + b.figure;
  section("On the bridge, before", "As it is now, for comparison.", 640, 360, old);
  section("At the desk", "The new seated figure in the home scene. Legs reach the floor, the chair back sits on a post so the hips show on the seat.", 640, 360, room({ id: "fs3" }) + place(320, 257, 1.04, seated(SIT)));
  section("At the desk, before", "As it is now.", 640, 360, room({ id: "fs4" }) + seatedBack());
  const p = overheadParts({ id: "fs5" });
  const above = fromAbove([404, 150]);
  const desk = p.desk + p.mug + p.steam.join("") + p.book;
  section(
    "From above (QOTD)",
    "Left: what the picture shows. Right: the whole figure, with the bottom of the picture as a dashed line. Real hands: the left one flat on the page, the right one in a writing grip. The head is drawn as hair, not rings.",
    1290,
    520,
    `<svg x="0" y="80" width="640" height="360" viewBox="0 0 640 360">${desk}${above.all}</svg><rect x="0" y="80" width="640" height="360" class="frame"/>` +
      `<svg x="650" y="0" width="640" height="520" viewBox="0 -20 640 520">${desk}${above.all}<line x1="-20" y1="360" x2="660" y2="360" class="cut"/></svg>`,
  );
  const old5 = overheadParts({ id: "fs6" });
  section("From above, before", "As it is now.", 640, 360, old5.desk + old5.mug + old5.steam.join("") + old5.book + old5.you + old5.armL + `<g transform="translate(404 150)">${old5.hand}</g>` + old5.head);
}

// 6. crew, close
{
  let art = "";
  art += crewSeated(150, 330, 200, 5, 2.2) + crewSeated(430, 330, 200, 12, 2.2);
  section("Crew, close up", "Two of them, large, to check the proportions. Still scribbles: a ball for the head, then scribbled shoulders, back, arms and legs. The chair gets a low back so the person shows above it.", 580, 360, art);
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Figure sheet</title>
<style>
  :root { --paper: #fff; --ink: #242422; --muted: #696963; --rule: #deded8; --i: #242422; --p: #fff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; line-height: 1.45; }
  main { width: min(1180px, calc(100% - 2 * clamp(16px, 4vw, 48px))); margin: 0 auto; padding: clamp(28px, 5vw, 56px) 0 80px; }
  h1 { margin: 0; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 30px; font-weight: 400; letter-spacing: -0.03em; }
  h2 { margin: 0 0 4px; font-family: "Hoefler Text", Baskerville, Georgia, serif; font-size: 22px; font-weight: 400; letter-spacing: -0.02em; }
  .lede, .note { margin: 8px 0 0; max-width: 720px; color: var(--muted); font-size: 15px; }
  .note { margin: 0 0 12px; }
  section { padding: 24px 0; border-top: 1px solid var(--rule); margin-top: 24px; }
  section + section { margin-top: 0; }
  svg.sheet { display: block; max-width: 100%; height: auto; border: 1.5px solid var(--ink); background: var(--p); }
  .ink { fill: none; stroke: var(--i); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .ink .pf { fill: var(--p); }
  .ink .k { fill: var(--i); }
  .ink .ki { fill: var(--i); stroke: none; }
  .ink .kp { fill: var(--p); stroke: none; }
  .ink .pl { fill: none; stroke: var(--p); }
  .ink .thin { stroke-width: 1.5; }
  .ink .str { stroke-width: 1.3; }
  .guide { stroke: var(--rule); stroke-width: 1.2; }
  .frame { fill: none; stroke: var(--i); stroke-width: 1.5; }
  .cut { stroke: var(--muted); stroke-width: 1.6; stroke-dasharray: 7 6; }
  .lab { font: 13px "Helvetica Neue", Arial, sans-serif; fill: var(--muted); stroke: none; }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }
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
  <h1>Figure sheet</h1>
  <p class="lede">The redrawn figure, before any of it goes into the site. One head, real hands, and a body whose parts join.</p>
${sections
  .map(
    (s) => `  <section>
    <h2>${s.title}</h2>
    <p class="note">${s.note}</p>
    <svg class="sheet" viewBox="0 0 ${s.w} ${s.h}" width="${s.w}" role="img" aria-label="${s.title}">
      <g class="ink" filter="url(#wob)">${s.art}</g>
      ${s.extra}
    </svg>
  </section>`,
  )
  .join("\n")}
</main>
</body>
</html>
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), "../../storyboard", "figure.html");
  writeFileSync(out, html);
  console.log(`wrote ${out} (${sections.length} sections, ${Math.round(html.length / 1024)} KB)`);
}
