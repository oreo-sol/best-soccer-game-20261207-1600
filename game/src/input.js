// Keyboard and mouse state for Liga Kampung Cup.
// One clear job: remember what the player is pressing, and hand the game a
// clean snapshot each frame. No game logic lives here.

// Keys the game listens to, so the page never scrolls while playing.
const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space', 'KeyX', 'KeyZ', 'ShiftLeft', 'ShiftRight',
  'KeyP', 'KeyR', 'KeyM', 'Enter',
]);

const held = new Set();
const pressed = new Set();
const mouse = { x: 0, y: 0, inside: false };
const clicks = [];

function keyName(event) {
  return event.code;
}

export function installInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (!GAME_KEYS.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
      shift: event.shiftKey,
    });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function isHeld(code) {
  return held.has(code);
}

export function wasPressed(code) {
  return pressed.has(code);
}

export function moveVector() {
  let x = 0;
  let y = 0;
  if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
  if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
  if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
  if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function mousePosition() {
  return { x: mouse.x, y: mouse.y, inside: mouse.inside };
}

// Take and clear the clicks queued since the last frame.
export function takeClicks() {
  if (clicks.length === 0) return [];
  const taken = clicks.slice();
  clicks.length = 0;
  return taken;
}

// Take and clear the fresh key presses queued since the last frame.
export function takePresses() {
  if (pressed.size === 0) return [];
  const taken = [...pressed];
  pressed.clear();
  return taken;
}
