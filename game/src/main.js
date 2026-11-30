// ASH & IVY — boot and the one game loop. Input is read every frame, the
// fight advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, how-to, fight, and the winner screen. ?shot=<name>
// &seed=<n> stages a screenshot scene instead of running the loop, paints
// it twice and sets window.__shotReady. The live game also exposes
// window.__ashivy (the fight and the screen) so a probe can drive and read
// the real game without touching the code.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { Fight, IN } from './combat.js';
import { CPU } from './ai.js';
import { Input } from './input.js';
import { Renderer, SCREEN_TITLE, SCREEN_HOWTO, SCREEN_FIGHT, SCREEN_WINNER } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = new Input(canvas);
const renderer = new Renderer(canvas);
const audio = createAudio();

const state = {
  screen: SCREEN_TITLE,
  fight: new Fight(seed),
  mode: '2p', // '2p' or 'cpu'
  announce: null, // {text, sub, age, color}
  cpu: null,
  lastEvent: null,
};

function setAnnounce(text, sub = '', color = '#e2481f') {
  state.announce = { text, sub, age: 0, color };
  statusEl.textContent = `${text} ${sub}`.trim();
}

function startMatch(mode) {
  state.mode = mode;
  state.fight = new Fight(seed, mode);
  state.cpu = mode === 'cpu' ? new CPU(state.fight, 1) : null;
  state.screen = SCREEN_FIGHT;
  setAnnounce('ROUND 1', 'first to 2 rounds wins', '#1c1c1c');
  audio.round();
}

function buttonAt(x, y) {
  for (const b of renderer.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function handleClicks() {
  for (const c of input.takeClicks()) {
    audio.ensure();
    const id = buttonAt(c.x, c.y);
    if (!id) continue;
    audio.click();
    if (state.screen === SCREEN_TITLE) {
      if (id === '2p') startMatch('2p');
      else if (id === 'cpu') startMatch('cpu');
      else if (id === 'howto') state.screen = SCREEN_HOWTO;
    } else if (state.screen === SCREEN_HOWTO) {
      if (id === 'back') state.screen = SCREEN_TITLE;
    } else if (state.screen === SCREEN_WINNER) {
      if (id === 'rematch') {
        state.fight = new Fight(seed, state.mode);
        state.cpu = state.mode === 'cpu' ? new CPU(state.fight, 1) : null;
        state.screen = SCREEN_FIGHT;
        setAnnounce('ROUND 1', 'first to 2 rounds wins', '#1c1c1c');
      }
    }
  }
}

input.onKey = (code) => {
  if (code === 'Enter' && state.screen === SCREEN_WINNER) {
    state.fight = new Fight(seed, state.mode);
    state.cpu = state.mode === 'cpu' ? new CPU(state.fight, 1) : null;
    state.screen = SCREEN_FIGHT;
    setAnnounce('ROUND 1', 'first to 2 rounds wins', '#1c1c1c');
  }
  if (code === 'Escape' && (state.screen === SCREEN_HOWTO || state.screen === SCREEN_FIGHT)) {
    state.screen = SCREEN_TITLE;
    state.fight = new Fight(seed);
  }
};

function playEvents(ev) {
  if (ev.hit) {
    audio.hit();
    if (ev.hit.move === 'heavy' || ev.hit.move === 'special') {
      audio.heavy();
      renderer.shake(ev.hit.move === 'special' ? 7 : 5);
    } else {
      renderer.shake(2);
    }
  }
  if (ev.blocked) audio.block();
  if (ev.ko) {
    audio.ko();
    renderer.shake(9);
    setAnnounce('K.O.!', '', '#e2481f');
  }
  if (ev.timeout) setAnnounce('TIME UP', '', '#1c1c1c');
  if (ev.roundWinner) {
    setAnnounce(`ROUND ${state.fight.round} — ${ev.roundWinner === 'ash' ? 'ASH' : 'IVY'}`, '', '#1c1c1c');
  }
}

// ---- staged screenshot: run the real staging, paint twice, report ----
if (shotName) {
  const staged = stageShot(shotName, seed);
  state.fight = staged.fight;
  state.screen = staged.screen;
  state.announce = staged.announce;
  state.zoom = staged.zoom || null; // cover zoom only; live game never sets it
  renderer.paint(state);
  renderer.paint(state);
  window.__shotReady = true;
  window.__shotInfo = staged.info;
} else {
  // ---- live game ----
  window.__ashivy = { state, Fight, IN };
  let acc = 0;
  let last = performance.now();
  let announceShown = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleClicks();
    if (state.screen !== SCREEN_FIGHT) {
      if (state.announce) state.announce.age += 1;
      renderer.paint(state);
      return;
    }
    // Fixed steps, slowed to 1/3 while the KO slow-mo runs.
    const scale = state.fight.slowmo > 0 ? 1 / 3 : 1;
    acc += dt * scale;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      acc -= STEP;
      steps += 1;
      const in2 = state.mode === 'cpu' && state.cpu ? state.cpu.input() : input.mask(1);
      const ev = state.fight.step(input.mask(0), in2);
      if (ev && Object.keys(ev).length > 0) playEvents(ev);
      if (state.fight.phase === 'matchEnd' && state.screen !== SCREEN_WINNER) {
        state.screen = SCREEN_WINNER;
        setAnnounce('', '');
      }
      if (state.fight.phase === 'fight' && state.fight.phaseFrame === 1 && state.fight.round > 1) {
        setAnnounce(`ROUND ${state.fight.round}`, 'first to 2 rounds wins', '#1c1c1c');
      }
    }
    if (state.announce) {
      state.announce.age += 1;
      if (state.announce.age > 110) state.announce = null;
    }
    if (!announceShown && state.fight.phase === 'fight' && state.fight.frame > 90) {
      announceShown = true;
      setAnnounce('FIGHT!', '', '#e2481f');
      audio.round();
    }
    renderer.paint(state);
  }
  requestAnimationFrame(frame);
}
