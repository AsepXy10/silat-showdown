// moves.js — every strike in Silat Showdown, as frame data.
//
// One table per fighter. A move is: startup frames (wind-up, the heavy ones
// flash so a reader can parry them), active frames (the hit can land),
// recovery frames (punishable), then what it does when it lands.
// Ranges are in canvas pixels from the attacker's front edge; damage is in
// health points out of 100. Nothing here is copied from any other fighter:
// the numbers are tuned for this match-up — Bara the Harimau rushdown who
// must get close, Wulan the rattan-staff zoner who keeps him out.

export const MOVES = {
  bara: {
    // Quick tiger-paw jab. Short reach, fast recovery: Bara's pressure tool.
    jab: {
      startup: 6, active: 3, recovery: 8,
      damage: 5, range: 78, knock: 2, hitstun: 11, blockstun: 6,
      meter: 6, lunge: 2, chip: 0, knockdown: false, flash: 0,
    },
    // Heavy roundhouse. Long wind-up with a visible flash — block it at the
    // right moment and it is a parry, not a hit.
    heavy: {
      startup: 16, active: 4, recovery: 18,
      damage: 13, range: 100, knock: 7, hitstun: 20, blockstun: 10,
      meter: 10, lunge: 5, chip: 2, knockdown: false, flash: 6,
    },
    // Low sweep. Knocks the other fighter down, but whiffs long on block.
    sweep: {
      startup: 12, active: 4, recovery: 20,
      damage: 8, range: 92, knock: 5, hitstun: 14, blockstun: 8,
      meter: 8, lunge: 3, chip: 1, knockdown: true, flash: 0,
    },
    // Jurus Harimau: a five-hit flurry that carries Bara forward.
    jurus: {
      startup: 10, active: 30, recovery: 16,
      damage: 3, range: 92, knock: 3, hitstun: 10, blockstun: 6,
      meter: 0, lunge: 6, chip: 1, knockdown: false, flash: 0,
      hits: 5, hitEvery: 6,
    },
  },
  wulan: {
    // Staff poke. Slow to come out, but it reaches across half the ring.
    jab: {
      startup: 8, active: 3, recovery: 10,
      damage: 5, range: 122, knock: 2, hitstun: 11, blockstun: 6,
      meter: 6, lunge: 1, chip: 0, knockdown: false, flash: 0,
    },
    // Overhead staff smash. The longest wind-up in the game — and the
    // biggest payoff when it lands clean.
    heavy: {
      startup: 20, active: 4, recovery: 22,
      damage: 15, range: 154, knock: 8, hitstun: 22, blockstun: 12,
      meter: 10, lunge: 3, chip: 2, knockdown: false, flash: 7,
    },
    // Staff sweep at ankle height. Knocks down, like Bara's.
    sweep: {
      startup: 14, active: 4, recovery: 22,
      damage: 9, range: 124, knock: 5, hitstun: 14, blockstun: 8,
      meter: 8, lunge: 2, chip: 1, knockdown: true, flash: 0,
    },
    // Jurus Bulan: a three-turn staff whirlwind with a huge arc.
    jurus: {
      startup: 12, active: 34, recovery: 18,
      damage: 4, range: 174, knock: 4, hitstun: 12, blockstun: 8,
      meter: 0, lunge: 2, chip: 1, knockdown: false, flash: 0,
      hits: 3, hitEvery: 11,
    },
  },
};

// The two fighters' bodies: stance height, walk speed, jump, colours.
// Bara crouches low (Harimau tiger style); Wulan stands tall with her staff.
export const FIGHTER_DEFS = {
  bara: {
    key: 'bara',
    name: 'BARA',
    style: 'Harimau',
    height: 132,
    width: 56,
    walkSpeed: 4.4,
    jumpVel: -15.5,
    main: '#e8442e',
    dark: '#8f1f12',
    trim: '#ffb347',
    skin: '#c98a5a',
    pants: '#2b1d16',
  },
  wulan: {
    key: 'wulan',
    name: 'WULAN',
    style: 'Tongkat Rotan',
    height: 158,
    width: 52,
    walkSpeed: 3.5,
    jumpVel: -14.5,
    main: '#3a6fd8',
    dark: '#1d3a7a',
    trim: '#eef3ff',
    skin: '#e8b98d',
    pants: '#1f2a44',
  },
};
