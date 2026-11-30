// ASH & IVY — the two fighters: who they are, how they look, and how they
// move. Each definition is one fighter's silhouette, palette, size, walk
// speed, and move table. The two are built to be told apart at a glance:
// ASH is wide, low and ember-red; IVY is tall, slim and leaf-green.
import { MOVES, ASH_SPECIAL } from './config.js';

export const FIGHTERS = {
  ash: {
    id: 'ash',
    name: 'ASH',
    title: 'the blacksmith',
    walkSpeed: 2.9,
    width: 88,
    height: 200,
    // Palette: ember reds and oranges on dark brown leather, pale skin.
    skin: '#f2c79b',
    skinShade: '#d9a06f',
    shirt: '#e2481f',
    shirtDark: '#a82e12',
    pants: '#4a3226',
    apron: '#2e211a',
    boots: '#241812',
    hair: '#3a2a1c',
    accent: '#ffb347', // ember glow
    weapon: 'maul',
    moves: {
      jab: { ...MOVES.jab, label: 'Hammer Jab', reach: 82 },
      heavy: { ...MOVES.heavy, label: 'Maul Swing', reach: 124 },
      special: { ...ASH_SPECIAL, label: 'Overhead Slam', shockwave: true },
    },
  },
  ivy: {
    id: 'ivy',
    name: 'IVY',
    title: 'the vine-duelist',
    walkSpeed: 3.5,
    width: 68,
    height: 212,
    // Palette: leaf greens on cream, dark green hair with vines.
    skin: '#f6d9b8',
    skinShade: '#e0b183',
    shirt: '#2f9e44',
    shirtDark: '#1e6b2e',
    pants: '#e8f3d8',
    apron: '#1e6b2e',
    boots: '#3d5a2a',
    hair: '#14532d',
    accent: '#a3e635', // fresh leaf
    weapon: 'whip',
    moves: {
      jab: { ...MOVES.jab, label: 'Thorn Jab', reach: 74 },
      heavy: { ...MOVES.heavy, label: 'Vine Lash', reach: 132 },
      special: { ...MOVES.special, label: 'Vine Whip', pull: true },
    },
  },
};

/** The ordered move list, for the how-to screen and the move table. */
export const MOVE_ORDER = ['jab', 'heavy', 'special'];
