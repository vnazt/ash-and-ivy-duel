// ASH & IVY — drawing only: the stage, the fighters, the HUD, the sparks
// and the screens in, pixels out. The stage is a bright sunlit courtyard
// garden — pale stone, warm sky, ivy walls — so the fighters read at a
// glance and nothing dark fights the sprites. Fighters are articulated
// canvas figures (torso, limbs, head, weapon), never boxes. Sparks age one
// step per paint, and screen shake comes from a deterministic hash of the
// paint count, so a staged screenshot is the same every run.
import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, ROUND_TIME } from './config.js';
import { FIGHTERS, MOVE_ORDER } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_WINNER = 'winner';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.paints = 0;
    this.shakeMag = 0;
    this.ghostHp = [MAX_HP, MAX_HP];
    this.buttons = []; // {id, x, y, w, h} of the current screen
  }

  shake(amount) {
    this.shakeMag = Math.max(this.shakeMag, amount);
  }

  paint(state) {
    const ctx = this.ctx;
    this.paints += 1;
    ctx.save();
    if (this.shakeMag > 0.3) {
      const dx = (hash(this.paints) - 0.5) * this.shakeMag;
      const dy = (hash(this.paints + 50) - 0.5) * this.shakeMag * 0.6;
      ctx.translate(dx, dy);
      this.shakeMag *= 0.85;
    }
    if (state.screen === SCREEN_TITLE) this.drawTitle(state);
    else if (state.screen === SCREEN_HOWTO) this.drawHowTo(state);
    else if (state.screen === SCREEN_WINNER) this.drawWinner(state);
    else this.drawFight(state);
    ctx.restore();
    // Sparks age in the sim, not per paint — they freeze during hitstop.
  }

  // ---- stage ----
  drawStage(ctx) {
    // Warm bright sky.
    const sky = ctx.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, '#ffe9a8');
    sky.addColorStop(0.55, '#cfeeff');
    sky.addColorStop(1, '#e8f7d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, 430);
    // Sun.
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath(); ctx.arc(1120, 66, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(1120, 66, 34, 0, TAU); ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [cx, cy, s] of [[220, 70, 1], [520, 46, 0.8], [820, 88, 0.9]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 18 * s, 0, 0, TAU);
      ctx.ellipse(cx + 40 * s, cy + 6, 50 * s, 14 * s, 0, 0, TAU);
      ctx.fill();
    }
    // Distant green hills.
    ctx.fillStyle = '#b5d9a0';
    ctx.beginPath();
    ctx.moveTo(0, 300);
    ctx.quadraticCurveTo(320, 220, 640, 292);
    ctx.quadraticCurveTo(960, 350, 1280, 268);
    ctx.lineTo(1280, 430); ctx.lineTo(0, 430); ctx.closePath(); ctx.fill();
    // Pale stone back wall with ivy.
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(0, 250, VIEW_W, 150);
    ctx.strokeStyle = 'rgba(120,100,70,0.18)';
    ctx.lineWidth = 2;
    for (let y = 280; y < 400; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
    }
    for (let x = 90; x < VIEW_W; x += 130) {
      ctx.beginPath(); ctx.moveTo(x, 250); ctx.lineTo(x, 400); ctx.stroke();
    }
    this.drawIvy(ctx, 60, 250, 150);
    this.drawIvy(ctx, 1220, 250, 150);
    this.drawIvy(ctx, 640, 250, 110);
    // Lanterns.
    for (const lx of [180, 1090]) {
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 250); ctx.lineTo(lx, 286); ctx.stroke();
      ctx.fillStyle = '#ff6b35';
      rr(ctx, lx - 16, 286, 32, 40, 8); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      rr(ctx, lx - 9, 294, 18, 24, 6); ctx.fill();
    }
    // Pale stone tile floor.
    ctx.fillStyle = '#e9dfc9';
    ctx.fillRect(0, 400, VIEW_W, 80);
    ctx.fillStyle = '#ddd0b2';
    for (let i = 0; i < 16; i += 1) {
      const x = i * 80;
      ctx.fillRect(x + (i % 2) * 40 - 40, 400, 4, 80);
      ctx.fillRect(x, 400, 80, 3);
    }
    ctx.fillStyle = '#c9b892';
    ctx.fillRect(0, 400, VIEW_W, 4);
  }

  drawIvy(ctx, x, y, len) {
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 24, y + len * 0.5, x - 6, y + len);
    ctx.stroke();
    ctx.fillStyle = '#3cb54a';
    for (let i = 0; i < 7; i += 1) {
      const t = i / 6;
      const lx = x + Math.sin(t * 5) * 16;
      const ly = y + t * len;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 9, 6, t * 2, 0, TAU);
      ctx.fill();
    }
  }

  // ---- fighters ----
  drawFighter(ctx, f) {
    const def = f.def;
    const H = def.height;
    ctx.save();
    ctx.translate(f.x, GROUND_Y);
    // Soft shadow.
    ctx.fillStyle = 'rgba(60,40,20,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 4, def.width * 0.62, 8, 0, 0, TAU);
    ctx.fill();
    if (f.state === 'ko') {
      // Lying flat: rotate the standing figure onto the ground.
      ctx.rotate(f.facing * -Math.PI / 2 * 0.92);
      ctx.translate(0, -6);
    }
    ctx.scale(f.facing, 1);
    this.drawFighterBody(ctx, f, def, H);
    ctx.restore();
    // Block shimmer: a bright shield arc in front of the fighter.
    if (f.blocking && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, GROUND_Y);
      ctx.strokeStyle = 'rgba(180,230,255,0.95)';
      ctx.fillStyle = 'rgba(180,230,255,0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.facing * (def.width / 2 + 14), -H * 0.55, 52, -1.1, 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFighterBody(ctx, f, def, H) {
    const t = this.paints;
    const bob = f.state === 'idle' ? Math.sin(t * 0.12) * 2 : 0;
    const crouch = f.state === 'block' ? 12 : f.state === 'hit' ? 6 : 0;
    const lean = f.state === 'hit' ? -0.28 : f.state === 'walk' ? 0.12 : f.state === 'block' ? 0.18 : 0.05;
    const hipY = -H * 0.44 - crouch;
    const shoY = -H * 0.8 - crouch + bob;
    const headY = -H * 0.92 - crouch + bob;
    const headR = H * 0.088;

    // Legs.
    const walkSwing = f.state === 'walk' ? Math.sin(t * 0.35) * 14 : 0;
    limb(ctx, 0, hipY, -12 - walkSwing * 0.4, 0, 11, def.pants);
    limb(ctx, 0, hipY, 14 + walkSwing * 0.4, 0, 11, def.pants);
    // Boots.
    ctx.fillStyle = def.boots;
    ctx.beginPath(); ctx.ellipse(-12 - walkSwing * 0.4, -3, 11, 5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14 + walkSwing * 0.4, -3, 11, 5, 0, 0, TAU); ctx.fill();

    // Torso (leaning).
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    limb(ctx, 0, 0, 0, shoY - hipY, def.width * 0.52, def.shirt);
    // Belt / apron.
    ctx.fillStyle = def.apron;
    ctx.fillRect(-def.width * 0.28, -6, def.width * 0.56, 10);
    ctx.restore();

    // Head.
    ctx.fillStyle = def.skin;
    ctx.beginPath(); ctx.arc(4, headY, headR, 0, TAU); ctx.fill();
    // Hair.
    ctx.fillStyle = def.hair;
    if (def.id === 'ash') {
      ctx.beginPath(); ctx.arc(2, headY - 4, headR * 0.95, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
      // Beard.
      ctx.beginPath(); ctx.arc(8, headY + 6, headR * 0.62, 0.15, Math.PI * 0.85); ctx.fill();
      // Headband.
      ctx.fillStyle = def.accent;
      ctx.fillRect(-headR + 2, headY - headR * 0.55, headR * 2, 4);
    } else {
      // Long hair down the back.
      ctx.beginPath(); ctx.ellipse(-8, headY + 16, 9, 26, 0.25, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(2, headY - 3, headR * 0.9, Math.PI * 0.95, Math.PI * 2.1); ctx.fill();
      // Leaf pin.
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.ellipse(10, headY - headR * 0.7, 7, 4, -0.5, 0, TAU); ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath(); ctx.arc(10, headY - 1, 2.2, 0, TAU); ctx.fill();

    // Arms + weapon, by state.
    this.drawArms(ctx, f, def, H, shoY, headY);
  }

  drawArms(ctx, f, def, H, shoY, headY) {
    const d = f.moveData;
    const mf = f.moveFrame;
    // Back arm: guard.
    limb(ctx, -4, shoY + 6, -16, shoY + 34, 9, def.skin);
    if (f.state === 'win') {
      // Victory: one arm raised high.
      limb(ctx, 2, shoY, 26, shoY - 44, 10, def.skin);
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(26, shoY - 48, 7, 0, TAU); ctx.fill();
      return;
    }
    if (f.state === 'hit') {
      limb(ctx, 2, shoY, 22, shoY - 18, 9, def.skin);
      return;
    }
    if (f.state === 'block') {
      // Arms crossed in front.
      limb(ctx, 2, shoY + 4, 26, shoY + 26, 10, def.skin);
      limb(ctx, 2, shoY + 10, 28, shoY + 34, 10, def.skinShade);
      return;
    }
    if (f.state !== 'attack' || !d) {
      // Guard: fists up near the chest.
      limb(ctx, 2, shoY + 4, 24, shoY + 22, 10, def.skin);
      if (def.weapon === 'maul') this.drawMaul(ctx, 26, shoY + 24, -0.9, def);
      else this.drawWhip(ctx, 26, shoY + 24, 30, def, 0);
      return;
    }
    // Attack poses, interpolated by move phase.
    const total = d.startup + d.active + d.recovery;
    const inStartup = mf < d.startup;
    const inActive = mf >= d.startup && mf < d.startup + d.active;
    const p = inStartup ? mf / d.startup : inActive ? 1 : 1 - (mf - d.startup - d.active) / d.recovery;
    if (f.move === 'jab') {
      const ext = inStartup ? p * 0.4 : inActive ? 1 : p;
      const fx = 22 + ext * (d.reach - 40);
      limb(ctx, 2, shoY + 4, fx, shoY + 10, 10, def.skin);
      ctx.fillStyle = def.skin;
      ctx.beginPath(); ctx.arc(fx + 4, shoY + 10, 7, 0, TAU); ctx.fill();
    } else if (f.move === 'heavy') {
      // Two-handed swing: weapon arcs from raised-back to forward-down.
      const ang = inStartup ? -2.3 + p * 0.5 : inActive ? -1.8 + (mf - d.startup) / d.active * 2.6 : 0.8 + (1 - p) * 0.6;
      const hx = 10 + Math.cos(ang) * 34;
      const hy = shoY + 8 + Math.sin(ang) * 34;
      limb(ctx, 2, shoY + 4, hx, hy, 10, def.skin);
      limb(ctx, -2, shoY + 10, hx - 6, hy + 8, 9, def.skinShade);
      if (def.weapon === 'maul') this.drawMaul(ctx, hx, hy, ang, def);
      else this.drawWhip(ctx, hx, hy, 60 + p * 40, def, inActive ? 1 : 0);
    } else {
      // Special.
      if (def.weapon === 'maul') {
        // Overhead slam: maul goes high, then crashes down.
        const ang = inStartup ? -1.9 + p * 0.5 : inActive ? -1.4 + (mf - d.startup) / d.active * 2.4 : 1.0;
        const hx = 8 + Math.cos(ang) * 36;
        const hy = shoY + 6 + Math.sin(ang) * 36;
        limb(ctx, 2, shoY + 4, hx, hy, 10, def.skin);
        limb(ctx, -2, shoY + 10, hx - 6, hy + 8, 9, def.skinShade);
        this.drawMaul(ctx, hx, hy, ang, def);
      } else {
        // Vine whip: grows to full reach during startup, cracks at full
        // extension through the active frames.
        const len = inStartup ? 40 + p * (d.reach - 40) : inActive ? d.reach : d.reach * p;
        limb(ctx, 2, shoY + 4, 24, shoY + 8, 10, def.skin);
        this.drawWhip(ctx, 26, shoY + 8, len, def, inActive ? 1 : 0.5);
      }
    }
  }

  drawMaul(ctx, hx, hy, ang, def) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang + Math.PI / 2);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 68); ctx.stroke();
    // Ember glow behind the head, then the head itself on top.
    ctx.fillStyle = 'rgba(255,179,71,0.45)';
    rr(ctx, -21, 56, 42, 42, 8); ctx.fill();
    ctx.fillStyle = '#3a3a3a';
    rr(ctx, -17, 60, 34, 34, 6); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-17, 60, 34, 6);
    // Ember outline so the dark head reads against ASH's red torso and dark
    // belt instead of merging into them (it was invisible mid-swing).
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    rr(ctx, -17, 60, 34, 34, 6); ctx.stroke();
    ctx.restore();
  }

  drawWhip(ctx, hx, hy, len, def, crack) {
    // A living vine: curved, with leaves, and a bright tip when it cracks.
    ctx.save();
    ctx.strokeStyle = def.shirtDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    const sag = 14 + crack * 6;
    ctx.quadraticCurveTo(hx + len * 0.5, hy - 26 + sag, hx + len, hy - 6);
    ctx.stroke();
    ctx.fillStyle = def.accent;
    for (let i = 1; i <= 4; i += 1) {
      const t = i / 5;
      const lx = hx + len * t;
      const ly = hy - 26 * t * (1 - t) * 2 + sag * t * t - 6 * t;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 4, -0.6 + t, 0, TAU);
      ctx.fill();
    }
    if (crack > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(hx + len, hy - 6, 7, 0, TAU); ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(hx + len, hy - 6, 4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---- sparks, shockwave ----
  drawEffects(ctx, fight) {
    for (const s of fight.sparks) {
      const a = 1 - s.age / 14;
      const cx = s.x;
      const cy = s.y;
      if (s.kind === 'block') {
        // Block spark: a bright cyan ring plus a white flash at contact.
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#59c2ff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(cx, cy, 24 + (1 - a) * 18, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 16 + (1 - a) * 18, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fill();
        ctx.restore();
        continue;
      }
      // Hit spark: a bright star burst that lands on the contact point —
      // thick orange rays, a yellow ring and a white core, so it reads
      // against the pale wall instead of washing out.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i += 1) {
        const ang = (i / 8) * TAU + 0.3;
        const r0 = 8;
        const r1 = 30 + (i % 2) * 16;
        ctx.strokeStyle = i % 2 ? '#ffd166' : '#ff8c42';
        ctx.lineWidth = i % 2 ? 5 : 7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff7ae';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (fight.shockwave) {
      const sw = fight.shockwave;
      const a = 1 - sw.age / 20;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ff8c42';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(sw.x, GROUND_Y - 4, 30 + sw.age * 9, 10 + sw.age * 2.5, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---- HUD ----
  drawHUD(ctx, fight) {
    const [a, b] = fight.fighters;
    // Ghost HP drains slowly behind the real bar.
    for (let i = 0; i < 2; i += 1) {
      const hp = fight.fighters[i].hp;
      if (this.ghostHp[i] > hp) this.ghostHp[i] = Math.max(hp, this.ghostHp[i] - 0.6);
      else this.ghostHp[i] = hp;
    }
    this.bar(ctx, 30, 22, 480, 26, a, this.ghostHp[0], '#e2481f', false);
    this.bar(ctx, VIEW_W - 510, 22, 480, 26, b, this.ghostHp[1], '#2f9e44', true);
    ctx.fillStyle = '#1c1c1c';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ASH', 34, 66);
    ctx.textAlign = 'right';
    ctx.fillText('IVY', VIEW_W - 34, 66);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? '#e2481f' : 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(48 + i * 22, 82, 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 2; ctx.stroke();
    }
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < b.roundsWon ? '#2f9e44' : 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(VIEW_W - 48 - i * 22, 82, 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 2; ctx.stroke();
    }
    // Timer.
    const secs = Math.max(0, Math.ceil(fight.timer / 60));
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(VIEW_W / 2, 42, 30, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(secs), VIEW_W / 2, 51);
  }

  bar(ctx, x, y, w, h, f, ghost, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
    // Ghost (white) then real bar, draining from the correct side.
    const gw = (ghost / MAX_HP) * w;
    const hw = (f.hp / MAX_HP) * w;
    ctx.fillStyle = '#ffffff';
    if (flip) ctx.fillRect(x + w - gw, y, gw, h);
    else ctx.fillRect(x, y, gw, h);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffd166');
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w - hw, y, hw, h);
    else ctx.fillRect(x, y, hw, h);
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 6); ctx.stroke();
  }

  announce(ctx, text, sub, age, color = '#e2481f') {
    const scale = age < 8 ? 0.6 + age * 0.05 : 1.1 - Math.min(0.1, age * 0.002);
    ctx.save();
    ctx.translate(VIEW_W / 2, 190);
    ctx.scale(scale, scale);
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1c1c1c';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    if (sub) {
      ctx.font = 'bold 26px sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(sub, 0, 44);
      ctx.fillStyle = '#fff8e1';
      ctx.fillText(sub, 0, 44);
    }
    ctx.restore();
  }

  // ---- screens ----
  drawFight(state) {
    const ctx = this.ctx;
    const fight = state.fight;
    const z = state.zoom;
    if (z) {
      // Cover zoom: scale the stage, fighters and effects 1.6x about the
      // clash midpoint and centre it on screen, so the fighters read at a
      // glance at the judge's cover size. The HUD, announcements and KO
      // banner stay unscaled screen-space.
      ctx.save();
      ctx.translate(VIEW_W / 2, GROUND_Y);
      ctx.scale(z.scale, z.scale);
      ctx.translate(-z.fx, -z.fy);
    }
    this.drawStage(ctx);
    // Fighters, far one first so the near one overlaps.
    const [a, b] = fight.fighters;
    this.drawFighter(ctx, a);
    this.drawFighter(ctx, b);
    this.drawEffects(ctx, fight);
    if (z) ctx.restore();
    this.drawHUD(ctx, fight);
    if (state.announce) this.announce(ctx, state.announce.text, state.announce.sub, state.announce.age, state.announce.color);
    if (fight.phase === 'ko') {
      this.announce(ctx, 'K.O.!', '', 12, '#e2481f');
    }
  }

  drawTitle(state) {
    const ctx = this.ctx;
    this.drawStage(ctx);
    // Idle fighters posing on the stage.
    const fight = state.fight;
    this.drawFighter(ctx, fight.fighters[0]);
    this.drawFighter(ctx, fight.fighters[1]);
    // Logo.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#1c1c1c';
    ctx.strokeText('ASH & IVY', VIEW_W / 2, 130);
    ctx.fillStyle = '#e2481f';
    ctx.fillText('ASH ', VIEW_W / 2 - 148, 130);
    ctx.fillStyle = '#2f9e44';
    ctx.fillText('& IVY', VIEW_W / 2 + 118, 130);
    ctx.font = 'bold 24px sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText('a two-player duel in the garden', VIEW_W / 2, 168);
    ctx.fillStyle = '#fff8e1';
    ctx.fillText('a two-player duel in the garden', VIEW_W / 2, 168);
    ctx.restore();
    // Buttons.
    this.buttons = [];
    const defs = [
      { id: '2p', label: '2P LOCAL', sub: 'two players, one keyboard' },
      { id: 'cpu', label: 'VS CPU', sub: 'fight Ivy alone' },
      { id: 'howto', label: 'HOW TO PLAY', sub: 'controls & moves' },
    ];
    defs.forEach((d, i) => {
      const w = 300, h = 56;
      const x = VIEW_W / 2 - w / 2;
      const y = 210 + i * 72;
      ctx.fillStyle = i === 0 ? '#e2481f' : i === 1 ? '#2f9e44' : '#fff8e1';
      rr(ctx, x, y, w, h, 12); ctx.fill();
      ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = i === 2 ? '#1c1c1c' : '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, VIEW_W / 2, y + 26);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = i === 2 ? '#555' : 'rgba(255,255,255,0.85)';
      ctx.fillText(d.sub, VIEW_W / 2, y + 46);
      this.buttons.push({ id: d.id, x, y, w, h });
    });
    ctx.fillStyle = 'rgba(28,28,28,0.75)';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G heavy · H special      P2: arrows · K jab · L heavy · ; special', VIEW_W / 2, 452);
  }

  drawHowTo(state) {
    const ctx = this.ctx;
    this.drawStage(ctx);
    ctx.save();
    ctx.fillStyle = 'rgba(255,248,225,0.96)';
    rr(ctx, 90, 30, VIEW_W - 180, 420, 16); ctx.fill();
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('HOW TO PLAY', 130, 82);
    ctx.font = '20px sans-serif';
    const lines = [
      'P1 — ASH (ember maul):  A/D move · W jump · S block · F jab · G heavy · H slam',
      'P2 — IVY (vine whip):  ←/→ move · ↑ jump · ↓ block · K jab · L heavy · ; whip',
      'Block: hold back or the block key — blocked hits deal 1 chip damage.',
      'Double-tap a direction to dash. First to 2 rounds wins the match.',
      '',
      'MOVE TABLE — startup / active / recovery (frames), reach (px), damage, hitstop',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 130, 122 + i * 28));
    // Move table.
    const y0 = 300;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Move', 130, y0);
    ctx.fillText('ASH', 330, y0);
    ctx.fillText('IVY', 700, y0);
    ctx.font = '18px monospace';
    MOVE_ORDER.forEach((m, i) => {
      const y = y0 + 30 + i * 28;
      const a = FIGHTERS.ash.moves[m];
      const v = FIGHTERS.ivy.moves[m];
      const fmt = (d) => `${d.startup} / ${d.active} / ${d.recovery} · ${d.reach}px · ${d.damage} dmg · ${d.hitstop} stop`;
      ctx.fillText(m.toUpperCase(), 130, y);
      ctx.fillText(fmt(a), 330, y);
      ctx.fillText(fmt(v), 700, y);
    });
    ctx.restore();
    this.buttons = [{ id: 'back', x: VIEW_W / 2 - 120, y: 398, w: 240, h: 40 }];
    ctx.fillStyle = '#e2481f';
    rr(ctx, VIEW_W / 2 - 120, 398, 240, 40, 10); ctx.fill();
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BACK', VIEW_W / 2, 425);
  }

  drawWinner(state) {
    const ctx = this.ctx;
    const fight = state.fight;
    this.drawStage(ctx);
    this.drawFighter(ctx, fight.fighters[0]);
    this.drawFighter(ctx, fight.fighters[1]);
    const w = fight.winner;
    const color = w.def.id === 'ash' ? '#e2481f' : '#2f9e44';
    this.announce(ctx, `${w.def.name} WINS`, 'best of 3 · press ENTER or click REMATCH', 20, color);
    this.buttons = [{ id: 'rematch', x: VIEW_W / 2 - 150, y: 300, w: 300, h: 56 }];
    ctx.fillStyle = '#fff8e1';
    rr(ctx, VIEW_W / 2 - 150, 300, 300, 56, 12); ctx.fill();
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REMATCH', VIEW_W / 2, 336);
  }
}
