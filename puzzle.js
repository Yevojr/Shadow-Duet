// Shadow puzzle rules. Plain JS, no Three.js, so it survives an engine switch.
// A rotation is stored as a quaternion [x, y, z, w]. [0, 0, 0, 1] means "not rotated" = solved.
// Same solve check as Two Sides: within 10 degrees of the solved position.

const SOLVE_ANGLE = (10 * Math.PI) / 180;

// A turn of `angle` radians around the world x axis (tilt) or y axis (spin)
const turn = (axis, angle) => {
  const s = Math.sin(angle / 2);
  return [axis === "x" ? s : 0, axis === "y" ? s : 0, 0, Math.cos(angle / 2)];
};

// Quaternion multiplication: first apply b, then a
const multiply = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];

// Turn the object around a world axis, as seen by the players
export const rotate = (q, axis, angle) => multiply(turn(axis, angle), q);

// How far from solved, in radians
export const offAngle = (q) => 2 * Math.acos(Math.min(1, Math.abs(q[3])));

export const isSolved = (q) => offAngle(q) < SOLVE_ANGLE;

// A start position that is clearly unsolved. Built from one tilt and one spin,
// so both players are needed to undo it: first spin it back, then tilt it back.
export const scramble = (random = Math.random) => {
  const amount = (min, max) => ((min + random() * (max - min)) * Math.PI) / 180;
  return rotate(rotate([0, 0, 0, 1], "x", amount(60, 120)), "y", amount(90, 150));
};
