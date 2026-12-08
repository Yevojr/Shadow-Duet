// Gamepad input. Plain JS, no Three.js, so it survives an engine switch.
// Uses the browser Gamepad API. A PS5 controller uses the "standard" mapping in Chrome and Edge:
// axes[0] = left stick x, axes[1] = left stick y (up is negative).

const DEADZONE = 0.15; // sticks never rest at exactly 0, so ignore small values

const applyDeadzone = (value) => (Math.abs(value) < DEADZONE ? 0 : value);

// The stick of player 0 or 1, as { x, y }. Returns { x: 0, y: 0 } when that pad is not connected.
// Pads are handed out in the order they were connected: first pad = P1, second pad = P2.
const getPad = (playerIndex) =>
  navigator.getGamepads().filter(Boolean)[playerIndex]; // the list can have empty slots

export const readLeftStick = (playerIndex) => {
  const pad = getPad(playerIndex);
  if (!pad) return { x: 0, y: 0 };
  return { x: applyDeadzone(pad.axes[0]), y: applyDeadzone(pad.axes[1]) };
};

// Button numbers in the standard mapping
export const BUTTON = { CROSS: 0, CIRCLE: 1, SQUARE: 2, L3: 10 };

// Remembers which buttons were down last frame, per player, so we can spot a new press
const wasDown = [{}, {}];

// True only on the frame the button goes down, not while it is held.
// Call it once per frame per button, or a press can be missed.
export const justPressed = (playerIndex, button) => {
  const pad = getPad(playerIndex);
  const down = Boolean(pad && pad.buttons[button]?.pressed);
  const pressed = down && !wasDown[playerIndex][button];
  wasDown[playerIndex][button] = down;
  return pressed;
};
