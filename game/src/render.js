// Rendering for Liga Kampung Cup: pitch, crowd, players, ball, scoreboard.
// One clear job: turn the match state into pixels on the canvas. Nothing
// here changes the state; it only reads it.

import { GOAL, GOAL_CENTER_Y, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, VIEW } from './config.js';

// A tiny seeded random so the crowd dots sit in the same seats every frame.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f2c14e', '#e4572e', '#ffffff', '#7fb069', '#4cc9f0', '#f15bb5', '#ffd166'];
const crowdDots = [];
{
  const rand = mulberry32(20261207);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 150; i++) {
      crowdDots.push({
        x: 24 + rand() * (VIEW.width - 48),
        y: 74 + row * 16 + rand() * 6,
        r: 3 + rand() * 2.4,
        color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
        phase: rand() * Math.PI * 2,
        speed: 6 + rand() * 5,
      });
    }
  }
}

export function drawBackground(ctx, state) {
  // Night sky above the stands and the stadium bowl.
  ctx.fillStyle = '#101a2e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawFloodlights(ctx);
  drawCrowd(ctx, state.crowdExcitement, state.time);
  drawPitch(ctx);
}

function drawFloodlights(ctx) {
  ctx.save();
  ctx.fillStyle = '#0c1424';
  ctx.fillRect(0, 0, VIEW.width, 66);
  const towers = [90, 400, 880, 1190];
  for (const x of towers) {
    ctx.strokeStyle = '#2c3e5e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x, 18);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x - 22, 6, 44, 12);
    ctx.fillStyle = 'rgba(255, 233, 168, 0.12)';
    ctx.beginPath();
    ctx.moveTo(x - 20, 18);
    ctx.lineTo(x + 20, 18);
    ctx.lineTo(x + 130, 128);
    ctx.lineTo(x - 130, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCrowd(ctx, excitement, time) {
  ctx.save();
  // Stand base.
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(0, 66, VIEW.width, 62);
  ctx.fillStyle = '#26385c';
  ctx.fillRect(0, 66, VIEW.width, 4);
  for (const dot of crowdDots) {
    const jump = excitement > 0.05
      ? Math.abs(Math.sin(time * dot.speed + dot.phase)) * 14 * excitement
      : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch are drawn by
  // drawBoards, after the pitch, so they sit on top of the touchline.
  ctx.restore();
}

export function drawBoards(ctx) {
  const boards = [
    ['#d63a2f', '#ffffff', 'KIJANG COLA'],
    ['#f2c14e', '#222222', 'LIGA KAMPUNG'],
    ['#2b6fd6', '#ffffff', 'RIMBA SPORT'],
    ['#7fb069', '#10240f', 'MERAPI MILK'],
    ['#f15bb5', '#ffffff', 'KAMPUNG FM 98.2'],
  ];
  const bw = VIEW.width / boards.length;
  ctx.save();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  boards.forEach(([bg, fg, text], i) => {
    ctx.fillStyle = bg;
    ctx.fillRect(i * bw + 2, PITCH.top - 16, bw - 4, 14);
    ctx.fillStyle = fg;
    ctx.fillText(text, i * bw + bw / 2, PITCH.top - 9);
  });
  ctx.restore();
}

function drawPitch(ctx) {
  const { left, right, top, bottom } = PITCH;
  ctx.save();
  // Grass with mowing stripes.
  const stripes = 12;
  const stripeW = (right - left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a46';
    ctx.fillRect(left + i * stripeW, top, stripeW + 1, bottom - top);
  }
  // Surround.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, top);
  ctx.lineTo(PITCH_CENTER_X, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [-1, 1]) {
    const x0 = side === -1 ? left : right;
    const dir = side === -1 ? 1 : -1;
    ctx.strokeRect(x0, PITCH_CENTER_Y - 118, dir * 150, 236);
    ctx.strokeRect(x0, PITCH_CENTER_Y - 62, dir * 62, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, PITCH_CENTER_Y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, PITCH_CENTER_Y, 58, side === -1 ? -0.9 : Math.PI - 0.9, side === -1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [left, top, 0], [right, top, Math.PI / 2],
    [right, bottom, Math.PI], [left, bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();
  drawGoals(ctx);
}

function drawGoals(ctx) {
  ctx.save();
  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.left : PITCH.right;
    const out = side === -1 ? -GOAL.depth : GOAL.depth;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + out), GOAL_CENTER_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = GOAL_CENTER_Y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + out, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      const x = gx + (out * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, GOAL_CENTER_Y - GOAL.halfHeight);
      ctx.lineTo(x, GOAL_CENTER_Y + GOAL.halfHeight);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_CENTER_Y - GOAL.halfHeight);
    ctx.lineTo(gx, GOAL_CENTER_Y + GOAL.halfHeight);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, GOAL_CENTER_Y - GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.arc(gx, GOAL_CENTER_Y + GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBall(ctx, ball) {
  const shadowScale = Math.max(0.45, 1 - ball.z / 320);
  ctx.save();
  // Shadow stays on the grass; the ball rises above it on a shot.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 11 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.4, by + Math.sin(a) * 6.4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPlayers(ctx, home, away, controlled, ball) {
  for (const p of [...away, ...home]) {
    drawPlayer(ctx, p, p === controlled, ball);
  }
}

function drawPlayer(ctx, p, isControlled, ball) {
  ctx.save();
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring so the eye finds its own man at once.
  if (isControlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 7, p.y - 40);
    ctx.lineTo(p.x + 7, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt: a circle in the team colour with a white ring and number.
  ctx.fillStyle = p.teamDef.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.teamDef.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Keeper wears a bright jersey so the two keepers stand apart.
  if (p.role === 'GK') {
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.stroke();
  }
  ctx.fillStyle = p.role === 'GK' ? '#222222' : '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 44;
    const ratio = p.stamina / 100;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + 22, w, 6);
    ctx.fillStyle = ratio > 0.25 ? '#7ee787' : '#ff7b72';
    ctx.fillRect(p.x - w / 2 + 1, p.y + 23, (w - 2) * ratio, 4);
  }
  ctx.restore();
}

export function drawScoreboard(ctx, state) {
  const { home, away, clockSeconds, phase } = state;
  const cx = VIEW.width / 2;
  const w = 560;
  const h = 52;
  const y = 8;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 22, 0.88)';
  roundRect(ctx, cx - w / 2, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - w / 2, y, w, h, 10);
  ctx.stroke();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  // Home (red) on the left, away (blue) on the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a7a';
  ctx.fillText('KIJANG JAKARTA', cx - 78, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8ab8ff';
  ctx.fillText('RIMBA BANDUNG', cx + 78, y + h / 2);
  // Score in the middle, clock beneath it.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${home.score} — ${away.score}`, cx, y + 17);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = phase === 'fulltime' ? '#ffd166' : '#c9d4e6';
  ctx.fillText(formatClock(clockSeconds), cx, y + 40);
  ctx.restore();
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function drawBanner(ctx, text, subtext, color = '#ffe14d') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.width / 2, VIEW.height / 2 - 30);
  if (subtext) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(subtext, VIEW.width / 2, VIEW.height / 2 + 26);
  }
  ctx.restore();
}

export function drawHintStrip(ctx, muted) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
  ctx.fillRect(0, VIEW.height - 34, VIEW.width, 34);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#dbe4f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / Arrows — move   •   SHIFT — sprint (stamina)   •   X / Click — pass   •   SPACE — shoot   •   Z — tackle   •   P — pause   •   M — sound ' + (muted ? '(muted)' : '(on)'),
    VIEW.width / 2,
    VIEW.height - 17,
  );
  ctx.restore();
}

export function drawTitleScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('LIGA KAMPUNG CUP', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('Kijang Jakarta', VIEW.width / 2, 220);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4e6';
  ctx.fillText('vs', VIEW.width / 2, 262);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('Rimba Bandung', VIEW.width / 2, 318);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#dbe4f0';
  ctx.fillText('Five-a-side under the lights. Three minutes. One cup.', VIEW.width / 2, 372);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#7ee787';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 430);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#9fb0c8';
  ctx.fillText('You are Kijang Jakarta (red), attacking the right-hand goal.', VIEW.width / 2, 478);
  ctx.fillText('Pass with X or a click, shoot with SPACE, tackle with Z, sprint with SHIFT.', VIEW.width / 2, 506);
  ctx.restore();
}

export function drawFullTimeScreen(ctx, state) {
  const { home, away } = state;
  let headline;
  let color = '#ffe14d';
  if (home.score > away.score) {
    headline = 'KIJANG JAKARTA WIN THE CUP!';
  } else if (home.score < away.score) {
    headline = 'RIMBA BANDUNG TAKE IT — REMATCH?';
    color = '#8ab8ff';
  } else {
    headline = 'DEAD LEVEL — SHARED GLORY';
  }
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${home.score} — ${away.score}`, VIEW.width / 2, 268);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(headline, VIEW.width / 2, 330);
  ctx.fillStyle = '#dbe4f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press R to play again, or ENTER for a rematch.', VIEW.width / 2, 392);
  ctx.restore();
}

export function drawPauseScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBanner(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
