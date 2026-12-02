// Plays the opening on the home page. The drawing is already on the page (src/components/Intro.astro).
// Order of play: bridge -> the order (the ship jumps to hyperspace behind it, and the line waits for a click) ->
// the whole bridge in hyperspace -> pull back out of the monitor -> home.
// From home, the Adventures link plays one more scene before the browser leaves: a backpack through the
// window, the fall off the page, the landing on the trail. The About link turns the camera to the next wall,
// where a projector shows the About text scrolling away.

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
  const pan = `translateX(${getComputedStyle(root).getPropertyValue("--pan").trim()})`; // where the camera rests at home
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

  /** The part of the drawing the window shows, in drawing units. The 640 by 360 frame is fitted inside the
   *  window, so this is wider or taller than the frame. */
  const view = () => {
    const r = root.getBoundingClientRect();
    const k = Math.min(r.width / 640, r.height / 360) || 1;
    const w = r.width / k;
    const h = r.height / k;
    return { left: 320 - w / 2, right: 320 + w / 2, top: 180 - h / 2, bottom: 180 + h / 2 };
  };

  let state = (root.dataset.state ?? "boot") as State; // "home" when the page was left as a still (less motion asked for)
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
      if (!busy()) svg.animate(poses("none", "translateY(2.5px)", "translateY(-1.5px)", "none"), { duration: 260 });
      figure.animate(poses("none", ["translateY(1.2px) scale(1.03, 0.97)", 0.3], ["translateY(-0.8px) scale(0.99, 1.02)", 0.65], "none"), { duration: 520 });
      order.forEach((c, i) => setTimeout(() => mine === shift && hop(c, 3.4, 560), i * 85));
    }
  }

  // --- the scene ---

  async function bridge() {
    const mine = set("bridge");
    warping = false;
    delete root.dataset.warp;
    crewMode("idle");
    await wait(1200);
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
    // the ship jumps by itself a beat after the order. The line stays up over it until a click.
    await wait(450);
    if (mine !== step) return;
    engage();
    // after 5 seconds a prompt says a click is wanted
    await wait(4550);
    if (mine === step) root.dataset.hint = "";
  }

  let warping = false;
  /** Hyperspace starts: the stars stretch away, the streaks take over, the ship lurches. It runs until the camera leaves. */
  function engage() {
    if (warping) return;
    warping = true;
    root.dataset.warp = "";
    stars.animate([{ transform: "none", opacity: 1 }, { transform: "scale(2.8)", opacity: 0 }], { duration: 520, easing: IN });
    planet.animate([{ transform: "none", opacity: 1 }, { transform: "translate(-40px, 150px)", opacity: 1 }], { duration: 520, easing: IN });
    warp.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: IN });
    svg.animate(poses("none", ["scale(1.045)", 0.3], "none"), { duration: 700 });
    figure.animate(poses("none", ["translateY(1.6px) scale(1.04, 0.96)", 0.25], ["translateY(-0.6px) scale(0.99, 1.02)", 0.6], "none"), { duration: 760 });
    crewMode("brace");
  }

  /** The click on the line: the line and the still leave, and the picture goes back to the whole bridge, in hyperspace. */
  async function jump() {
    const mine = set("jump");
    delete root.dataset.hint;
    over.animate([{ opacity: getComputedStyle(over).opacity }, { opacity: 0 }], { duration: 160 });
    over.style.opacity = "0";
    settle(frame, "none", 320, "ease-in-out");
    engage(); // a click that came before the ship jumped

    // a few seconds of the whole bridge, then the camera pulls back by itself
    await wait(2600);
    if (mine === step) pull();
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
    const a = cam.animate([{ transform: zoom }, { transform: pan }], { duration: 2000, easing: "cubic-bezier(0.62, 0, 0.2, 1)", fill: "forwards" });
    await done(a);
    if (mine !== step) return;
    set("home");
    a.cancel();
    openMenu(true);
  }

  // ---------------------------------------------------------------------------------------------
  // The menu: a black panel on the left of the room with the site's links on it.
  // ---------------------------------------------------------------------------------------------

  const menu = $("#i-menu");
  const panel = $("#m-panel");
  const plate = $("#m-name");
  const items = [...root.querySelectorAll<SVGAElement>(".m-item")];
  const picked = () => items.find((it) => it.classList.contains("sel"));
  const pickItem = (it: SVGAElement) => items.forEach((o) => o.classList.toggle("sel", o === it));
  const menuOpen = () => "menu" in root.dataset && !trip && !busy();
  /** How far the panel has to go to be out of the window on the left. */
  const offLeft = () => {
    const v = view();
    return v.left - (208 - (44 / 372) * (v.top + 6)) - 20;
  };

  /** Show the menu. With `slam`, the panel shoots in from the left and the links land one after another. */
  function openMenu(slam: boolean) {
    root.dataset.menu = "";
    menu.style.transform = "";
    pickItem(items[0]);
    if (!slam) return;
    panel.animate([{ transform: `translateX(${offLeft()}px)` }, { transform: "translateX(10px)", offset: 0.7 }, { transform: "none" }], { duration: 300, easing: OUT });
    land(200);
  }

  /** The name and the links land on the panel one after another. */
  function land(delay: number) {
    plate.animate([{ transform: "scale(0)" }, { transform: "scale(1.2)", offset: 0.7 }, { transform: "none" }], { duration: 240, delay, fill: "backwards" });
    items.forEach((it, i) =>
      it.animate(
        [
          { transform: "translate(-190px, 24px)", opacity: 0 },
          { transform: "translate(8px, -1px)", opacity: 1, offset: 0.7 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 240, delay: delay + 30 + i * 90, easing: OUT, fill: "backwards" },
      ),
    );
  }

  /** The whole menu leaves to the left. */
  function closeMenu() {
    return done(settle(menu, `translateX(${offLeft()}px)`, 190, IN)).then(() => {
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
    cam.style.transform = "";
    delete root.dataset.hint;
    root.dataset.warp = "";
    set("home");
    crewMode("brace");
    openMenu(false);
  }

  // ---------------------------------------------------------------------------------------------
  // About: the camera turns to the next wall, where a projector throws a picture. The About text scrolls up
  // that picture and away into the distance. Each word is moved and sized here, frame by frame: text on a
  // tilted HTML box comes out with some letters leaning and some not in Chrome.
  // ---------------------------------------------------------------------------------------------

  const about = root.querySelector<HTMLElement>(".about")!;
  const screen = root.querySelector<HTMLElement>(".about-screen")!;
  const reel = root.querySelector<HTMLElement>(".about-text")!;
  const thrown = $<SVGRectElement>("#b-screen"); // the picture on the wall
  const aboutItem = items.find((it) => it.getAttribute("href") === "#about");
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const turner = root.querySelector<HTMLElement>(".turn")!;
  const TURN = "cubic-bezier(0.65, 0, 0.25, 1)";
  let eye = 0; // how far the camera is from each wall, in pixels
  /** The room turned `deg` degrees about the camera. */
  const yaw = (deg: number) => `translateZ(${eye}px) rotateY(${deg}deg) translateZ(${-eye}px)`;
  const findEye = () => {
    const r = root.getBoundingClientRect();
    eye = spots.eye * Math.min(r.width / 640, r.height / 360);
    root.style.setProperty("--eye", `${eye}px`);
  };
  const SPEED = 0.15; // the words go this far up the plane each second, in picture heights
  // The words lie on a plane tipped back 65 degrees from the picture's bottom edge. The eye is 1.81 picture
  // heights from the picture and 0.355 above its bottom edge. The page's CSS (.about-sky) uses the same numbers.
  const SIN = 0.9063;
  const COS = 0.4226;
  const EYE_FAR = 1.81;
  const EYE_UP = 0.355;
  const GONE = 5.2; // this many picture heights up the plane, a word has faded out
  const END = 2.4; // About closes once the last line is this far up: small and fading, not a long empty wait
  const ink = root.querySelector<HTMLCanvasElement>(".about-ink")!;
  const videoOpen = () => !!about.querySelector("dialog[open]");
  type Word = { el: HTMLElement; u: number; y: number; off: boolean };
  let words: Word[] | undefined;
  let size = { h: 1, tall: 0 }; // height of the picture, and of the text laid out flat
  let aboutOn = false;
  let leaving = false;
  let rolling = 0; // goes up each time the words start or stop
  let held = false; // the words wait while the pointer is on a link or a video is open

  /** Put every word in a box of its own, once, so each can be moved alone. */
  function split() {
    const list: Word[] = [];
    const box = (text: string) => {
      const el = document.createElement("span");
      el.className = "w";
      el.textContent = text;
      list.push({ el, u: 0, y: 0, off: false });
      return el;
    };
    const walker = document.createTreeWalker(reel, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) {
      const t = walker.currentNode as Text;
      if (t.data.trim() && !t.parentElement?.closest("dialog, script, style")) texts.push(t);
    }
    for (const t of texts) {
      t.replaceWith(
        ...t.data
          .split(/(\s+)/)
          .filter(Boolean)
          .map((part) => (part.trim() ? box(part) : " ")),
      );
    }
    // a list's own bullets cannot be moved, so each item gets a dot that can
    for (const li of reel.querySelectorAll("li")) {
      const dot = box("•");
      dot.classList.add("w-dot");
      li.prepend(dot, " ");
    }
    return list;
  }

  /** Fit the text box to the picture on the wall, note where each word sits with the text laid out flat, and
   *  paint the flat text on the canvas. */
  function measure() {
    const on = thrown.getBoundingClientRect();
    const all = root.getBoundingClientRect();
    Object.assign(screen.style, { left: `${on.left - all.left}px`, top: `${on.top - all.top}px`, width: `${on.width}px`, height: `${on.height}px` });
    for (const w of words!) w.el.style.transform = "";
    const flat = reel.getBoundingClientRect();
    const mid = flat.left + flat.width / 2;

    // the canvas holds more pixels than it shows, as the near words are drawn larger than life
    const ratio = Math.min(devicePixelRatio * 1.5, Math.sqrt(9e6 / (flat.width * flat.height)));
    ink.width = Math.round(flat.width * ratio);
    ink.height = Math.round(flat.height * ratio);
    Object.assign(ink.style, { width: `${flat.width}px`, height: `${flat.height}px`, marginLeft: `${-flat.width / 2}px` });
    const pen = ink.getContext("2d")!;
    pen.scale(ratio, ratio);
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim() || "#fff";

    for (const w of words!) {
      const r = w.el.getBoundingClientRect();
      w.u = r.left + r.width / 2 - mid; // from the middle line
      w.y = r.top + r.height / 2 - flat.top; // from the top of the text
      const look = getComputedStyle(w.el);
      if (look.display === "none") continue;
      pen.font = `${look.fontStyle} ${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
      const m = pen.measureText(w.el.textContent ?? "");
      const x = r.left - flat.left;
      // the word's box is one line tall, with the letters set in the middle of it
      const base = r.top - flat.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      pen.fillStyle = paper;
      pen.fillText(w.el.textContent ?? "", x, base);
      if (w.el.closest("a")) {
        const px = parseFloat(look.fontSize);
        pen.fillStyle = "#aaa";
        pen.fillRect(x, base + px * 0.13, r.width, Math.max(1, px / 15));
      }
    }
    size = { h: on.height, tall: flat.height };
  }

  /** Show the words with the top of the text `run` pixels up the plane from the picture's bottom edge. */
  function draw(run: number) {
    const h = size.h;
    const d = EYE_FAR * h;
    const eye = EYE_UP * h;
    ink.style.transform = `translateY(${(-run).toFixed(2)}px)`;
    // the unseen real words follow, so each link is under the pointer where it is seen
    for (const w of words!) {
      const far = run - w.y; // how far up the plane this word has gone
      const off = far < -0.3 * h || far > GONE * h;
      if (off !== w.off) w.el.style.visibility = (w.off = off) ? "hidden" : "";
      if (off) continue;
      const s = d / (d + far * SIN); // things further off are smaller
      const up = eye + (far * COS - eye) * s; // how high the word shows, above the picture's bottom edge
      const sy = s * s * (COS + (eye * SIN) / d); // lines also close up with distance
      w.el.style.transform = `translate(${(w.u * (s - 1)).toFixed(1)}px, ${(h - up - w.y).toFixed(1)}px) scale(${s.toFixed(3)}, ${sy.toFixed(3)})`;
    }
  }

  /** Start the words from the bottom. They go until the last one has faded, then About closes. */
  function roll() {
    const mine = ++rolling;
    let run = 0.04; // in picture heights, so a resize does not throw it off
    let last = performance.now();
    const tick = (now: number) => {
      if (mine !== rolling) return;
      if (!held) run += (Math.min(now - last, 60) / 1000) * SPEED;
      last = now;
      draw(run * size.h);
      if (run * size.h > size.tall + END * size.h) return void closeAbout();
      requestAnimationFrame(tick);
    };
    draw(run * size.h);
    requestAnimationFrame(tick);
  }

  async function openAbout() {
    if (state !== "home" || !menuOpen()) return;
    aboutOn = true;
    const mine = ++step;
    if (lessMotion.matches) {
      root.dataset.about = "still";
      return;
    }
    // the menu leaves, and the camera turns a quarter turn to the wall on the right
    findEye();
    root.dataset.about = "turn";
    closeMenu();
    await wait(150);
    const turn = turner.animate([{ transform: yaw(0) }, { transform: yaw(90) }], { duration: 950, easing: TURN, fill: "forwards" });
    await done(turn);
    words ??= split();
    root.dataset.about = "crawl";
    turn.cancel();
    measure();
    held = false;
    roll();
    // the words flicker on
    screen.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.3 }, { opacity: 0.25, offset: 0.5 }, { opacity: 1 }], { duration: 420 });
  }

  async function closeAbout() {
    // a video open over the words has to be closed first: it would vanish with them
    if (!aboutOn || leaving || videoOpen() || root.dataset.about === "turn") return;
    step++;
    if (root.dataset.about === "still") {
      delete root.dataset.about;
      aboutOn = false;
      return;
    }
    leaving = true;
    if (root.dataset.about === "crawl") await done(screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }));
    rolling++;
    findEye();
    const turn = turner.animate([{ transform: yaw(90) }, { transform: yaw(0) }], { duration: 850, easing: TURN, fill: "forwards" });
    root.dataset.about = "turn";
    screen.getAnimations().forEach((a) => a.cancel());
    screen.style.cssText = "";
    ink.style.cssText = "";
    ink.width = ink.height = 0;
    for (const w of words ?? []) {
      w.el.style.cssText = "";
      w.off = false;
    }
    // the camera turns back to the desk and the menu returns
    await done(turn);
    delete root.dataset.about;
    turn.cancel();
    aboutOn = leaving = false;
    openMenu(true);
    if (aboutItem) pickItem(aboutItem);
  }

  aboutItem?.addEventListener("click", (e) => {
    e.preventDefault();
    openAbout();
  });
  about.addEventListener("click", (e) => {
    e.stopPropagation();
    const at = e.target as Element;
    if (at.closest("dialog")) return;
    if (at.closest("a") && !at.closest(".about-back")) {
      // a link in the words. If it opened a video, the words wait for it.
      setTimeout(() => (held = videoOpen()));
      return;
    }
    e.preventDefault();
    closeAbout();
  });
  // the words hold still while the pointer is on a link, so it can be clicked
  for (const a of about.querySelectorAll(".about-text a")) {
    a.addEventListener("pointerenter", () => (held = true));
    a.addEventListener("pointerleave", () => (held = videoOpen()));
  }
  for (const d of about.querySelectorAll("dialog")) d.addEventListener("close", () => (held = false));
  window.addEventListener("resize", () => root.dataset.about === "crawl" && measure());
  // someone arriving at /#about with the script running gets the picture, not the plain page of text
  if (location.hash === "#about") {
    location.hash = "";
    history.replaceState(null, "", location.pathname + location.search);
  }

  // ---------------------------------------------------------------------------------------------
  // Adventures
  // ---------------------------------------------------------------------------------------------

  const spots = JSON.parse($("#a-fx").dataset.at ?? "{}") as {
    drop: number; packHit: number[]; packFall: number[]; packLand: number[]; faller: number[]; land: number[]; eye: number;
    crane: { lens: number; hinge: number[]; wall: number; size: number; front: number; you: number };
    over: { mug: number[]; coffee: number; book: { cx: number; cy: number; w: number; h: number; tilt: number }; shoulder: number[]; upper: number; fore: number; sleeve: number; grip: number[]; rest: number[] };
    board: { x: number; y: number; w: number; h: number };
  };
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
    if (busy()) return;
    if (state !== "home") skip();
    trip = href;
    const mine = ++step;
    const live = () => mine === step;
    const P = spots;
    // the menu leaves and the room slides back to the middle of the frame
    settle(cam, "none", 280, "ease-in-out");
    await closeMenu();
    await wait(100);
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
    cam.style.transform = "";
    delete root.dataset.adv;
    delete root.dataset.hit;
    delete root.dataset.wave;
    crewMode("brace");
    openMenu(false);
  }
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && trip) unwind();
  });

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

  // ---------------------------------------------------------------------------------------------
  // QOTD and Links. Each swaps the picture for another view of the same room, with the page's words in it.
  //   QOTD   the camera cranes over your head and tilts straight down onto the desk. You write the day's quote
  //          in a notebook.
  //   Links  the drawing turns over like a sheet of paper. The back is the room from the other side, with the
  //          links pinned to a corkboard.
  // ---------------------------------------------------------------------------------------------

  let side: "" | "quote" | "board" = "";
  let swapping = false; // a swap is playing: clicks wait
  const busy = () => aboutOn || side !== "";
  const quoteBox = root.querySelector<HTMLElement>(".quote")!;
  const boardBox = root.querySelector<HTMLElement>(".board")!;
  const itemFor = (path: string) => items.find((it) => (it.getAttribute("href") ?? "").replace(/\/$/, "") === path);

  /** How the drawing sits in the window: pixels per drawing unit, and where its middle is. */
  const fit = () => {
    const r = root.getBoundingClientRect();
    return { k: Math.min(r.width / 640, r.height / 360) || 1, cx: r.width / 2, cy: r.height / 2, left: r.left, top: r.top, w: r.width, h: r.height };
  };
  const unit = () => root.style.setProperty("--u", `${fit().k}px`); // one drawing unit, for the page's CSS
  unit();
  window.addEventListener("resize", unit);
  const toPx = ([x, y]: number[], f = fit()) => [f.cx + (x - 320) * f.k, f.cy + (y - 180) * f.k];
  /** Put an HTML box exactly over a rectangle of the drawing. */
  function placeBox(el: HTMLElement, x: number, y: number, w: number, h: number) {
    const f = fit();
    const [left, top] = toPx([x, y], f);
    Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${w * f.k}px`, height: `${h * f.k}px` });
  }

  // --- QOTD ---

  const lines = [...quoteBox.querySelectorAll<HTMLElement>(".q-line")].map((el) => {
    const on = document.createElement("span");
    const off = document.createElement("span");
    off.className = "q-off";
    el.append(on, off);
    return { text: el.dataset.text ?? "", on, off };
  });
  let letters = lines.reduce((n, l) => n + l.text.length, 0);
  /** For trying other quotes in development. */
  const setQuote = (text: string, by: string) => {
    lines[0].text = text;
    lines[1].text = by;
    letters = text.length + by.length;
  };
  const sleeves = [$<SVGPathElement>("#q-sleeve-edge"), $<SVGPathElement>("#q-sleeve")];
  const hand = $("#q-hand");
  const armRoom = $("#q-room");
  let writing = 0; // goes up each time the writing starts or is stopped
  let written = false;
  let hurry = false;

  /** Show the first n letters of the quote. The rest keep their room on the page, unseen. */
  function showLetters(n: number) {
    let left = n;
    let last: Text | null = null;
    for (const l of lines) {
      const take = Math.max(0, Math.min(l.text.length, left));
      left -= take;
      l.on.textContent = l.text.slice(0, take);
      l.off.textContent = l.text.slice(take);
      if (take && l.on.firstChild) last = l.on.firstChild as Text;
    }
    return last;
  }

  /** The writing arm: sleeve from the shoulder through the elbow to the wrist, and the hand with the pen at `tip`. */
  function poseArm(tip: number[]) {
    const o = spots.over;
    const S = o.shoulder;
    const W = [tip[0] + o.grip[0], tip[1] + o.grip[1]];
    let dx = W[0] - S[0];
    let dy = W[1] - S[1];
    const d = Math.min(Math.hypot(dx, dy) || 1, o.upper + o.fore - 1);
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const along = (o.upper * o.upper - o.fore * o.fore + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, o.upper * o.upper - along * along));
    const E = [S[0] + dx * along - dy * out, S[1] + dy * along + dx * out]; // the elbow bends out to the right
    const path = `M${S[0]},${S[1]} L${E[0].toFixed(1)},${E[1].toFixed(1)} L${W[0].toFixed(1)},${W[1].toFixed(1)}`;
    for (const el of sleeves) el.setAttribute("d", path);
    hand.setAttribute("transform", `translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)})`);
    // The ink filter only draws inside the box round the arm's middle line, which would cut the thick sleeve.
    // An unseen box round the whole arm gives it room.
    const xs = [S[0], E[0], W[0], tip[0]];
    const ys = [S[1], E[1], W[1], tip[1]];
    const m = o.sleeve;
    armRoom.setAttribute("x", (Math.min(...xs) - m).toFixed(1));
    armRoom.setAttribute("y", (Math.min(...ys) - m).toFixed(1));
    armRoom.setAttribute("width", (Math.max(...xs) - Math.min(...xs) + 2 * m).toFixed(1));
    armRoom.setAttribute("height", (Math.max(...ys) - Math.min(...ys) + 2 * m).toFixed(1));
  }

  /** Lay the quote on the notebook page, at a size that fits, with nothing written yet. */
  function layQuote(shown = 0) {
    const b = spots.over.book;
    placeBox(quoteBox, b.cx, b.cy - b.h / 2, b.w, b.h);
    quoteBox.style.transform = `rotate(${b.tilt}deg)`;
    const u = fit().k; // room round the words, in drawing units
    quoteBox.style.padding = `${11 * u}px ${9 * u}px ${7 * u}px ${13 * u}px`;
    showLetters(letters);
    // the largest size at which the whole quote fits on the page
    const wide = quoteBox.clientWidth;
    let lo = 5;
    let hi = Math.max(lo, wide * 0.115);
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      quoteBox.style.fontSize = `${mid}px`;
      if (quoteBox.scrollHeight > quoteBox.clientHeight + 0.5) hi = mid;
      else lo = mid;
    }
    quoteBox.style.fontSize = `${lo}px`;
    showLetters(shown);
  }

  /** Write the quote out. The pen goes to wherever the last letter is. */
  function writeQuote() {
    const mine = ++writing;
    written = hurry = false;
    const span = Math.max(1300, Math.min(4600, letters * 30));
    const start = performance.now();
    let tip = [...spots.over.rest];
    const range = document.createRange();
    const tick = (now: number) => {
      if (mine !== writing) return;
      const t = hurry ? 1 : Math.min(1, (now - start) / span);
      const n = Math.round(letters * t);
      const last = showLetters(n);
      let aim = spots.over.rest;
      if (t < 1 && last && last.length) {
        range.setStart(last, last.length - 1);
        range.setEnd(last, last.length);
        const r = range.getBoundingClientRect();
        const f = fit();
        // a little scribble on top of the travel along the line
        aim = [320 + (r.right - f.left - f.cx) / f.k + 1, 180 + (r.bottom - f.top - f.cy) / f.k - 2.5 + Math.sin(now / 38) * 1.6];
      }
      tip = [tip[0] + (aim[0] - tip[0]) * 0.4, tip[1] + (aim[1] - tip[1]) * 0.4];
      poseArm(tip);
      if (t >= 1) written = true;
      if (t < 1 || Math.hypot(aim[0] - tip[0], aim[1] - tip[1]) > 0.3) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /*
   * The camera move. The view from above lies flat on the room's desk, shrunk to the room's size, its far edge
   * on the line where the desk meets the wall. The front of the desk and the seated figure stand in front of the
   * wall as cutouts. The camera starts level with the desk top, so the top is edge on, as the room drawing has it.
   * It pushes in over the figure's head and rises, then tilts straight down. It ends over the notebook, as high
   * as makes the view from above fill the picture: there the flat drawing takes over.
   */
  const deskBox = root.querySelector<HTMLElement>(".desk")!;
  const cutout = root.querySelector<SVGSVGElement>(".wall-me")!;
  const deskFront = root.querySelector<SVGSVGElement>(".wall-front")!;
  const planYou = $("#q-you"); // you, in the view from above
  const craneParts = [turner, deskBox, cutout, deskFront, planYou];
  const SWEEP = "cubic-bezier(0.45, 0, 0.3, 1)";
  /** The camera's path. Each row: how far along, the share of the way across, up and in, and the tilt in degrees. */
  const PATH = [
    [0, 0, 0, 0, 0],
    [0.42, 0.62, 0.6, 0.62, 4],
    [1, 1, 1, 1, 90],
  ];
  /** A smooth curve through one column of the path. */
  function along(col: number, u: number) {
    let i = 0;
    while (i < PATH.length - 2 && u > PATH[i + 1][0]) i++;
    const slope = (a: number, b: number) => (PATH[b][col] - PATH[a][col]) / (PATH[b][0] - PATH[a][0]);
    const lean = (n: number) => slope(Math.max(0, n - 1), Math.min(PATH.length - 1, n + 1));
    const span = PATH[i + 1][0] - PATH[i][0];
    const t = Math.max(0, Math.min(1, (u - PATH[i][0]) / span));
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * PATH[i][col] + (t3 - 2 * t2 + t) * span * lean(i) + (-2 * t3 + 3 * t2) * PATH[i + 1][col] + (t3 - t2) * span * lean(i + 1);
  }

  /** Set the room up for the move. Gives back the camera at any point along the path, as a transform for .turn. */
  function crane() {
    const f = fit();
    const c = spots.crane;
    const lens = c.lens * f.k;
    const across = (c.hinge[0] - 320) * f.k;
    const level = (c.hinge[1] - 180) * f.k; // the desk top, below the middle of the picture: the camera starts level with it
    root.style.setProperty("--lens", `${lens.toFixed(1)}px`);
    root.style.setProperty("--level", `${level.toFixed(1)}px`);
    deskBox.style.transform = `translate3d(${across.toFixed(1)}px, ${level.toFixed(1)}px, 0) rotateX(90deg) scale(${c.size}) translateY(${((180 - c.wall) * f.k).toFixed(1)}px)`;
    for (const [el, z] of [[deskFront, c.front], [cutout, c.you]] as const) el.style.transform = `translateZ(${(z * f.k).toFixed(1)}px) scale(${1 - z / c.lens})`;
    // the camera starts in front of the middle of the picture and ends over the desk, as high as makes the view
    // from above life size, over the point of it that sits where the camera first looked
    const from = [0, level, lens];
    const to = [across, level - lens * c.size, (c.hinge[1] - c.wall) * f.k * c.size];
    return (u: number) => {
      const eye = from.map((v, i) => v + (to[i] - v) * along(i + 1, u));
      const tilt = Math.max(0, along(4, u));
      return `translate3d(0, ${level.toFixed(1)}px, ${lens.toFixed(1)}px) rotateX(${(-tilt).toFixed(2)}deg) translate3d(${(-eye[0]).toFixed(1)}px, ${(-eye[1]).toFixed(1)}px, ${(-eye[2]).toFixed(1)}px)`;
    };
  }
  /** Put the room back as flat drawings. */
  function uncrane() {
    for (const el of craneParts) el.getAnimations().forEach((a) => a.cancel());
    deskBox.style.transform = cutout.style.transform = deskFront.style.transform = "";
  }
  /** Play the move: to 1 goes from the room to over the desk, to 0 comes back. */
  function sweep(to: 0 | 1, ms: number, easing = SWEEP) {
    const at = crane();
    const n = 48;
    const us = Array.from({ length: n + 1 }, (_, i) => (to ? i / n : 1 - i / n));
    const how = { duration: ms, easing, fill: "both" as const };
    const fade = (el: Element, shown: (u: number) => number) => el.animate(us.map((u) => ({ opacity: Math.max(0, Math.min(1, shown(u))) })), how);
    for (const el of [cutout, deskFront]) fade(el, (u) => (0.42 - u) / 0.05); // the cutouts go once they have left the bottom of the picture
    fade(planYou, (u) => (u - 0.42) / 0.08); // and you from above come in below the picture, before the tilt brings you up
    return turner.animate(us.map((u) => ({ transform: at(u) })), how);
  }

  async function openQuote() {
    if (state !== "home" || !menuOpen() || swapping) return;
    side = "quote";
    swapping = true;
    step++;
    await closeMenu();
    layQuote();
    poseArm(spots.over.rest);
    const move = sweep(1, 1800);
    root.dataset.qotd = "crane";
    await done(move);
    root.dataset.qotd = "desk";
    uncrane();
    swapping = false;
    writeQuote();
  }

  async function closeQuote() {
    if (side !== "quote" || swapping) return;
    swapping = true;
    step++;
    writing++;
    const move = sweep(0, 1500);
    root.dataset.qotd = "crane";
    await done(move);
    delete root.dataset.qotd;
    uncrane();
    side = "";
    swapping = false;
    openMenu(true);
    const it = itemFor("/qotd");
    if (it) pickItem(it);
  }

  /** For looking at one moment of the move in development. */
  function craneAt(u: number) {
    layQuote(letters);
    poseArm(spots.over.rest);
    delete root.dataset.menu;
    uncrane();
    sweep(1, 1000, "linear");
    root.dataset.qotd = "crane";
    for (const el of craneParts) el.getAnimations().forEach((a) => (a.pause(), (a.currentTime = u * 1000)));
  }

  // --- Links ---

  const cards = [...root.querySelectorAll<SVGGElement>(".l-card")];
  const cardLinks = [...boardBox.querySelectorAll<HTMLAnchorElement>(".pin-card")];
  const ties = [...root.querySelectorAll<SVGGElement>("#l-strings > g")];
  const FLIP = "cubic-bezier(0.6, 0, 0.3, 1)";
  const turned = (deg: number, size = 1) => `scale(${size}) rotateY(${deg}deg)`;
  const layBoard = () => placeBox(boardBox, spots.board.x, spots.board.y, spots.board.w, spots.board.h);

  async function openBoard() {
    if (state !== "home" || !menuOpen() || swapping) return;
    side = "board";
    swapping = true;
    step++;
    closeMenu();
    await wait(170);
    // the cards and string are off the board until the sheet is over
    for (const el of [...cards, ...ties, ...cardLinks]) el.style.opacity = "0";
    root.dataset.links = "flip";
    const flip = turner.animate([{ transform: turned(0) }, { transform: turned(-90, 0.82), offset: 0.5 }, { transform: turned(-180) }], { duration: 950, easing: FLIP, fill: "forwards" });
    await done(flip);
    root.dataset.links = "board";
    flip.cancel();
    layBoard();
    swapping = false;
    // the cards are pinned up one after another, then the string goes round them
    const gap = Math.min(150, 620 / Math.max(1, cards.length));
    cards.forEach((c, i) => {
      const delay = 140 + i * gap;
      c.style.opacity = "";
      c.animate(
        [
          { transform: "scale(1.7) rotate(-9deg)", opacity: 0 },
          { transform: "scale(0.95) rotate(1.5deg)", opacity: 1, offset: 0.7 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 250, delay, easing: OUT, fill: "backwards" },
      );
      const a = cardLinks[i];
      if (!a) return;
      a.style.opacity = "";
      a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: delay + 150, fill: "backwards" });
    });
    const after = 140 + cards.length * gap + 120;
    ties.forEach((t, i) => {
      t.style.opacity = "";
      const line = t.querySelector("line")!;
      const len = Math.hypot(line.x2.baseVal.value - line.x1.baseVal.value, line.y2.baseVal.value - line.y1.baseVal.value);
      line.style.strokeDasharray = `${len}`;
      line.animate([{ strokeDashoffset: len, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 260, delay: after + i * 70, easing: "ease-out", fill: "backwards" });
      t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: after + i * 70, fill: "backwards" });
    });
  }

  async function closeBoard() {
    if (side !== "board" || swapping) return;
    swapping = true;
    step++;
    root.dataset.links = "flip";
    const flip = turner.animate([{ transform: turned(-180) }, { transform: turned(-90, 0.82), offset: 0.5 }, { transform: turned(0) }], { duration: 850, easing: FLIP, fill: "forwards" });
    await done(flip);
    delete root.dataset.links;
    flip.cancel();
    side = "";
    swapping = false;
    openMenu(true);
    const it = itemFor("/links");
    if (it) pickItem(it);
  }

  cardLinks.forEach((a, i) => {
    a.addEventListener("click", (e) => e.stopPropagation()); // a card opens its link; it does not go back
    for (const on of ["pointerenter", "focus"]) a.addEventListener(on, () => cards[i]?.classList.add("on"));
    for (const off of ["pointerleave", "blur"]) a.addEventListener(off, () => cards[i]?.classList.remove("on"));
  });
  root.querySelector(".side-back")!.addEventListener("click", (e) => e.preventDefault());
  window.addEventListener("resize", () => {
    if (side === "quote" && !swapping) layQuote(written ? letters : 0), written && poseArm(spots.over.rest);
    if (side === "board" && !swapping) layBoard();
  });

  for (const [path, open] of [["/qotd", openQuote], ["/links", openBoard]] as const) {
    itemFor(path)?.addEventListener("click", (e) => {
      // a new-tab click or less motion asked for: just follow the link to the page
      if (lessMotion.matches || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open();
    });
  }

  function advance() {
    if (side === "quote") return void (written ? closeQuote() : (hurry = true)); // first click finishes the writing
    if (side === "board") return void closeBoard();
    if (trip) return leave(); // a click during the Adventures scene goes straight to the gallery
    if (state === "bridge") order();
    else if (state === "order") typed ? jump() : (rush = true);
    else if (state === "jump") pull();
  }

  root.addEventListener("click", advance);
  document.addEventListener("keydown", (e) => {
    const at = document.activeElement;
    const free = !at || at === document.body || at === root;
    if (busy()) {
      if (e.key === "Escape") aboutOn ? closeAbout() : side === "quote" ? closeQuote() : closeBoard();
      return;
    }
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
    Object.assign(window, { intro: { bridge, order, jump, pull, skip, crewMode, crews, freeze, adventure, unwind, openMenu, openAbout, closeAbout, openQuote, closeQuote, openBoard, closeBoard, setQuote, craneAt } });
  }

  root.dataset.ready = "";
  // If the page did not wind the intro back to the start (less motion asked for), it stays as a still.
  if (root.dataset.state === "boot") bridge();
}
