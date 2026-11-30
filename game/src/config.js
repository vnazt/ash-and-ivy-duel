// ASH & IVY — shared constants: view, physics, and the per-move frame data.
// Every other module reads its numbers from here, so tuning the game means
// editing this one file and nothing else. All frame counts are at 60 fps.
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const GROUND_Y = 400;
export const STEP = 1 / 60;
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3
export const MAX_HP = 100;
export const GRAVITY = 0.6;
export const JUMP_VY = -11;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = VIEW_W - 70;

// Move frame data: startup (frames before the hitbox goes live), active
// (frames the hitbox stays live), recovery (frames after it before the
// fighter can act again), reach (px from the fighter's centre to the far
// edge of the hitbox), damage, hitstop (frames the whole fight freezes on
// a clean hit), hitstun (frames the victim cannot act), knock (px of
// knockback on a clean hit). Distinct reach + recovery per move is the
// core of the match-up: jab is safe but short, heavy is long but slow.
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 7, reach: 78, damage: 6, hitstop: 3, hitstun: 9, knock: 2 },
  heavy: { startup: 12, active: 4, recovery: 18, reach: 118, damage: 14, hitstop: 6, hitstun: 15, knock: 7 },
  special: { startup: 10, active: 8, recovery: 20, reach: 205, damage: 12, hitstop: 5, hitstun: 16, knock: 3 },
};
// ASH's slam is a different special: slower, shorter, much heavier.
export const ASH_SPECIAL = { startup: 18, active: 6, recovery: 24, reach: 135, damage: 20, hitstop: 6, hitstun: 20, knock: 10 };
export const CHIP_DAMAGE = 1; // damage a blocked hit still deals
export const BLOCK_PUSH = 3; // px of pushback on a blocked hit
export const WHIP_PULL = 60; // px IVY's whip drags the victim closer
export const DASH_SPEED = 10; // px/frame during a dash
export const DASH_FRAMES = 10;
export const DASH_WINDOW = 12; // frames between two taps to count as a dash
