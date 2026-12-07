// Players: who they are, where they stand, and how the AI plays them.
// One clear job: the eleven-a-side roster is five-a-side here — one keeper
// and four outfield players per team — plus the movement and stamina rules
// every player follows, human-controlled or AI.

import {
  FORMATION, GOAL, GOAL_CENTER_Y, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  SPEEDS, STAMINA,
} from './config.js';

let nextId = 1;

export function makePlayer(team, formationSlot, index) {
  return {
    id: nextId++,
    team: team.key,
    teamDef: team,
    role: formationSlot.role,
    number: index + 1,
    x: 0,
    y: 0,
    homeX: 0,
    homeY: 0,
    vx: 0,
    vy: 0,
    stamina: STAMINA.max,
    tackleCooldown: 0,
    diveTimer: 0,
    // Where this player wants to be when their team does not have the ball.
    anchorX: 0,
    anchorY: 0,
  };
}

// Place a team on the pitch. `attack` is +1 when the team attacks right,
// -1 when it attacks left; the formation mirrors across the centre line.
export function makeTeam(teamDef, attack) {
  const players = FORMATION.map((slot, i) => makePlayer(teamDef, slot, i));
  placeTeamAtKickoff(players, attack);
  return players;
}

export function placeTeamAtKickoff(players, attack) {
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  for (const p of players) {
    const slot = FORMATION[p.number - 1];
    const fx = attack === 1 ? slot.x : 1 - slot.x;
    const x = PITCH.left + fx * width;
    const y = PITCH.top + slot.y * height;
    p.x = x;
    p.y = y;
    p.homeX = x;
    p.homeY = y;
    p.anchorX = x;
    p.anchorY = y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = STAMINA.max;
    p.tackleCooldown = 0;
    p.diveTimer = 0;
  }
}

// Slide every anchor toward the ball: the whole team shifts as a unit, so a
// side never stands flat-footed while the ball is at the other end.
export function shiftAnchors(players, ball, attack, ownGoalX) {
  const shift = (ball.x - PITCH_CENTER_X) * 0.28;
  const vertical = (ball.y - PITCH_CENTER_Y) * 0.12;
  for (const p of players) {
    const slot = FORMATION[p.number - 1];
    const fx = attack === 1 ? slot.x : 1 - slot.x;
    let ax = PITCH.left + fx * (PITCH.right - PITCH.left) + shift;
    let ay = PITCH.top + slot.y * (PITCH.bottom - PITCH.top) + vertical;
    if (p.role === 'GK') {
      // The keeper hugs their own goal line and tracks the ball's height.
      ax = ownGoalX + (attack === 1 ? 34 : -34);
      ay = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.42;
    }
    p.anchorX = clamp(ax, PITCH.left + 14, PITCH.right - 14);
    p.anchorY = clamp(ay, PITCH.top + 14, PITCH.bottom - 14);
  }
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Move a player toward a target at up to `speed`, with stamina shaping how
// fast they can actually run. Returns true while the player is sprinting.
export function moveToward(player, tx, ty, speed, dt, sprinting) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    player.vx = 0;
    player.vy = 0;
    return false;
  }
  let actual = speed;
  if (player.stamina < STAMINA.tiredBelow) actual *= 0.8;
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenPerSecond * dt);
  }
  const step = Math.min(dist, actual * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.x = clamp(player.x, PITCH.left + 10, PITCH.right - 10);
  player.y = clamp(player.y, PITCH.top + 10, PITCH.bottom - 10);
  player.vx = (dx / dist) * actual;
  player.vy = (dy / dist) * actual;
  return sprinting && player.stamina > 0;
}

// The keeper's dive: a burst toward the ball's predicted crossing point
// when a shot is heading for their goal.
export function keeperDive(keeper, ball, goalX, dt) {
  const future = {
    x: ball.x + ball.vx * 0.22,
    y: ball.y + ball.vy * 0.22,
  };
  const headingForGoal =
    (goalX < PITCH_CENTER_X && ball.vx < -160) ||
    (goalX > PITCH_CENTER_X && ball.vx > 160);
  const close = Math.abs(ball.x - goalX) < 320;
  if (headingForGoal && close && Math.abs(future.y - GOAL_CENTER_Y) < GOAL.halfHeight + 40) {
    keeper.diveTimer = 0.55;
  }
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    const ty = clamp(future.y, GOAL_CENTER_Y - GOAL.halfHeight, GOAL_CENTER_Y + GOAL.halfHeight);
    moveToward(keeper, goalX + (goalX < PITCH_CENTER_X ? 22 : -22), ty, SPEEDS.keeperDive, dt, false);
    return;
  }
  moveToward(keeper, keeper.anchorX, keeper.anchorY, SPEEDS.keeper, dt, false);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestTo(players, point) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = distance(p, point);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { player: best, dist: bestDist };
}

// A shot is on target when it would cross the goal line inside the mouth.
export function shotOnTarget(ball, goalX) {
  const heading =
    (goalX < PITCH_CENTER_X && ball.vx < 0) ||
    (goalX > PITCH_CENTER_X && ball.vx > 0);
  if (!heading) return false;
  const t = Math.abs((goalX - ball.x) / (ball.vx || 1));
  const yAtGoal = ball.y + ball.vy * t;
  return Math.abs(yAtGoal - GOAL_CENTER_Y) < GOAL.halfHeight;
}
