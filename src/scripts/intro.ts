// Plays the opening on the home page. The drawing is already on the page (src/components/Intro.astro).
// Order of play: bridge -> the order -> the jump (loops until a click) -> pull back out of the monitor -> home.
// From home, the Adventures link plays one more scene before the browser leaves: a backpack through the
// window, the fall off the page, the landing on the trail.

type State = "boot" | "bridge" | "order" | "jump" | "pull" | "home";
type Mode = "idle" | "alert" | "brace";
type Frame = Keyframe & { transform?: string };

const FRAMED = "translate(104px, -8px) scale(0.88)"; // the bridge moves over to make room for the portrait
const OUT = "cubic-bezier(0.2, 0.9, 0.25, 1)"; // fast start, soft stop
const IN = "cubic-bezier(0.7, 0, 1, 0.6)"; // slow start, fast end

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const done = (a: Animation) => a.finished.then(() => {}, () => {});

/** A run of poses. Each step eases into the next. `at` pins a pose to a point in time (0 to 1). */
const poses = (...list: (string | [string, number])[]): Frame[] =>
  list.map((p) => (typeof p === "string" ? { transform: p, easing: "ease-in-out" } : { transform: p[0], offset: p[1], easing: "ease-in-out" }));

/** Move to a pose and stay there. */
function settle(el: SVGElement | HTMLElement, to: string, ms: number, easing = OUT) {
  const from = getComputedStyle(el).transform;
  el.style.transform = to;
  return el.animate([{ transform: from }, { transform: to }], { duration: ms, easing });
}

// ---------------------------------------------------------------------------------------------
// Crew. Each one is a scribble in a chair. The parts, outside in:
//   shake  whole seat, for the constant tremble in hyperspace
//   top    chair and crew member together, turning or leaning on the chair post
//   fig    the crew member alone, so they can hop out of the seat
//   body   shoulders
//   head
// ---------------------------------------------------------------------------------------------

class Crew {
  readonly side: number;
  readonly x: number;
  readonly shake: SVGGElement;
  readonly top: SVGGElement;
  readonly fig: SVGGElement;
  readonly head: SVGGElement;
  readonly bang: SVGTextElement;
  private live = new Set<Animation>();
  startled = false;
  braced = false;

  constructor(readonly el: SVGGElement, readonly n: number) {
    this.side = Number(el.dataset.side);
    this.x = Number(el.dataset.x);
    this.shake = el.querySelector(".crew-shake")!;
    this.top = el.querySelector(".crew-top")!;
    this.fig = el.querySelector(".crew-fig")!;
    this.head = el.querySelector(".crew-head")!;
    this.bang = el.querySelector(".crew-bang")!;
  }

  play(el: SVGElement, frames: Frame[], o: KeyframeAnimationOptions) {
    const a = el.animate(frames, o);
    this.live.add(a);
    return done(a).then(() => void this.live.delete(a));
  }

  hold(el: SVGElement, to: string, ms: number, easing = OUT) {
    const a = settle(el, to, ms, easing);
    this.live.add(a);
    return done(a).then(() => void this.live.delete(a));
  }

  /** Drop whatever they were doing and sit normally. */
  reset() {
    this.live.forEach((a) => a.cancel());
    this.live.clear();
    for (const el of [this.shake, this.top, this.fig, this.head]) el.style.transform = "";
    this.startled = false;
    this.braced = false;
  }
}

// --- single moves ---

/** Working the desk: shoulders shuffle side to side, head down. */
function typing(c: Crew, ms: number, hard = false) {
  const beat = hard ? 115 : 185;
  const n = Math.max(2, Math.round(ms / beat));
  const amp = hard ? 5.5 : 3.2;
  const sway = ["none"];
  for (let i = 0; i < n; i++) sway.push(`rotate(${((i % 2 ? -1 : 1) * amp * rand(0.55, 1)).toFixed(2)}deg) translateY(${i % 2 ? 0 : -0.5}px)`);
  sway.push("none");
  const dip = hard ? 1.7 : 1.1;
  return Promise.all([
    c.play(c.fig, poses(...sway), { duration: n * beat }),
    c.play(c.head, poses("none", `translateY(${dip}px)`, `translateY(${dip * 0.55}px)`, `translateY(${dip}px)`, "none"), { duration: n * beat }),
  ]);
}

/** Look to one side. The head goes first and the chair follows. */
function glance(c: Crew, dir: number, ms = 1500) {
  const look = `translate(${dir * 2.6}px, -0.5px) rotate(${dir * 16}deg)`;
  return Promise.all([
    c.play(c.head, poses("none", [`translate(${-dir * 0.7}px, 0.3px) rotate(${-dir * 5}deg)`, 0.1], [look, 0.28], [look, 0.74], "none"), { duration: ms }),
    c.play(c.top, poses("none", [`rotate(${dir * 5}deg)`, 0.36], [`rotate(${dir * 5}deg)`, 0.76], "none"), { duration: ms, delay: 70 }),
  ]);
}

const nod = (c: Crew) => c.play(c.head, poses("none", "translateY(1.7px)", "translateY(-0.2px)", "translateY(1.4px)", "none"), { duration: 560 });

/** A hop in the seat. Squash, stretch, land. The head trails behind the body. */
function hop(c: Crew, lift = 2.4, ms = 620) {
  return Promise.all([
    c.play(
      c.fig,
      poses(
        "none",
        ["translateY(1.4px) scale(1.1, 0.88)", 0.18],
        [`translateY(${-lift}px) scale(0.93, 1.12)`, 0.46],
        ["translateY(0.9px) scale(1.07, 0.93)", 0.74],
        "none",
      ),
      { duration: ms },
    ),
    c.play(c.head, poses("none", ["translateY(1.1px)", 0.26], [`translateY(${-lift * 0.7}px)`, 0.58], ["translateY(1.2px)", 0.84], "none"), { duration: ms + 60 }),
  ]);
}

/** Arms-up stretch: the whole scribble pulls tall, the head rolls, then they drop back. */
function stretch(c: Crew) {
  const tall = "translateY(-2.2px) scale(0.9, 1.22)";
  return Promise.all([
    c.play(c.fig, poses("none", ["scale(1.07, 0.92)", 0.13], [tall, 0.36], [`${tall} rotate(4deg)`, 0.55], [`${tall} rotate(-3deg)`, 0.72], ["scale(1.05, 0.95)", 0.9], "none"), { duration: 2100 }),
    c.play(
      c.head,
      poses("none", ["translateY(0.9px)", 0.13], ["translateY(-3.2px) rotate(-11deg)", 0.38], ["translateY(-3.2px) rotate(10deg)", 0.68], ["translateY(0.8px)", 0.9], "none"),
      { duration: 2100 },
    ),
  ]);
}

/** Crane up for a look out of the window. */
function peek(c: Crew, ms = 1700) {
  const up = "translateY(-3.8px)";
  return Promise.all([
    c.play(c.head, poses("none", ["translateY(0.6px)", 0.1], [up, 0.26], [`${up} rotate(${-c.side * 7}deg)`, 0.5], [up, 0.76], "none"), { duration: ms }),
    c.play(c.fig, poses("none", ["scale(0.96, 1.09)", 0.28], ["scale(0.96, 1.09)", 0.76], "none"), { duration: ms }),
  ]);
}

/** Duck down behind the chair back. */
const duck = (c: Crew) =>
  Promise.all([
    c.play(c.head, poses("none", ["translateY(3.4px)", 0.22], ["translateY(3.4px)", 0.7], "none"), { duration: 1100 }),
    c.play(c.fig, poses("none", ["translateY(1.6px) scale(1.08, 0.86)", 0.22], ["translateY(1.6px) scale(1.08, 0.86)", 0.7], "none"), { duration: 1100 }),
  ]);

/** The "!" over their head. */
const bang = (c: Crew) =>
  c.play(
    c.bang,
    [
      { opacity: 0, transform: "translateY(4px) scale(0.2)" },
      { opacity: 1, transform: "translateY(-4px) scale(1.4)", offset: 0.16, easing: "ease-out" },
      { opacity: 1, transform: "translateY(-3px) scale(1)", offset: 0.28 },
      { opacity: 1, transform: "translateY(-3px) scale(1)", offset: 0.8 },
      { opacity: 0, transform: "translateY(-6px) scale(0.8)" },
    ],
    { duration: 950 },
  );

// --- what they do in each part of the scene ---

/** Before the order: everyone works, and now and then someone does something else. */
async function idle(c: Crew, crews: Crew[]) {
  const r = Math.random();
  if (r < 0.46) await typing(c, rand(900, 2300));
  else if (r < 0.6) await glance(c, pick([-1, 1]));
  else if (r < 0.7) await nod(c);
  else if (r < 0.79) await hop(c, 2, 560);
  else if (r < 0.87) await stretch(c);
  else if (r < 0.94) await peek(c);
  else {
    // a word with the nearest neighbour: both turn in, one nods
    const other = crews.find((o) => o !== c && o.side === c.side);
    const dir = other ? Math.sign(other.x - c.x) : 1;
    if (other) glance(other, -dir, 1700).then(() => nod(other));
    await glance(c, dir, 1700);
  }
  await wait(rand(120, 650));
}

/** The order lands: jump in the seat, turn to the commander, then get to work fast. */
async function alert(c: Crew) {
  if (c.startled) {
    await typing(c, rand(500, 1100), true);
    if (Math.random() < 0.3) await c.play(c.head, poses("none", "translateY(-1.8px)", "none"), { duration: 300 });
    return;
  }
  c.startled = true;
  await wait(c.n * 75);
  bang(c);
  await Promise.all([
    c.play(
      c.fig,
      poses(
        "none",
        ["translateY(1.3px) scale(1.15, 0.83)", 0.14],
        ["translateY(-8px) scale(0.85, 1.25)", 0.4],
        ["translateY(-8.6px) scale(1, 1.04)", 0.52],
        ["translateY(1.1px) scale(1.17, 0.81)", 0.76],
        ["translateY(-0.7px) scale(0.97, 1.05)", 0.89],
        "none",
      ),
      { duration: 580 },
    ),
    c.play(c.head, poses("none", ["translateY(1.2px)", 0.2], ["translateY(-3.2px)", 0.5], ["translateY(1.8px)", 0.82], "none"), { duration: 640, delay: 30 }),
  ]);
  // turn the chair toward the middle of the room
  const dir = -c.side;
  c.hold(c.head, `translate(${dir * 2.6}px, -0.6px) rotate(${dir * 13}deg)`, 200);
  await c.hold(c.top, `rotate(${dir * 6}deg) scaleX(0.72)`, 300);
  await wait(rand(650, 900));
  c.hold(c.head, "none", 160);
  await c.hold(c.top, "none", 200);
}

/** Hyperspace: pressed into the seat, shaking, and reacting to the ride. */
async function brace(c: Crew) {
  if (!c.braced) {
    c.braced = true;
    await wait(c.n * 40);
    const shudder = ["none"];
    for (let i = 0; i < 7; i++) shudder.push(`translate(${rand(-0.75, 0.75).toFixed(2)}px, ${rand(-0.6, 0.6).toFixed(2)}px)`);
    shudder.push("none");
    c.play(c.shake, shudder.map((transform) => ({ transform })), { duration: rand(330, 470), iterations: Infinity });
    c.play(c.head, poses("none", [`translateY(3.2px) rotate(${c.side * 7}deg)`, 0.3], ["translateY(-0.6px)", 0.66], "none"), { duration: 620 });
    await c.hold(c.top, "translateY(1.8px) scale(1.09, 0.93)", 170);
    await c.hold(c.top, "translateY(0.8px) scale(1.04, 0.98)", 520, "ease-in-out");
    return;
  }
  await wait(rand(1500, 4200));
  const r = Math.random();
  if (r < 0.32) await peek(c, 2100);
  else if (r < 0.58) await glance(c, -c.side, 1300);
  else if (r < 0.8) await duck(c);
  else await typing(c, rand(600, 1000), true);
}

// ---------------------------------------------------------------------------------------------

export function startIntro(root: HTMLElement) {
  const $ = <T extends Element = SVGGElement>(sel: string) => root.querySelector<T>(sel)!;
  const svg = $<SVGSVGElement>("svg");
  const cam = $("#i-cam");
  const frame = $("#i-frame");
  const figure = $("#i-figure");
  const stars = $("#i-stars");
  const planet = $("#i-planet");
  const warp = $("#i-warp");
  const over = $("#i-over");
  const still = $("#i-still");
  const marks = $("#i-marks");
  const box = $("#i-box");
  const name = $("#i-name");
  const next = $("#i-next");
  const me = $("#i-me");
  const line = $<SVGTextElement>("#i-line");
  const text = line.dataset.text ?? "";
  const crews = [...root.querySelectorAll<SVGGElement>(".crew")].map((el, n) => new Crew(el, n));

  let state: State = "boot";
  let step = 0; // goes up on every change of state, so a step that was waiting knows it is out of date
  let typed = false;
  let rush = false;

  const set = (s: State) => {
    state = s;
    root.dataset.state = s;
    return ++step;
  };

  // --- crew ---
  let mode: Mode = "idle";
  let shift = 0;
  const acts = { idle: (c: Crew) => idle(c, crews), alert, brace };

  function crewMode(m: Mode) {
    mode = m;
    const mine = ++shift;
    for (const c of crews) {
      c.reset();
      (async () => {
        if (m === "idle") await wait(c.n * 260 + rand(0, 300));
        while (mine === shift) await acts[mode](c);
      })();
    }
    if (m === "brace") bumps(mine);
  }

  /** Every few seconds the ship hits a bump: the crew bounce one after another, left to right. */
  async function bumps(mine: number) {
    const order = [...crews].sort((a, b) => a.x - b.x);
    await wait(1400);
    while (mine === shift) {
      await wait(rand(2600, 4800));
      if (mine !== shift) return;
      svg.animate(poses("none", "translateY(2.5px)", "translateY(-1.5px)", "none"), { duration: 260 });
      figure.animate(poses("none", ["translateY(1.2px) scale(1.03, 0.97)", 0.3], ["translateY(-0.8px) scale(0.99, 1.02)", 0.65], "none"), { duration: 520 });
      order.forEach((c, i) => setTimeout(() => mine === shift && hop(c, 3.4, 560), i * 85));
    }
  }

  // --- the scene ---

  async function bridge() {
    const mine = set("bridge");
    crewMode("idle");
    await wait(2600);
    if (mine === step) order();
  }

  async function order() {
    const mine = set("order");
    typed = rush = false;
    line.textContent = "";
    next.style.visibility = "hidden";
    marks.style.opacity = "0";
    over.style.opacity = "1";

    settle(frame, FRAMED, 420);
    still.animate(
      [
        { transform: "translate(-80px, 0)", opacity: 0 },
        { transform: "translate(5px, 0)", opacity: 1, offset: 0.72 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 400, easing: OUT },
    );
    box.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 300, delay: 110, easing: OUT, fill: "backwards" });
    name.animate([{ transform: "scale(0)" }, { transform: "scale(1.18)", offset: 0.7 }, { transform: "none" }], { duration: 260, delay: 290, fill: "backwards" });
    await wait(470);
    if (mine !== step) return;

    // the shout: marks fly out of the mouth, the commander punches the word, the crew jump
    marks.style.opacity = "1";
    marks.animate([{ transform: "scale(0.25)" }, { transform: "scale(1.2)", offset: 0.6 }, { transform: "none" }], { duration: 240, easing: OUT });
    marks.animate(poses("none", "scale(1.07)", "none"), { duration: 520, delay: 240, iterations: Infinity });
    svg.animate(poses("none", "translate(-3px, 1px)", "translate(3px, -1px)", "translate(-2px, 0)", "translate(1px, 0)", "none"), { duration: 300 });
    figure.animate(poses("none", ["scale(1.06, 0.95)", 0.2], ["translateY(-1.5px) scale(0.96, 1.06)", 0.45], ["scale(1.02, 0.99)", 0.75], "none"), { duration: 520 });
    crewMode("alert");

    for (let i = 1; i <= text.length; i++) {
      line.textContent = text.slice(0, i);
      if (!rush) await wait(26);
      if (mine !== step) return;
    }
    typed = true;
    next.style.visibility = "";
    // the line stays up until a click, or 3 seconds
    await wait(3000);
    if (mine === step) jump();
  }

  async function jump() {
    const mine = set("jump");
    over.animate([{ opacity: getComputedStyle(over).opacity }, { opacity: 0 }], { duration: 160 });
    over.style.opacity = "0";
    settle(frame, "none", 320, "ease-in-out");

    root.dataset.warp = "";
    stars.animate([{ transform: "none", opacity: 1 }, { transform: "scale(2.8)", opacity: 0 }], { duration: 520, easing: IN });
    planet.animate([{ transform: "none", opacity: 1 }, { transform: "translate(-40px, 150px)", opacity: 1 }], { duration: 520, easing: IN });
    warp.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: IN });
    svg.animate(poses("none", ["scale(1.045)", 0.3], "none"), { duration: 700 });
    figure.animate(poses("none", ["translateY(1.6px) scale(1.04, 0.96)", 0.25], ["translateY(-0.6px) scale(0.99, 1.02)", 0.6], "none"), { duration: 760 });
    crewMode("brace");

    await wait(5000);
    if (mine === step) root.dataset.hint = "";
  }

  async function pull() {
    const mine = set("pull");
    delete root.dataset.hint;
    // the person at the desk comes up into the picture from below as the camera backs away
    me.animate(
      [
        { transform: "translateY(36px)", opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 1500, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
    );
    const zoom = getComputedStyle(cam).transform;
    const a = cam.animate([{ transform: zoom }, { transform: "none" }], { duration: 2000, easing: "cubic-bezier(0.62, 0, 0.2, 1)", fill: "forwards" });
    await done(a);
    if (mine !== step) return;
    set("home");
    a.cancel();
    document.documentElement.classList.remove("intro-on");
    openMenu(true);
  }

  // ---------------------------------------------------------------------------------------------
  // The menu: a black panel on the right of the room with the site's links on it.
  // ---------------------------------------------------------------------------------------------

  const menu = $("#i-menu");
  const panel = $("#m-panel");
  const plate = $("#m-name");
  const items = [...root.querySelectorAll<SVGAElement>(".m-item")];
  const picked = () => items.find((it) => it.classList.contains("sel"));
  const pickItem = (it: SVGAElement) => items.forEach((o) => o.classList.toggle("sel", o === it));
  const menuOpen = () => "menu" in root.dataset && !trip;

  /** Show the menu. With `slam`, the panel shoots in from the right and the links land one after another. */
  function openMenu(slam: boolean) {
    root.dataset.menu = "";
    menu.style.transform = "";
    pickItem(items[0]);
    if (!slam) return;
    panel.animate([{ transform: "translateX(240px)" }, { transform: "translateX(-10px)", offset: 0.7 }, { transform: "none" }], { duration: 300, easing: OUT });
    plate.animate([{ transform: "scale(0)" }, { transform: "scale(1.2)", offset: 0.7 }, { transform: "none" }], { duration: 240, delay: 200, fill: "backwards" });
    items.forEach((it, i) =>
      it.animate(
        [
          { transform: "translate(190px, -24px)", opacity: 0 },
          { transform: "translate(-8px, 1px)", opacity: 1, offset: 0.7 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 240, delay: 230 + i * 90, easing: OUT, fill: "backwards" },
      ),
    );
  }

  /** The whole menu leaves to the right. */
  function closeMenu() {
    return done(settle(menu, "translateX(260px)", 170, IN)).then(() => {
      delete root.dataset.menu;
    });
  }

  for (const it of items) {
    it.addEventListener("pointerenter", () => pickItem(it));
    it.addEventListener("focus", () => pickItem(it));
    // the picture's own click handler is for moving the opening along, not for links
    it.addEventListener("click", (e) => e.stopPropagation());
  }

  /** Straight to the end, from anywhere. */
  function skip() {
    step++;
    for (const a of root.getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation)) a.cancel();
    over.style.opacity = "0";
    frame.style.transform = "";
    delete root.dataset.hint;
    root.dataset.warp = "";
    set("home");
    crewMode("brace");
    document.documentElement.classList.remove("intro-on");
    openMenu(false);
  }

  // ---------------------------------------------------------------------------------------------
  // Adventures
  // ---------------------------------------------------------------------------------------------

  const spots = JSON.parse($("#a-fx").dataset.at ?? "{}") as { drop: number; packHit: number[]; packFall: number[]; packLand: number[]; faller: number[]; land: number[] };
  const world = $("#a-world");
  const tip = $("#a-tip");
  const sitHit = $("#a-sit-hit");
  const chair = $("#a-chair");
  const pack = $("#a-pack");
  const packIn = $("#a-pack-in");
  const speed = $("#a-speed");
  const shards = $("#a-shards");
  const burst = $("#a-burst");
  const whump = $("#a-whump");
  const cutIn = $("#a-cut");
  const huh = $("#a-huh");
  const fallLines = $("#a-fall-lines");
  const faller = $("#a-faller");
  const you = $("#a-you");
  const thud = $("#a-thud");
  const dizzy = $("#a-dizzy");
  const puffs = [...root.querySelectorAll<SVGGElement>("#a-dust > g")];
  const hikers = [...root.querySelectorAll<SVGGElement>(".a-hiker")];

  const place = ([x, y, r]: number[], s = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
  const show = (...els: SVGElement[]) => els.forEach((el) => (el.style.opacity = "1"));
  const hide = (...els: SVGElement[]) => els.forEach((el) => (el.style.opacity = ""));
  const pop = (el: SVGElement, ms: number, delay = 0) =>
    el.animate([{ transform: "scale(0.3)" }, { transform: "scale(1.28)", offset: 0.6 }, { transform: "none" }], { duration: ms, delay, easing: OUT, fill: "backwards" });

  let trip: string | null = null; // where the Adventures scene ends up, while it is playing

  async function adventure(href: string) {
    if (state !== "home") skip();
    trip = href;
    const mine = ++step;
    const live = () => mine === step;
    const P = spots;
    await closeMenu();
    if (!live()) return;

    // 1. The backpack comes through the window.
    root.dataset.adv = "hit";
    show(pack);
    pack.style.transform = place([96, 128, -80], 0.7);
    settle(pack, place(P.packHit), 210, "linear");
    speed.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 460 });
    shards.animate(
      [
        { opacity: 1, transform: "translate(-16px, -8px)" },
        { opacity: 1, transform: "translate(8px, 10px)", offset: 0.6 },
        { opacity: 0, transform: "translate(14px, 34px)" },
      ],
      { duration: 560, easing: "ease-out" },
    );
    await wait(200);
    if (!live()) return;

    // 2. It hits. The moment holds, and your face cuts in on the right.
    root.dataset.hit = "";
    show(burst, whump, cutIn);
    svg.animate(poses("none", "translate(7px, 2px)", "translate(-5px, -2px)", "translate(3px, 1px)", "none"), { duration: 280 });
    pop(burst, 200);
    pop(whump, 220);
    tip.style.transform = "rotate(13deg)";
    tip.animate(poses("none", ["rotate(17deg)", 0.4], ["rotate(11.5deg)", 0.7], "rotate(13deg)"), { duration: 380 });
    cutIn.animate([{ transform: "translateX(230px)" }, { transform: "translateX(-6px)", offset: 0.75 }, { transform: "none" }], { duration: 240, delay: 70, easing: OUT, fill: "backwards" });
    huh.animate([{ transform: "scale(0)" }, { transform: "scale(1.4) rotate(-8deg)", offset: 0.6 }, { transform: "none" }], { duration: 240, delay: 260, fill: "backwards" });
    await wait(1050);
    if (!live()) return;

    // 3. Off the page. You and the pack drop out of the bottom, the chair goes over, and the camera follows you down.
    root.dataset.adv = "fall";
    hide(burst, whump);
    settle(cutIn, "translateX(240px)", 160, IN);
    chair.style.transform = "rotate(66deg)";
    chair.animate(poses("none", ["rotate(71deg)", 0.6], ["rotate(62deg)", 0.82], "rotate(66deg)"), { duration: 480 });
    done(settle(sitHit, "translate(36px, 340px) rotate(80deg)", 400, IN)).then(() => live() && (sitHit.style.opacity = "0"));
    settle(pack, place([330, 470, 50]), 400, IN);
    await wait(120);
    if (!live()) return;
    const FALL = 1650;
    world.animate([{ transform: "translateY(0px)" }, { transform: `translateY(${-P.drop}px)` }], { duration: FALL, easing: "cubic-bezier(0.5, 0, 0.85, 0.7)", fill: "forwards" });
    await wait(450);
    if (!live()) return;
    // the camera catches up: you come back into the picture from below, tumbling
    show(faller);
    hide(cutIn);
    setTimeout(() => live() && root.dataset.adv === "fall" && show(fallLines), 420);
    faller.style.transform = "translateY(300px) rotate(-35deg)";
    settle(faller, "rotate(14deg)", 480, OUT);
    const tumble = faller.animate(poses("rotate(14deg)", "rotate(-16deg)"), { duration: 300, delay: 480, direction: "alternate", iterations: Infinity });
    pack.style.transform = place([P.packFall[0], P.packFall[1] + 330, 0]);
    settle(pack, place(P.packFall), 600, OUT);
    const spin = packIn.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 1100, iterations: Infinity });
    await wait(FALL - 450 - 220);
    if (!live()) return;
    // the ground comes up: you go in flat, the pack is left behind for a moment
    tumble.cancel();
    settle(faller, `translate(${P.land[0] - P.faller[0]}px, ${P.land[1] - P.faller[1]}px) rotate(62deg)`, 220, IN);
    settle(pack, place([P.packFall[0] - 20, -90, 60]), 260, "ease-in");
    await wait(220);
    if (!live()) return;

    // 4. Landing, in trail clothes. The hikers jump, the pack lands on you, then they wave.
    root.dataset.adv = "land";
    hide(faller, fallLines);
    show(you, thud);
    svg.animate(poses("none", "translateY(9px)", "translateY(-5px)", "translateY(3px)", "none"), { duration: 340 });
    you.animate([{ transform: "scale(1.22, 0.55)" }, { transform: "scale(0.95, 1.14)", offset: 0.55 }, { transform: "none" }], { duration: 320, easing: OUT });
    pop(thud, 220);
    for (const p of puffs) p.animate([{ transform: "scale(0.4)", opacity: 1 }, { transform: "scale(1.5) translateY(-6px)", opacity: 0 }], { duration: 700, easing: "ease-out" });
    hikers.forEach((h, i) =>
      h.animate(poses("none", ["translateY(2px) scale(1.08, 0.9)", 0.2], ["translateY(-11px) scale(0.94, 1.1)", 0.5], ["translateY(1px) scale(1.05, 0.94)", 0.8], "none"), {
        duration: 420,
        delay: 40 + i * 70,
      }),
    );
    await wait(260);
    if (!live()) return;
    spin.cancel();
    pack.style.transform = place([P.packLand[0] + 30, -70, 70]);
    await done(settle(pack, place(P.packLand), 230, IN));
    if (!live()) return;
    const [px, py, pr] = P.packLand;
    pack.animate([{ transform: place(P.packLand) }, { transform: place([px, py - 13, pr - 9]), offset: 0.45 }, { transform: place(P.packLand) }], { duration: 280, easing: "ease-out" });
    you.animate(poses("none", "scale(1.05, 0.86)", "none"), { duration: 240 });
    svg.animate(poses("none", "translateY(4px)", "translateY(-2px)", "none"), { duration: 220 });
    await wait(320);
    if (!live()) return;
    show(dizzy);
    dizzy.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 1500, iterations: Infinity });
    await wait(120);
    if (!live()) return;
    root.dataset.wave = "";
    await wait(1400);
    if (live()) leave();
  }

  /** Cut to the gallery. */
  function leave() {
    if (trip && trip !== "#") location.assign(trip);
  }

  /** Coming back from the gallery to a page the browser kept in memory: put the room back as it was. */
  function unwind() {
    step++;
    trip = null;
    for (const a of root.getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation)) a.cancel();
    for (const el of root.querySelectorAll<SVGElement>("#a-world, #a-world [id^='a-'], #a-fx [id^='a-'], #a-dust > g")) {
      el.style.transform = "";
      el.style.opacity = "";
    }
    delete root.dataset.adv;
    delete root.dataset.hit;
    delete root.dataset.wave;
    crewMode("brace");
    openMenu(false);
  }
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && trip) unwind();
  });

  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  for (const link of items.filter((it) => (it.getAttribute("href") ?? "").replace(/\/$/, "") === "/adventure-pics")) {
    link.addEventListener("click", (e) => {
      // a new-tab click, less motion asked for, or the picture scrolled away: just follow the link
      if (trip || lessMotion.matches || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const box = root.getBoundingClientRect();
      if (box.bottom < 120 || box.top > window.innerHeight - 120) return;
      e.preventDefault();
      adventure(link.getAttribute("href")!);
    });
  }

  function advance() {
    if (trip) return leave(); // a click during the Adventures scene goes straight to the gallery
    if (state === "bridge") order();
    else if (state === "order") typed ? jump() : (rush = true);
    else if (state === "jump") pull();
  }

  root.addEventListener("click", advance);
  document.addEventListener("keydown", (e) => {
    const at = document.activeElement;
    const free = !at || at === document.body || at === root;
    if (menuOpen()) {
      // up and down move through the menu; Enter opens the picked link
      const onItem = items.includes(at as SVGAElement);
      if (!free && !onItem) return;
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step) {
        e.preventDefault();
        const next = items[(items.indexOf(picked() ?? items[0]) + step + items.length) % items.length];
        pickItem(next);
        next.focus();
      } else if (e.key === "Enter" && free) {
        e.preventDefault();
        const it = picked();
        // the Adventures link plays its scene and cancels the click; any other link is just followed
        if (it && it.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))) location.assign(it.getAttribute("href")!);
      }
      return;
    }
    if (state === "home" || !free || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    advance();
  });

  // For checking each part by hand while developing. Not in the built site.
  if (import.meta.env.DEV) {
    const freeze = () => {
      step++;
      shift++;
      root.getAnimations({ subtree: true }).forEach((a) => a.pause());
    };
    Object.assign(window, { intro: { bridge, order, jump, pull, skip, crewMode, crews, freeze, adventure, unwind, openMenu } });
  }

  root.dataset.ready = "";
  // If the page did not wind the intro back to the start (less motion asked for), it stays as a still.
  if (root.dataset.state === "boot") bridge();
}
