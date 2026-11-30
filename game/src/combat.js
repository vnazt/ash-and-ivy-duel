// ASH & IVY — the fight itself: two fighters, fixed 1/60 s steps, no DOM, no
// rendering. Hitboxes, hitstop, block, knockback, KO, rounds and the timer
// all live here, so the same code runs the live game and the staged
// screenshots. A hit freezes the whole fight for the move's hitstop frames
// (the frame counter stalls — that is what hitstop means), and a blocked hit
// deals chip damage only. Deterministic: the only randomness is the seeded
// RNG handed in, used by the CPU opponent.
import {
  VIEW_W, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, MAX_HP, GRAVITY, JUMP_VY,
  ARENA_LEFT, ARENA_RIGHT, CHIP_DAMAGE, BLOCK_PUSH, WHIP_PULL,
  DASH_SPEED, DASH_FRAMES, DASH_WINDOW,
} from './config.js';
import { FIGHTERS } from './fighters.js';
import { createRandom } from './random.js';

// Input bits, one mask per player per frame. BLOCK is the dedicated block
// key (S / Down); holding away from the opponent also blocks.
export const IN = { LEFT: 1, RIGHT: 2, JUMP: 4, BLOCK: 8, JAB: 16, HEAVY: 32, SPECIAL: 64 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function makeFighter(def, x, facing) {
  return {
    def, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: MAX_HP, state: 'idle', stateFrame: 0,
    move: null, moveFrame: 0, moveData: null, hitDone: false,
    roundsWon: 0, blocking: false, onGround: true,
    dash: 0, lastDir: 0, lastDirFrame: -999,
    pull: 0, prevInput: 0,
  };
}

export class Fight {
  constructor(seed = 1, mode = '2p') {
    this.rng = createRandom(seed);
    this.mode = mode; // '2p' or 'cpu'
    this.frame = 0;
    this.round = 1;
    this.phase = 'fight'; // fight | ko | roundEnd | matchEnd
    this.phaseFrame = 0;
    this.timer = ROUND_TIME * 60;
    this.hitstop = 0;
    this.slowmo = 0;
    this.sparks = []; // {x, y, kind, age} — render ages them per paint
    this.shockwave = null; // {x, age}
    this.winner = null;
    this.roundWinner = null;
    this.fighters = [
      makeFighter(FIGHTERS.ash, 420, 1),
      makeFighter(FIGHTERS.ivy, 860, -1),
    ];
    this.events = {};
  }

  resetRound() {
    const [a, b] = this.fighters;
    Object.assign(a, makeFighter(FIGHTERS.ash, 420, 1), { roundsWon: a.roundsWon });
    Object.assign(b, makeFighter(FIGHTERS.ivy, 860, -1), { roundsWon: b.roundsWon });
    this.timer = ROUND_TIME * 60;
    this.hitstop = 0;
    this.slowmo = 0;
    this.sparks = [];
    this.shockwave = null;
    this.phase = 'fight';
    this.phaseFrame = 0;
    this.roundWinner = null;
  }

  get ash() { return this.fighters[0]; }
  get ivy() { return this.fighters[1]; }

  /** The KO pause is over: the round winner takes the round, then the
   *  fight pauses before the next round (or the match ends). */
  endRound(ev) {
    if (this.roundWinner) {
      this.roundWinner.roundsWon += 1;
      ev.roundWinner = this.roundWinner.def.id;
    }
    this.phase = 'roundEnd';
    this.phaseFrame = 0;
  }

  /** The frame data of one move, for the how-to screen and the move table. */
  static moveData(defId, moveId) {
    return FIGHTERS[defId].moves[moveId];
  }

  /** One fixed step. `in1`/`in2` are input masks. Returns the events of the frame. */
  step(in1, in2) {
    const ev = {};
    this.events = ev;
    // Hitstop: the whole fight freezes. The frame counter does not advance,
    // and neither do the sparks — the spark hangs in the air, which is the
    // point of hitstop. Sparks age only on frames the sim actually runs.
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return ev;
    }
    for (const s of this.sparks) s.age += 1;
    this.sparks = this.sparks.filter((s) => s.age < 14);
    if (this.shockwave) {
      this.shockwave.age += 1;
      if (this.shockwave.age > 20) this.shockwave = null;
    }
    this.frame += 1;
    this.phaseFrame += 1;
    if (this.slowmo > 0) this.slowmo -= 1;

    if (this.phase === 'ko') {
      this.updateFighterPhysics(this.ash);
      this.updateFighterPhysics(this.ivy);
      if (this.phaseFrame >= 90) this.endRound(ev);
      return ev;
    }
    if (this.phase === 'roundEnd') {
      if (this.phaseFrame >= 120) {
        if (this.roundWinner && this.roundWinner.roundsWon >= ROUNDS_TO_WIN) {
          this.phase = 'matchEnd';
          this.phaseFrame = 0;
          this.winner = this.roundWinner;
          ev.matchWinner = this.winner.def.id;
        } else {
          this.round += 1;
          this.resetRound();
        }
      }
      return ev;
    }
    if (this.phase === 'matchEnd') return ev;

    // Fight phase: the timer runs, then both fighters act.
    if (this.timer > 0) this.timer -= 1;
    const [a, b] = this.fighters;
    this.updateFighter(a, b, in1);
    this.updateFighter(b, a, in2);
    this.resolveHits(a, b, ev);
    this.resolveHits(b, a, ev);
    for (const f of this.fighters) this.updateFighterPhysics(f);

    if (a.hp <= 0 || b.hp <= 0) {
      const loser = a.hp <= 0 ? a : b;
      const winner = loser === a ? b : a;
      loser.hp = 0;
      loser.state = 'ko';
      loser.stateFrame = 0;
      loser.move = null;
      winner.state = 'win';
      winner.stateFrame = 0;
      this.phase = 'ko';
      this.phaseFrame = 0;
      this.slowmo = 40;
      this.roundWinner = winner;
      ev.ko = winner.def.id;
      this.sparks.push({ x: loser.x, y: GROUND_Y - 90, kind: 'ko', age: 0 });
    } else if (this.timer <= 0) {
      const winner = a.hp === b.hp ? null : (a.hp > b.hp ? a : b);
      if (winner) {
        const loser = winner === a ? b : a;
        loser.state = 'ko';
        loser.stateFrame = 0;
        winner.state = 'win';
        winner.stateFrame = 0;
        this.phase = 'ko';
        this.phaseFrame = 0;
        this.roundWinner = winner;
        ev.timeout = winner.def.id;
      } else {
        // Dead heat: replay the round.
        this.resetRound();
        ev.timeoutDraw = true;
      }
    }
    return ev;
  }

  canAct(f) {
    return f.state === 'idle' || f.state === 'walk' || f.state === 'block' || f.state === 'dash';
  }

  updateFighter(f, opp, input) {
    const pressed = input & ~f.prevInput;
    f.prevInput = input;
    // Face the opponent while standing.
    if (f.state !== 'ko' && f.onGround) f.facing = opp.x >= f.x ? 1 : -1;
    const toward = f.facing === 1 ? IN.RIGHT : IN.LEFT;
    const away = f.facing === 1 ? IN.LEFT : IN.RIGHT;

    if (f.state === 'hit') {
      f.stateFrame += 1;
      if (f.stateFrame >= f.hitstun) { f.state = 'idle'; f.stateFrame = 0; }
      return;
    }
    if (f.state === 'ko' || f.state === 'win') { f.stateFrame += 1; return; }
    if (f.state === 'attack') {
      f.moveFrame += 1;
      const d = f.moveData;
      if (f.moveFrame >= d.startup + d.active + d.recovery) {
        f.state = 'idle'; f.stateFrame = 0; f.move = null; f.moveData = null;
      }
      return;
    }
    if (f.state === 'dash') {
      f.stateFrame += 1;
      f.vx = (f.dashDir || 1) * DASH_SPEED;
      if (f.stateFrame >= DASH_FRAMES) { f.state = 'idle'; f.stateFrame = 0; f.vx = 0; }
      return;
    }

    // Blocking: dedicated key, or holding away from the opponent.
    const wantBlock = (input & IN.BLOCK) !== 0 || (input & away) !== 0;
    if (f.onGround && wantBlock && this.canAct(f)) {
      f.state = 'block';
      f.blocking = true;
      f.vx = 0;
      // A blocked fighter may still be hit; attacks are checked in resolveHits.
      if (pressed & (IN.JAB | IN.HEAVY | IN.SPECIAL)) this.startAttack(f, pressed);
      return;
    }
    f.blocking = false;

    // Jump.
    if ((pressed & IN.JUMP) !== 0 && f.onGround && this.canAct(f)) {
      f.vy = JUMP_VY;
      f.onGround = false;
      f.state = 'jump';
      f.stateFrame = 0;
      return;
    }

    // Attacks (ground only, edge-triggered).
    if (f.onGround && (pressed & (IN.JAB | IN.HEAVY | IN.SPECIAL)) !== 0 && this.canAct(f)) {
      this.startAttack(f, pressed);
      return;
    }

    // Walk / dash (double-tap a direction).
    const dir = (input & IN.LEFT) ? -1 : (input & IN.RIGHT) ? 1 : 0;
    if (dir !== 0 && f.onGround && this.canAct(f)) {
      if (pressed & (dir === -1 ? IN.LEFT : IN.RIGHT)) {
        if (f.lastDir === dir && this.frame - f.lastDirFrame <= DASH_WINDOW) {
          f.state = 'dash';
          f.stateFrame = 0;
          f.dashDir = dir;
          f.lastDir = 0;
          return;
        }
        f.lastDir = dir;
        f.lastDirFrame = this.frame;
      }
      f.state = 'walk';
      f.vx = dir * f.def.walkSpeed;
      return;
    }
    f.state = 'idle';
    f.vx = 0;
  }

  startAttack(f, pressed) {
    const moveId = (pressed & IN.SPECIAL) ? 'special' : (pressed & IN.HEAVY) ? 'heavy' : 'jab';
    f.move = moveId;
    f.moveData = f.def.moves[moveId];
    f.moveFrame = 0;
    f.hitDone = false;
    f.state = 'attack';
    f.stateFrame = 0;
    f.vx = 0;
  }

  updateFighterPhysics(f) {
    // Whip pull: the victim is dragged toward the attacker for a short while.
    if (f.pull > 0) {
      f.x += Math.sign(f.pullDir || 0) * 3;
      f.pull -= 3;
    }
    if (!f.onGround) {
      f.vy += GRAVITY;
      f.y += f.vy;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') { f.state = 'idle'; f.stateFrame = 0; }
      }
    }
    f.x += f.vx;
    // Knockback decay.
    if (f.state === 'hit') f.vx *= 0.65;
    f.x = clamp(f.x, ARENA_LEFT, ARENA_RIGHT);
    // Fighters cannot pass through each other.
    const other = this.fighters[0] === f ? this.fighters[1] : this.fighters[0];
    const minGap = (f.def.width + other.def.width) / 2 - 8;
    if (Math.abs(f.x - other.x) < minGap) {
      f.x = other.x + (f.x < other.x ? -minGap : minGap);
      f.x = clamp(f.x, ARENA_LEFT, ARENA_RIGHT);
    }
  }

  resolveHits(att, def, ev) {
    if (att.state !== 'attack' || att.hitDone) return;
    const d = att.moveData;
    if (att.moveFrame < d.startup || att.moveFrame >= d.startup + d.active) return;
    // Attack hitbox: in front of the attacker, upper body height.
    const front = att.facing === 1 ? att.x + att.def.width / 2 - 6 : att.x - att.def.width / 2 + 6;
    const hx0 = att.facing === 1 ? front : att.x - d.reach;
    const hx1 = att.facing === 1 ? att.x + d.reach : front;
    const hy0 = GROUND_Y - 170;
    const hy1 = GROUND_Y - 8;
    const dx0 = def.x - def.def.width / 2;
    const dx1 = def.x + def.def.width / 2;
    const dy0 = GROUND_Y - def.def.height;
    const dy1 = GROUND_Y;
    const overlap = hx0 < dx1 && hx1 > dx0 && hy0 < dy1 && hy1 > dy0;
    if (!overlap) return;
    att.hitDone = true;
    const midX = clamp((Math.max(hx0, dx0) + Math.min(hx1, dx1)) / 2, 0, VIEW_W);
    const midY = GROUND_Y - 85;
    const blocking = def.blocking && def.onGround && def.facing === -att.facing;
    if (blocking) {
      def.hp = Math.max(0, def.hp - CHIP_DAMAGE);
      def.x += att.facing * BLOCK_PUSH;
      this.sparks.push({ x: midX, y: midY, kind: 'block', age: 0 });
      this.hitstop = Math.max(this.hitstop, 2);
      ev.blocked = def.def.id;
      return;
    }
    def.hp = Math.max(0, def.hp - d.damage);
    def.state = 'hit';
    def.stateFrame = 0;
    def.hitstun = d.hitstun;
    def.vx = att.facing * d.knock;
    def.move = null;
    def.moveData = null;
    this.sparks.push({ x: midX, y: midY, kind: 'hit', age: 0 });
    this.hitstop = Math.max(this.hitstop, d.hitstop);
    ev.hit = { by: att.def.id, move: att.move, damage: d.damage, hpLeft: def.hp };
    if (d.shockwave) this.shockwave = { x: att.x + att.facing * 60, age: 0 };
    if (d.pull) {
      def.pull = WHIP_PULL;
      def.pullDir = att.facing;
    }
  }

  /** Small snapshot for diagnostics, screenshots and probes. */
  snapshot() {
    const [a, b] = this.fighters;
    return {
      frame: this.frame, round: this.round, phase: this.phase,
      timer: Math.ceil(this.timer / 60), hitstop: this.hitstop,
      ash: { x: Math.round(a.x), y: Math.round(a.y), hp: a.hp, state: a.state, move: a.move, roundsWon: a.roundsWon },
      ivy: { x: Math.round(b.x), y: Math.round(b.y), hp: b.hp, state: b.state, move: b.move, roundsWon: b.roundsWon },
      winner: this.winner ? this.winner.def.id : null,
    };
  }
}
