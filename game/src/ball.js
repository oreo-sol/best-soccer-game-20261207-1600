// The ball: movement, bounce, height on shots, and goal detection.
// One clear job: where the ball is and how it got there. Ownership (who is
// dribbling it) is decided by main.js; this file only moves a free ball.

import { BALL, GOAL, GOAL_CENTER_Y, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';

export function makeBall() {
  return {
    x: PITCH_CENTER_X,
    y: PITCH_CENTER_Y,
    z: 0, // height above the grass; a shot rises, then falls back
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it is free
    lastTouch: null, // 'home' | 'away' | null, for deciding who kicked it last
    restTimer: 0,
  };
}

export function resetBall(ball, x = PITCH_CENTER_X, y = PITCH_CENTER_Y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.restTimer = 0;
}

// Kick the ball in a direction. `height` lifts it off the grass so a shot
// visibly rises over the keeper's reach and drops into the net.
export function kickBall(ball, dx, dy, speed, height = 0, kickerTeam = null) {
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = height;
  ball.lastTouch = kickerTeam;
  ball.restTimer = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Move a free ball one step. Returns 'homeGoal' | 'awayGoal' when it crosses
// a goal line inside the mouth and under the crossbar, else null. The ball
// bounces off the touchlines (top and bottom of the pitch) so play keeps
// flowing arcade-style, and off the goal posts when it clips them.
export function updateBall(ball, dt) {
  if (ball.owner) return null;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a shot rises, gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravityZ * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Friction slows the roll; a nearly-still ball stops dead.
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (ballSpeed(ball) < 6) {
    ball.vx = 0;
    ball.vy = 0;
    ball.restTimer += dt;
  } else {
    ball.restTimer = 0;
  }

  // Touchlines: bounce back into play.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }

  // Goal lines: inside the mouth and under the bar is a goal; outside the
  // mouth the ball bounces off the wall behind the goal.
  const inMouth = Math.abs(ball.y - GOAL_CENTER_Y) < GOAL.halfHeight - 2;
  if (ball.x < PITCH.left + BALL.radius) {
    if (inMouth && ball.z < GOAL.crossbarZ) return 'awayGoal';
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * BALL.bounce;
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (inMouth && ball.z < GOAL.crossbarZ) return 'homeGoal';
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.bounce;
  }
  return null;
}

// Where the ball will be in `seconds` if nothing touches it — the keeper
// reads this to decide where to dive.
export function ballFuture(ball, seconds) {
  const decay = Math.exp(-BALL.friction * seconds);
  const t = (1 - decay) / BALL.friction;
  return {
    x: ball.x + ball.vx * t,
    y: ball.y + ball.vy * t,
  };
}
