// Staged screenshot states, rendered by the game's own code.
// One clear job: put a real match state on the screen for each `?shot=`
// preset, so the screenshots are honest renders and never composited.
// Shots: kickoff, play, goal, fulltime. Anything else leaves the title up.

import { GOAL, GOAL_CENTER_Y, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { placeTeamAtKickoff } from './players.js';

function setScore(state, home, away) {
  state.home.score = home;
  state.away.score = away;
}

function scatterForPlay(state) {
  // A believable mid-play shape: the home forward has the ball just outside
  // the box, the away defence is closing, the keeper is set.
  const home = state.home.players;
  const away = state.away.players;
  const ball = state.ball;
  const hx = PITCH.right - 260;
  const hy = PITCH_CENTER_Y - 40;
  home[4].x = hx;
  home[4].y = hy;
  home[3].x = PITCH_CENTER_X + 120;
  home[3].y = PITCH_CENTER_Y + 110;
  home[1].x = PITCH_CENTER_X - 60;
  home[1].y = PITCH_CENTER_Y - 130;
  home[2].x = PITCH_CENTER_X - 140;
  home[2].y = PITCH_CENTER_Y + 150;
  away[4].x = hx + 90;
  away[4].y = hy + 70;
  away[3].x = PITCH_CENTER_X + 260;
  away[3].y = PITCH_CENTER_Y - 60;
  away[1].x = PITCH.right - 120;
  away[1].y = PITCH_CENTER_Y - 70;
  away[2].x = PITCH.right - 120;
  away[2].y = PITCH_CENTER_Y + 80;
  away[0].x = PITCH.right - 40;
  away[0].y = PITCH_CENTER_Y - 10;
  home[0].x = PITCH.left + 40;
  home[0].y = PITCH_CENTER_Y + 30;
  ball.owner = home[4];
  ball.x = hx + 22;
  ball.y = hy + 6;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  state.controlled = home[4];
}

export function applyShot(state, name) {
  if (name === 'kickoff') {
    state.phase = 'countdown';
    // A long staged countdown so the KICK OFF banner is still up when the
    // screenshot lands (real kickoffs use KICKOFF_COUNTDOWN_SECONDS).
    state.countdown = 3.0;
    setScore(state, 0, 0);
    state.clockSeconds = 0;
    state.crowdExcitement = 0.15;
    placeTeamAtKickoff(state.home.players, 1);
    placeTeamAtKickoff(state.away.players, -1);
    state.ball.owner = state.home.players[4];
    state.ball.x = PITCH_CENTER_X + 20;
    state.ball.y = PITCH_CENTER_Y;
    state.controlled = state.home.players[4];
    return true;
  }
  if (name === 'play') {
    state.phase = 'play';
    setScore(state, 1, 0);
    state.clockSeconds = 83;
    state.crowdExcitement = 0.35;
    scatterForPlay(state);
    return true;
  }
  if (name === 'goal') {
    state.phase = 'goal';
    state.goalTimer = 2.2;
    setScore(state, 2, 0);
    state.clockSeconds = 130;
    state.crowdExcitement = 1;
    state.goalScorer = 'home';
    scatterForPlay(state);
    // The ball is already in the net, the scorer is wheeling away.
    state.ball.owner = null;
    state.ball.x = PITCH.right - 8;
    state.ball.y = GOAL_CENTER_Y + 12;
    state.ball.z = 0;
    state.home.players[4].x = PITCH.right - 200;
    state.home.players[4].y = PITCH_CENTER_Y - 90;
    state.home.players[3].x = PITCH.right - 300;
    state.home.players[3].y = PITCH_CENTER_Y + 40;
    return true;
  }
  if (name === 'fulltime') {
    state.phase = 'fulltime';
    setScore(state, 3, 1);
    state.clockSeconds = 180;
    state.crowdExcitement = 0.8;
    scatterForPlay(state);
    state.ball.owner = null;
    state.ball.x = PITCH_CENTER_X - 40;
    state.ball.y = PITCH_CENTER_Y + 60;
    return true;
  }
  return false;
}
