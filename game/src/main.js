// Liga Kampung Cup — the match itself: states, possession, AI, the clock.
// One clear job: run the game loop and decide what happens. Drawing lives
// in render.js, sound in audio.js, the ball's motion in ball.js.

import {
  AWAY_TEAM, BALL, GOAL_CENTER_Y, GOAL_CELEBRATION_SECONDS, HOME_TEAM,
  KICKOFF_COUNTDOWN_SECONDS, MATCH_SECONDS, PITCH, PITCH_CENTER_X,
  PITCH_CENTER_Y, POSSESSION, SPEEDS, TACKLE, VIEW,
} from './config.js';
import {
  installInput, isHeld, moveVector, takeClicks, takePresses,
} from './input.js';
import {
  playCheer, playClick, playKick, playPass, playWhistle, startMurmur,
  toggleMute, unlockAudio, isMuted,
} from './audio.js';
import { ballSpeed, kickBall, makeBall, resetBall, updateBall } from './ball.js';
import {
  clamp, distance, keeperDive, makeTeam, moveToward, nearestTo,
  placeTeamAtKickoff, shiftAnchors, shotOnTarget,
} from './players.js';
import {
  drawBackground, drawBall, drawBanner, drawBoards, drawFullTimeScreen,
  drawHintStrip, drawPauseScreen, drawPlayers, drawScoreboard,
  drawTitleScreen,
} from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

// Any uncaught error is surfaced on the page title so a headless playtest
// can see it without opening devtools.
window.addEventListener('error', (event) => {
  window.__gameError = String(event.message || event.error || 'unknown error');
  document.title = `GAME ERROR: ${window.__gameError}`;
});

const state = {
  phase: 'title', // title | countdown | play | goal | fulltime
  paused: false,
  time: 0,
  clockSeconds: 0,
  countdown: 0,
  goalTimer: 0,
  goalScorer: null,
  crowdExcitement: 0.12,
  controlled: null,
  home: { def: HOME_TEAM, players: makeTeam(HOME_TEAM, 1), score: 0 },
  away: { def: AWAY_TEAM, players: makeTeam(AWAY_TEAM, -1), score: 0 },
  ball: makeBall(),
  aiPassCooldown: 0,
  aiShootCooldown: 0,
  switchCooldown: 0,
  stumbleTimer: 0,
  muted: false,
};
window.__game = state;

installInput(canvas);

function homeGoalX() { return PITCH.left; }
function awayGoalX() { return PITCH.right; }

function outfield(players) {
  return players.filter((p) => p.role !== 'GK');
}

function resetKickoff(kickoffTeamKey) {
  placeTeamAtKickoff(state.home.players, 1);
  placeTeamAtKickoff(state.away.players, -1);
  resetBall(state.ball);
  // The named team kicks off: at the start of the match it is the home
  // side, after a goal it is the side that conceded.
  const kickoffTeam = kickoffTeamKey === 'home' ? state.home : state.away;
  const forward = kickoffTeam.players.find((p) => p.role === 'FW');
  state.ball.owner = forward;
  state.ball.x = PITCH_CENTER_X + (kickoffTeam.def.attackDirection * -14);
  state.ball.y = PITCH_CENTER_Y;
  state.controlled = state.home.players.find((p) => p.role === 'FW');
  state.phase = 'countdown';
  state.countdown = KICKOFF_COUNTDOWN_SECONDS;
}

function startMatch() {
  state.home.score = 0;
  state.away.score = 0;
  state.clockSeconds = 0;
  state.crowdExcitement = 0.25;
  state.goalScorer = null;
  state.aiPassCooldown = 0;
  state.aiShootCooldown = 0;
  resetKickoff('home');
  playWhistle(1);
}

function endMatch() {
  state.phase = 'fulltime';
  state.crowdExcitement = 0.8;
  playWhistle(3);
}

function onGoal(scoringTeamKey) {
  if (scoringTeamKey === 'home') state.home.score += 1;
  else state.away.score += 1;
  state.goalScorer = scoringTeamKey;
  state.phase = 'goal';
  state.goalTimer = GOAL_CELEBRATION_SECONDS;
  state.crowdExcitement = 1;
  playCheer(2.6);
  playKick(1);
}

// Choose the teammate a pass should go to: the one best lined up with the
// direction the player is moving (or pointing at with the mouse), weighted
// toward forward progress and away from a defender standing on them.
function choosePassTarget(from, dirX, dirY) {
  const mates = state.home.players.filter((p) => p.role !== 'GK' && p !== from);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx * dirX + dy * dirY) / dist;
    if (align < -0.2) continue;
    const forward = (mate.x - from.x) * HOME_TEAM.attackDirection;
    const nearestFoe = nearestTo(state.away.players, mate).dist;
    const score = align * 2 + forward / 400 + Math.min(nearestFoe, 160) / 160 + dist / 1200;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function doPass(from, dirX, dirY) {
  const target = choosePassTarget(from, dirX, dirY);
  if (!target) return;
  const lead = 0.35;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  kickBall(state.ball, tx - state.ball.x, ty - state.ball.y, BALL.passSpeed, 0, 'home');
  playPass();
}

function doShoot(from) {
  const goalX = awayGoalX();
  const jitter = (Math.random() * 2 - 1) * 42;
  const targetY = GOAL_CENTER_Y + jitter;
  kickBall(state.ball, goalX - state.ball.x, targetY - state.ball.y, BALL.shotSpeed, 320, 'home');
  playKick(1);
  state.stumbleTimer = 0;
}

function doTackle(player) {
  if (player.tackleCooldown > 0) return;
  player.tackleCooldown = TACKLE.cooldownSeconds;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === 'home') return;
  if (distance(player, carrier) > TACKLE.range) return;
  if (Math.random() < TACKLE.stealChance) {
    // The ball pops loose toward the tackler's own half — a real steal
    // needs a second touch, so it stays live for either side.
    kickBall(state.ball, player.x - carrier.x, player.y - carrier.y, 190, 0, 'home');
    playKick(0.5);
  } else {
    state.stumbleTimer = 0.45;
    playKick(0.3);
  }
}

// The keeper smothers a slow ball on his line, or parries a driven shot.
function keeperSaveCheck(keeper, goalX) {
  const ball = state.ball;
  if (ball.owner || ball.z > 70) return;
  if (Math.abs(ball.x - goalX) > 46) return;
  if (Math.abs(ball.y - keeper.y) > 26) return;
  if (!shotOnTarget(ball, goalX)) return;
  if (Math.random() < 0.45) {
    // Caught cleanly: the keeper owns it and play restarts from his hands.
    ball.owner = keeper;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    playKick(0.6);
  } else {
    // Parried away from the goal mouth.
    ball.vx = -ball.vx * 0.35 + (goalX < PITCH_CENTER_X ? 160 : -160);
    ball.vy = (Math.random() * 2 - 1) * 260;
    ball.vz = 140;
    playKick(0.8);
  }
}

function updateControlledPlayer(dt) {
  const p = state.controlled;
  if (!p) return;
  for (const q of state.home.players) q.tackleCooldown = Math.max(0, q.tackleCooldown - dt);
  const sprinting = isHeld('ShiftLeft') || isHeld('ShiftRight');
  const mv = moveVector();
  const hasBall = state.ball.owner === p;
  const speed = hasBall
    ? (sprinting ? SPEEDS.dribbleSprint : SPEEDS.dribble)
    : (sprinting ? SPEEDS.sprint : SPEEDS.walk);
  const slowed = state.stumbleTimer > 0;
  state.stumbleTimer = Math.max(0, state.stumbleTimer - dt);
  moveToward(p, p.x + mv.x * 10, p.y + mv.y * 10, slowed ? speed * 0.45 : speed, dt, sprinting && (mv.x !== 0 || mv.y !== 0));
  if (hasBall) {
    // Dribble: the ball rides a step ahead of the carrier's movement.
    const dirX = mv.x !== 0 || mv.y !== 0 ? mv.x : HOME_TEAM.attackDirection;
    const dirY = mv.y;
    state.ball.x = p.x + dirX * POSSESSION.dribbleGap;
    state.ball.y = p.y + dirY * POSSESSION.dribbleGap;
    state.ball.z = 0;
  }
}

function updateTeammates(dt) {
  const carrier = state.ball.owner;
  const ourBall = carrier && carrier.team === 'home';
  for (const p of state.home.players) {
    if (p === state.controlled) continue;
    if (p.role === 'GK') {
      keeperDive(p, state.ball, homeGoalX(), dt);
      continue;
    }
    if (carrier === p) {
      // An AI teammate with the ball dribbles upfield until pressed.
      const pressed = nearestTo(state.away.players, p).dist < 60;
      if (pressed && state.aiPassCooldown <= 0) {
        const mates = state.home.players.filter((q) => q !== p && q.role !== 'GK');
        const target = mates.reduce((a, b) => (b.x > a.x ? b : a), mates[0]);
        kickBall(state.ball, target.x - state.ball.x, target.y - state.ball.y, BALL.passSpeed, 0, 'home');
        playPass();
        state.aiPassCooldown = 1.4;
      } else {
        moveToward(p, PITCH.right - 120, clamp(p.y + (Math.random() - 0.5) * 20, PITCH.top + 20, PITCH.bottom - 20), SPEEDS.dribble, dt, false);
        state.ball.x = p.x + HOME_TEAM.attackDirection * POSSESSION.dribbleGap;
        state.ball.y = p.y;
      }
      continue;
    }
    // Off the ball: hold the shifted shape, and push up when we attack.
    let tx = p.anchorX;
    let ty = p.anchorY;
    if (ourBall) {
      tx += 60;
      if (p.role === 'FW') tx += 90;
    }
    moveToward(p, tx, ty, SPEEDS.walk, dt, false);
  }
}

function updateOpponents(dt) {
  state.aiPassCooldown = Math.max(0, state.aiPassCooldown - dt);
  state.aiShootCooldown = Math.max(0, state.aiShootCooldown - dt);
  const carrier = state.ball.owner;
  const theirBall = carrier && carrier.team === 'away';
  for (const p of state.away.players) {
    if (p.role === 'GK') {
      keeperDive(p, state.ball, awayGoalX(), dt);
      keeperSaveCheck(p, awayGoalX());
      continue;
    }
    if (carrier === p) {
      // The AI carrier drives at our goal, passes when pressed, shoots close in.
      const distToGoal = Math.hypot(p.x - homeGoalX(), p.y - GOAL_CENTER_Y);
      const pressed = nearestTo(state.home.players, p).dist < 55;
      if (distToGoal < 330 && state.aiShootCooldown <= 0 && Math.random() < dt * 1.6) {
        const jitter = (Math.random() * 2 - 1) * 40;
        kickBall(state.ball, homeGoalX() - p.x, GOAL_CENTER_Y + jitter - p.y, BALL.shotSpeed, 300, 'away');
        playKick(1);
        state.aiShootCooldown = 2.2;
      } else if (pressed && state.aiPassCooldown <= 0) {
        const mates = state.away.players.filter((q) => q !== p && q.role !== 'GK');
        const target = mates.reduce((a, b) => (b.x < a.x ? b : a), mates[0]);
        kickBall(state.ball, target.x - state.ball.x, target.y - state.ball.y, BALL.passSpeed, 0, 'away');
        playPass();
        state.aiPassCooldown = 1.6;
      } else {
        const tx = homeGoalX() + 60;
        const ty = clamp(GOAL_CENTER_Y + (p.y - GOAL_CENTER_Y) * 0.7, PITCH.top + 30, PITCH.bottom - 30);
        moveToward(p, tx, ty, SPEEDS.dribble, dt, false);
        state.ball.x = p.x - POSSESSION.dribbleGap;
        state.ball.y = p.y;
      }
      continue;
    }
    // Off the ball: the nearest man presses the carrier, the rest hold shape.
    if (theirBall) {
      const nearest = nearestTo(outfield(state.away.players), carrier);
      if (nearest.player === p) {
        moveToward(p, carrier.x, carrier.y, SPEEDS.sprint, dt, true);
        // A pressing defender can win it back with a tackle of his own.
        if (distance(p, carrier) < TACKLE.range && p.tackleCooldown <= 0 && Math.random() < dt * 0.9) {
          p.tackleCooldown = TACKLE.cooldownSeconds;
          kickBall(state.ball, p.x - carrier.x, p.y - carrier.y, 170, 0, 'away');
          playKick(0.5);
        }
        continue;
      }
    } else if (!carrier) {
      const nearest = nearestTo(outfield(state.away.players), state.ball);
      if (nearest.player === p && ballSpeed(state.ball) < 260) {
        moveToward(p, state.ball.x, state.ball.y, SPEEDS.sprint, dt, true);
        continue;
      }
    }
    moveToward(p, p.anchorX, p.anchorY, SPEEDS.walk, dt, false);
  }
  for (const p of state.away.players) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
}

function updatePossession() {
  const ball = state.ball;
  if (ball.owner) return;
  if (ballSpeed(ball) > POSSESSION.pickupMaxBallSpeed) return;
  if (ball.z > 40) return;
  const all = [...state.home.players, ...state.away.players];
  const { player, dist } = nearestTo(all, ball);
  if (player && dist < POSSESSION.pickupRadius) {
    ball.owner = player;
    ball.lastTouch = player.team;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
  }
}

function updateControlledSwitch(dt) {
  state.switchCooldown = Math.max(0, state.switchCooldown - dt);
  const carrier = state.ball.owner;
  if (carrier && carrier.team === 'home') {
    state.controlled = carrier;
    return;
  }
  if (state.switchCooldown > 0) return;
  const { player } = nearestTo(outfield(state.home.players), state.ball);
  if (player && player !== state.controlled) {
    state.controlled = player;
    state.switchCooldown = 0.35;
  }
}

function handleInputs() {
  const presses = takePresses();
  for (const code of presses) {
    if (code === 'Enter') {
      if (state.phase === 'title' || state.phase === 'fulltime') {
        unlockAudio();
        startMurmur();
        playClick();
        startMatch();
      }
    }
    if (code === 'KeyM') {
      state.muted = toggleMute();
    }
    if (code === 'KeyR' && state.phase !== 'title') {
      unlockAudio();
      startMatch();
    }
    if (code === 'KeyP' && (state.phase === 'play' || state.phase === 'countdown')) {
      state.paused = !state.paused;
      playClick();
    }
    if (state.phase === 'play' && !state.paused) {
      if (code === 'Space' && state.ball.owner === state.controlled) doShoot(state.controlled);
      if (code === 'KeyX' && state.ball.owner === state.controlled) {
        const mv = moveVector();
        doPass(state.controlled, mv.x !== 0 || mv.y !== 0 ? mv.x : HOME_TEAM.attackDirection, mv.y);
      }
      if (code === 'KeyZ' && state.controlled) doTackle(state.controlled);
    }
  }
  for (const click of takeClicks()) {
    unlockAudio();
    if (state.phase === 'title' || state.phase === 'fulltime') {
      if (state.phase === 'title') startMurmur();
      playClick();
      startMatch();
      continue;
    }
    if (state.phase !== 'play' || state.paused) continue;
    if (click.shift) {
      if (state.ball.owner === state.controlled) doShoot(state.controlled);
      continue;
    }
    if (state.ball.owner === state.controlled) {
      const dx = click.x - state.controlled.x;
      const dy = click.y - state.controlled.y;
      const len = Math.hypot(dx, dy) || 1;
      doPass(state.controlled, dx / len, dy / len);
    }
  }
}

function update(dt) {
  state.time += dt;
  handleInputs();
  if (state.phase === 'title' || state.phase === 'fulltime') {
    state.crowdExcitement = Math.max(0.12, state.crowdExcitement - dt * 0.2);
    return;
  }
  if (state.paused) return;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = 'play';
      playWhistle(1);
    }
    return;
  }
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.crowdExcitement = Math.max(0.3, state.crowdExcitement - dt * 0.25);
    // The scorer's teammates jog toward him while the crowd roars.
    if (state.goalTimer <= 0) resetKickoff(state.goalScorer === 'home' ? 'away' : 'home');
    return;
  }
  // Live play.
  state.clockSeconds += dt;
  if (state.clockSeconds >= MATCH_SECONDS) {
    state.clockSeconds = MATCH_SECONDS;
    endMatch();
    return;
  }
  state.crowdExcitement = Math.max(0.12, state.crowdExcitement - dt * 0.08);
  shiftAnchors(state.home.players, state.ball, 1, homeGoalX());
  shiftAnchors(state.away.players, state.ball, -1, awayGoalX());
  updateControlledSwitch(dt);
  updateControlledPlayer(dt);
  updateTeammates(dt);
  updateOpponents(dt);
  keeperSaveCheck(state.home.players[0], homeGoalX());
  const goal = updateBall(state.ball, dt);
  if (goal === 'homeGoal') onGoal('home');
  else if (goal === 'awayGoal') onGoal('away');
  updatePossession();
}

function render() {
  drawBackground(ctx, state);
  drawBoards(ctx);
  drawPlayers(ctx, state.home.players, state.away.players, state.controlled, state.ball);
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  drawHintStrip(ctx, state.muted);
  if (state.phase === 'title') drawTitleScreen(ctx, state);
  else if (state.phase === 'countdown') {
    drawBanner(ctx, 'KICK OFF', state.clockSeconds <= 0 ? 'Kijang Jakarta to start' : '', '#ffffff');
  } else if (state.phase === 'goal') {
    const scorer = state.goalScorer === 'home' ? 'KIJANG JAKARTA' : 'RIMBA BANDUNG';
    drawBanner(ctx, 'GOOOL!', `${scorer} score — ${state.home.score} : ${state.away.score}`);
  } else if (state.phase === 'fulltime') {
    drawFullTimeScreen(ctx, state);
  }
  if (state.paused && state.phase === 'play') drawPauseScreen(ctx);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    update(dt);
    render();
  } catch (err) {
    // One bad frame must never freeze the match: note it and keep playing.
    window.__gameError = String((err && err.message) || err);
    document.title = `GAME ERROR: ${window.__gameError}`;
  }
  requestAnimationFrame(frame);
}

// Boot: apply a staged `?shot=` state when one is given, otherwise show the
// title screen and wait for the player to kick off.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  startMatch();
  applyShot(state, shot);
  state.paused = false;
}
requestAnimationFrame(frame);
