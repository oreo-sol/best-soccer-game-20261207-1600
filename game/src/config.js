// Liga Kampung Cup — shared tuning: pitch, teams, match length, speeds.
// One clear job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits between the crowd stands (top) and the hint strip (bottom).
export const PITCH = { left: 48, right: 1232, top: 128, bottom: 676 };
export const PITCH_CENTER_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTER_Y = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths sit on the left and right pitch lines.
export const GOAL = { halfHeight: 62, depth: 26, crossbarZ: 92 };
export const GOAL_CENTER_Y = PITCH_CENTER_Y;

// A full match is three minutes of play; the clock only runs while play is live.
export const MATCH_SECONDS = 180;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const KICKOFF_COUNTDOWN_SECONDS = 1.2;

// Original club names invented for this game — no real commercial clubs.
export const HOME_TEAM = {
  key: 'home',
  name: 'KIJANG JAKARTA',
  short: 'KIJ',
  color: '#d63a2f',
  trim: '#ffffff',
  attackDirection: 1, // attacks the right-hand goal
};

export const AWAY_TEAM = {
  key: 'away',
  name: 'RIMBA BANDUNG',
  short: 'RIM',
  color: '#2b6fd6',
  trim: '#ffffff',
  attackDirection: -1, // attacks the left-hand goal
};

// Outfield roles, from each team's own goal outwards. Five a side: one
// keeper plus four outfield players, in a 2-1-1 shape.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.45, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const SPEEDS = {
  walk: 165,
  sprint: 265,
  dribble: 150,
  dribbleSprint: 235,
  keeper: 230,
  keeperDive: 430,
};

export const BALL = {
  radius: 9,
  friction: 0.42, // per second, exponential decay of horizontal speed
  maxSpeed: 780,
  passSpeed: 540,
  shotSpeed: 720,
  gravityZ: 980,
  bounce: 0.55,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 26,
  regenPerSecond: 15,
  tiredBelow: 25, // under this, a player runs at 80% speed
};

export const TACKLE = { range: 36, cooldownSeconds: 1.1, stealChance: 0.7 };
export const POSSESSION = { pickupRadius: 26, pickupMaxBallSpeed: 300, dribbleGap: 20 };
