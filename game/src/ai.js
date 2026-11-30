// ASH & IVY — the CPU opponent: a simple, readable fighter. It walks toward
// its rival, jabs in range, blocks sometimes when the rival winds up, and
// throws its special from long range. It reads the fight, it does not cheat:
// every decision comes from the same state the human sees, and its dice come
// from the fight's seeded RNG, so a staged bout is deterministic.
import { IN } from './combat.js';

export class CPU {
  constructor(fight, side) {
    this.fight = fight;
    this.side = side; // 0 = ash, 1 = ivy
    this.cooldown = 0;
  }

  /** The input mask for this frame. */
  input() {
    const me = this.fight.fighters[this.side];
    const opp = this.fight.fighters[1 - this.side];
    const rng = this.fight.rng;
    let mask = 0;
    if (this.cooldown > 0) this.cooldown -= 1;
    if (me.state === 'hit' || me.state === 'ko' || me.state === 'attack') return mask;
    const dist = Math.abs(opp.x - me.x);
    const toward = opp.x > me.x ? IN.RIGHT : IN.LEFT;
    const away = opp.x > me.x ? IN.LEFT : IN.RIGHT;
    const myReach = me.def.moves.heavy.reach;

    // Block sometimes when the rival is winding up an attack.
    if (opp.state === 'attack' && opp.moveFrame < opp.moveData.startup && rng() < 0.35) {
      return IN.BLOCK;
    }
    // Special from long range, on a cooldown so it does not spam.
    if (dist > myReach + 40 && dist < 240 && this.cooldown === 0 && rng() < 0.06) {
      this.cooldown = 90;
      return IN.SPECIAL;
    }
    // In range: jab often, heavy sometimes.
    if (dist <= myReach) {
      if (rng() < 0.10) return IN.HEAVY;
      if (rng() < 0.45) return IN.JAB;
      // Otherwise step back and reset.
      if (rng() < 0.3) return away;
      return 0;
    }
    // Out of range: close the distance, sometimes with a hop.
    mask = toward;
    if (rng() < 0.02) mask |= IN.JUMP;
    return mask;
  }
}
