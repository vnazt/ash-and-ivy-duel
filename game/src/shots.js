// ASH & IVY — the screenshot scenes behind ?shot=cover|special|block|ko.
// Each one plays the real fight forward from a fresh state for a fixed
// script, steered by simple per-frame input functions, so the frame is what
// a real bout looks like and the same seed always gives the same frame.
// No scene is posed by hand: every fighter on screen got there by walking,
// attacking and blocking through the real rules.
import { Fight, IN } from './combat.js';
import { GROUND_Y } from './config.js';
import { SCREEN_FIGHT } from './render.js';

function toward(me, opp) {
  return opp.x > me.x ? IN.RIGHT : IN.LEFT;
}

/** Step the fight until `done(fight, ev)` is true (or `limit` steps pass). */
function runUntil(fight, script, done, limit = 3000) {
  for (let i = 0; i < limit; i += 1) {
    const ev = fight.step(script(fight, 0), script(fight, 1));
    if (done(fight, ev)) return { fight, ev, steps: i + 1 };
  }
  return { fight, ev: {}, steps: limit };
}

function info(fight, shot) {
  return { shot, ...fight.snapshot() };
}

/** Cover: ASH closes in and lands a heavy on IVY — captured on the hitstop
 *  frame, spark fresh, IVY recoiling, health bars and timer live. */
function stageCover(seed) {
  const fight = new Fight(seed);
  const script = (f, side) => {
    if (side === 1) return 0; // IVY stands her ground.
    const me = f.fighters[0];
    const opp = f.fighters[1];
    const gap = Math.abs(opp.x - me.x);
    if (me.state === 'attack') return 0;
    if (gap <= 150) return IN.HEAVY;
    return toward(me, opp);
  };
  const { steps } = runUntil(fight, script, (f, ev) => !!ev.hit, 900);
  // Step past the hitstop freeze (sparks do not age during hitstop) and two
  // frames further, so the capture shows the follow-through — maul swung
  // forward and clear of ASH's torso, IVY recoiling — with the spark still
  // bright (age 2). One frame (moveFrame 13) leaves the maul head sitting
  // on ASH's chest; at moveFrame 14 it has swept up-left of the torso,
  // against the pale wall.
  while (fight.hitstop > 0) fight.step(0, 0);
  fight.step(0, 0);
  fight.step(0, 0);
  // Cover zoom: the clash is staged far right of centre (midpoint ~792), so
  // the renderer scales 1.6x about the clash midpoint and centres it on
  // screen — the fighters read at a glance at the judge's cover size.
  // 1.6 is the largest scale that keeps both heads clear of the HUD
  // (at 1.7 IVY's head top hits y~37, inside the HP bar, and ASH's head
  // reaches the timer circle).
  const [a, b] = fight.fighters;
  const focusX = (a.x + b.x) / 2;
  const scale = 1.6;
  const spark = fight.sparks[0] || null;
  const screen = {
    ashX: Math.round(640 + (a.x - focusX) * scale),
    ivyX: Math.round(640 + (b.x - focusX) * scale),
    ashH: Math.round(a.def.height * scale),
    ivyH: Math.round(b.def.height * scale),
    ashTop: Math.round(400 - a.def.height * 1.008 * scale),
    ivyTop: Math.round(400 - b.def.height * 1.008 * scale),
    sparkX: spark ? Math.round(640 + (spark.x - focusX) * scale) : null,
    sparkY: spark ? Math.round(400 + (spark.y - GROUND_Y) * scale) : null,
    sparkR: spark ? Math.round(46 * scale) : null,
    sparkAge: spark ? spark.age : null,
  };
  return { fight, screen: SCREEN_FIGHT, announce: null, zoom: { scale, fx: focusX, fy: GROUND_Y }, info: { ...info(fight, 'cover'), steps, zoom: { scale, fx: Math.round(focusX), fy: GROUND_Y }, screen } };
}

/** Special: IVY's vine whip at full extension — the longest range on display. */
function stageSpecial(seed) {
  const fight = new Fight(seed);
  const script = (f, side) => {
    if (side === 0) return 0; // ASH waits.
    const me = f.fighters[1];
    const opp = f.fighters[0];
    const gap = Math.abs(opp.x - me.x);
    if (me.state === 'attack') return 0;
    if (gap <= 195) return IN.SPECIAL;
    return toward(me, opp);
  };
  const whip = fight.fighters[1].def.moves.special;
  const { steps } = runUntil(
    fight, script,
    (f) => f.fighters[1].move === 'special' && f.fighters[1].moveFrame === whip.startup + 2,
    900,
  );
  return { fight, screen: SCREEN_FIGHT, announce: null, info: { ...info(fight, 'special'), steps } };
}

/** Block: IVY holds her guard while ASH's heavy connects — the shield
 *  shimmer and the block spark must read. */
function stageBlock(seed) {
  const fight = new Fight(seed);
  const script = (f, side) => {
    if (side === 1) return IN.BLOCK; // IVY holds her guard.
    const me = f.fighters[0];
    const opp = f.fighters[1];
    const gap = Math.abs(opp.x - me.x);
    if (me.state === 'attack') return 0;
    if (gap <= 150) return IN.HEAVY;
    return toward(me, opp);
  };
  const { steps } = runUntil(fight, script, (f, ev) => !!ev.blocked, 900);
  return { fight, screen: SCREEN_FIGHT, announce: null, info: { ...info(fight, 'block'), steps } };
}

/** KO: a scripted bout — ASH works IVY down with heavies until the KO,
 *  captured a few frames into the KO pause with the banner up, the loser
 *  down and the winner posing. */
function stageKo(seed) {
  const fight = new Fight(seed);
  const script = (f, side) => {
    if (side === 1) return 0; // IVY stands her ground.
    const me = f.fighters[0];
    const opp = f.fighters[1];
    const gap = Math.abs(opp.x - me.x);
    if (me.state === 'attack') return 0;
    if (gap <= 150) return IN.HEAVY;
    if (gap <= 90) return IN.JAB;
    return toward(me, opp);
  };
  const r = runUntil(fight, script, (f, ev) => !!ev.ko, 3000);
  // A few frames into the KO pause so the banner and the poses settle.
  // The tighter knockback decay keeps the loser in frame instead of
  // pinned against the far wall.
  for (let i = 0; i < 4; i += 1) fight.step(0, 0);
  return { fight, screen: SCREEN_FIGHT, announce: null, info: { ...info(fight, 'ko'), steps: r.steps } };
}

/**
 * Set the game to the named scene (cover, special, block, ko; any other name
 * is cover) and return the staged fight, the screen to draw, and the
 * diagnostics the screenshot reports.
 */
export function stageShot(name, seed) {
  if (name === 'special') return stageSpecial(seed);
  if (name === 'block') return stageBlock(seed);
  if (name === 'ko') return stageKo(seed);
  return stageCover(seed);
}
