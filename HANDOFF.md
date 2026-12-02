# Handoff: animated intro, branch `3d-start-menu`

Written 2026-12-01 at the end of a long desktop session, so the work can continue from another device.
Read this first. It replaces the session's memory, which does not travel with the repo.

## Where things stand

- Branch `3d-start-menu`, pushed. Not merged. `master` is the live site and is untouched.
- The home page is a full-window ink-drawn intro and menu. It works end to end.
- **Waiting on one decision:** build the redrawn figure into the site, or change the sheet first.
  The sheet is `storyboard/figure.html` (open it in a browser). Nothing from it is in the site yet.

## What the intro is

Starship bridge, a dialogue line ("Initiate jump to hyperspace!"), hyperspace, pull back out of a monitor
into a desk room, then a slanted black menu on the left: Adventures, QOTD, Links, About.
Also a 404 page on the bridge, and an unlinked phone prototype at `/mobile`.

| Menu item | What happens |
| --- | --- |
| Adventures | A backpack flies through the window, knocks you off the chair, you fall and land on a trail, then the gallery. |
| QOTD | The camera cranes up over your head and down onto the desk. The quote is written in a notebook. |
| Links | The picture flips like a sheet. The back is the room from the other side, with a corkboard of links. |
| About | The camera turns to another wall. A projector shows the About text as a perspective crawl. |

## Done this session

1. **QOTD is now a camera move, not a cut**
  The ink-blot cut was rejected. It is a continuous crane move (CSS 3D, 49 sampled keyframes) on desktop and on `/mobile`.
2. **Hyperspace is separate from the dialogue**
  The ship jumps on a timer behind the dialogue box and keeps going. The line stays up until a click. The click goes to the full bridge view, then the pull back.
3. **Bridge hold before the dialogue is 1.2s.**
4. **A full review of every scene**
  About 50 drawing errors. The list is below.
5. **A redrawn figure, on a sheet only**
  `src/intro/body.mjs` (the figure) and `src/intro/figure-sheet.mjs` (writes `storyboard/figure.html`).

## The figure sheet

What it has:

- **Head**: one haircut from the front, behind and above. Tufts, jagged fringe, white dashes for shine, ears showing.
- **Hands**: relaxed, flat, spread, fist, pointing. Black gloves on the bridge.
- **Body**: seven heads tall. Limb lengths are fixed in `PROP`, so a pose only picks angles. Neck shows, arms start at shoulders, legs at hips.
- **Poses**: giving the order, at the desk, hit by the backpack, falling, landed, facing us (Links).
- **In scenes, with "before" under each**: bridge, desk, QOTD from above.
- **Crew**: still scribbles (a style choice), now with a seated person's proportions and a low chair back.

Known weak spots:

- Seated head at home size still reads fairly round.
- Falling pose is readable but stiff.
- Crew arms and legs are thin scribble ovals. Fine small, rough close up.
- The desk top sits at the seated figure's shoulders. That is the room drawing, not the figure.
- The bridge suit from the front is not drawn in `body.mjs` (only the back).

It had one outside check (Opus), one round, and those fixes are in. Do not send it for another round.

## If the answer is "build it"

Swap the old figure code for `body.mjs` in each scene. The old code is `skinVolumes` and `headArt` in
`src/intro/figures.mjs`, and the hand-drawn bits in `src/intro/storyboard.mjs`.

1. **Bridge and 404** (`bridgeParts` in `storyboard.mjs`)
  Commander: `figure(COMMAND, { fit: "suit" })`. The pose is in `figure-sheet.mjs`; move it into `body.mjs` or `storyboard.mjs`.
  Crew: replace `seatedParts` drawing with `crewSeated`. The site animates crew pieces (`frames`, `seat`, `back`, `pivot`, `headAt`), so keep that shape of return value. `crewSeated` returns one string today.
2. **Home** (`seatedBackParts`)
  Use `figure(SIT)` plus the new chair (`chairUnder`, `chairSeat`, `chairBack` in `figure-sheet.mjs`). Order: chair base, legs, seat, body, chair back.
3. **Adventures** (`SIT_HIT`, `FALL`, `LAND`, hikers)
  New poses `HIT`, `FALL`, `LAND`. Hikers still use the old figure.
4. **QOTD** (`overheadParts`, `penHand`, `writingArm`)
  New `fromAbove`, `headTop`, `penHand`. The writing arm is animated in `src/scripts/intro.ts` (`poseArm`, a stroked path from shoulder to elbow to wrist). The new sleeve is a tapered shape, so that code needs to redraw a shape, not a stroke.
5. **Links** (`reverseParts`): `figure(FACING)` behind the monitor.
6. **Phone** (`src/pages/mobile.astro`): it uses the same functions, plus its own overhead figure.
7. Then delete what is no longer used in `figures.mjs`.

## Review list (what is still wrong in the site)

Most glaring items are the figure, which the sheet addresses. Still open after the figure goes in:

- **Opening**: crew heads merge into black console screens (the new crew head has a paper rim for this). Crew barely change between idle and hyperspace.
- **Adventures**: outfit swaps mid-fall (black jacket, then white trail shell). Backpack as big as the torso. Landed figure's hand and foot cut off by the bottom edge. Hikers are mirror copies; the pole reads as a third leg. Stray ">" mark on the wall below the lamp. Dust puffs are grey.
- **QOTD**: lamp, mug and monitor show twice mid-move. Short desk lines that end in nothing (in `overheadParts`, the `"thin"` path after the desk rect). Phone version has a hard seam mid-move and the cup overlaps the notepad.
- **Links**: backpack floats about 25px below its hook. Mug bigger than the head, with nothing under it. Lamp and book stack missing from the reverse view. Monitor corner touches the corkboard.
- **About**: projector cable ends in mid-air. Beam starts at the box corners, not the lens. Stars show through the crawl text.
- **404**: the window post splits "404" into "40 | 4". "click anywhere to jump home" touches the dialogue box.
- **Phone**: head touches the corkboard frame on Links. Portrait torso ends in a hard diagonal cut.

Flagged but deliberate, leave alone: the menu panel over the window, the trail outfit itself, the half-second hold on the backpack hit, Links cards landing after the flip.

## Standing direction (from the owner)

- **Style**: black ink on paper, spot black, screentone, no colour. Sharp shapes. Original designs, no copied game art.
- **Character**: it is the owner. Short dark hair, wellington glasses. Never hoodies. Keep the top of the head modest (the forehead was called "a bit massive" once).
- **Outfits**: bridge = white armour plates over a grey undersuit. Home = black wool shirt-jacket worn open, white tee, baggy jeans. Trail = quarter-zip fleece under a rain shell, ultralight pack.
- **Staging**: the character stays back to us at the desk. No chair swivel.
- **Perspective**: scenes in real perspective. Flat fakes annoy.
- **Scene changes are camera moves.** Never cuts, never blackouts.
- **No Skip button. No pill around "click anywhere".**
- **Crew are scribbles on purpose.** Keep the scribble, keep the proportions right.
- **Only build what was asked.** Do not invent requirements, especially in a reviewer's brief.
- **Process**: storyboard or sheet first, self-review, show it, then build. One outside perspective check per loop, one round. No repeated reviewer cycles.
- **Testing**: click with real pointer events. A hidden layer once sat over the menu and scripted clicks missed it.
- **Writing to the owner**: plain, short, no jargon. Brutally direct when critiquing. Commit and push only when asked.

## How the code is laid out

- `src/components/Intro.astro`: markup and CSS for the home intro. Picture is a 640 by 360 drawing fitted in a full-window box.
- `src/scripts/intro.ts`: the play logic. States on `#intro`: `data-state` (boot, bridge, order, jump, pull, home), plus `data-warp`, `data-menu`, `data-adv`, `data-about`, `data-qotd` (crane, desk), `data-links` (flip, board), `data-hint`.
- `src/intro/storyboard.mjs`: every scene's drawing code. The site imports from it. Run it to rewrite `storyboard/index.html`.
- `src/intro/figures.mjs`, `portrait.mjs`: the old figure and the dialogue portrait.
- `src/intro/body.mjs`, `figure-sheet.mjs`: the new figure and its sheet.
- `src/pages/mobile.astro`: phone prototype. `src/pages/404.astro`: 404 on the bridge.

Dev hooks in the browser console:

```js
window.intro  // bridge, order, jump, pull, skip, openMenu, openAbout, openQuote, closeQuote, openBoard, craneAt(u), ...
```

```js
window.mob    // craneAt, openQuote, closeQuote   (on /mobile)
```

Commands:

```bash
npm run dev
```

```bash
npx astro build
```

```bash
node src/intro/figure-sheet.mjs
```

```bash
node src/intro/storyboard.mjs
```

`npx astro check` hung last time (it waits on an install prompt). Use the build.

The screenshot scripts used this session lived in a temp folder on the desktop and are not in the repo.
They drove headless Chrome over its debugging port. Any browser automation will do.

## Open questions

1. Build the new figure into the site, or change the sheet first?
2. Should the home room be redrawn in real perspective? It is a flat front view today, and the desk is too tall for the chair.
3. How should the outfit change between the fall and the landing?
4. Still not built: the trip back from the trail, dark mode, a Bookshelf scene.
