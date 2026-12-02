// Keyboard and mouse for the garden: WASD/arrows walk, Space works the nearest bed, 1-6 pick
// a seed, Enter ends the day, H sells the harvest, P pauses, M mutes. A click works the bed
// under the pointer (or a sidebar button). Coordinates arrive in logical 1280x720 space.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas, toLogical) {
  const keys = new Set();
  let actions = 0;
  let interactHeld = false;
  let click = null; // {x, y} in logical space, consumed once
  let mouse = { x: -1, y: -1 };

  function keyCode(event) {
    return event.code;
  }

  function onKeyDown(event) {
    const code = keyCode(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space') actions |= ACTION_CONFIRM;
    if (code === 'Space') interactHeld = true;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'Enter') actions |= ACTION_END_DAY;
    if (code === 'KeyH') actions |= ACTION_SELL;
    if (code === 'KeyM') actions |= ACTION_MUTE;
    if (code === 'Digit1') actions |= 32;
    if (code === 'Digit2') actions |= 64;
    if (code === 'Digit3') actions |= 128;
    if (code === 'Digit4') actions |= 256;
    if (code === 'Digit5') actions |= 512;
    if (code === 'Digit6') actions |= 1024;
  }

  function onKeyUp(event) {
    keys.delete(keyCode(event));
    if (keyCode(event) === 'Space') interactHeld = false;
  }

  function onPointerDown(event) {
    const point = toLogical(event.clientX, event.clientY);
    click = point;
    mouse = point;
  }

  function onPointerMove(event) {
    mouse = toLogical(event.clientX, event.clientY);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  function takeInteract() {
    const held = interactHeld;
    interactHeld = false;
    return held;
  }

  return { direction, takeActions, takeClick, takeInteract, mouse: () => mouse };
}
