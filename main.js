// Shadow Duet: one room, two players with their own camera, two halves, one shadow puzzle.
import * as THREE from "three";
import { readLeftStick, justPressed, BUTTON } from "./input.js";
import { rotate, offAngle, isSolved, scramble } from "./puzzle.js";
import { buildCells } from "./shape.js";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16181f);

/* ================= ROOM ================= */
const ROOM_WIDTH = 25; // side to side (x)
const ROOM_DEPTH = 40; // front to back (z)

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH),
  new THREE.MeshStandardMaterial({ color: 0x2a2d38, roughness: 1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Grid with one line per unit, to judge movement speed. Built by hand because
// THREE.GridHelper can only be square. Lifted a hair so it doesn't flicker into the floor.
const gridPoints = [];
for (let x = -ROOM_WIDTH / 2; x <= ROOM_WIDTH / 2; x++)
  gridPoints.push(new THREE.Vector3(x, 0.01, -ROOM_DEPTH / 2), new THREE.Vector3(x, 0.01, ROOM_DEPTH / 2));
for (let z = -ROOM_DEPTH / 2; z <= ROOM_DEPTH / 2; z++)
  gridPoints.push(new THREE.Vector3(-ROOM_WIDTH / 2, 0.01, z), new THREE.Vector3(ROOM_WIDTH / 2, 0.01, z));
scene.add(new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints(gridPoints),
  new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.15 }),
));

// Colours and wall height from Two Sides
const WARM = 0xffa66b;
const COOL = 0x7fb0ff;
const WALL_HEIGHT = 9;
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xedeae4, roughness: 1 });
const makeWall = (x, z, rotY, length) => {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(length, WALL_HEIGHT), wallMaterial);
  wall.position.set(x, WALL_HEIGHT / 2, z);
  wall.rotation.y = rotY;
  wall.receiveShadow = true;
  scene.add(wall);
};
// Front and sides: [x, z, rotation around y, length]
makeWall(0, ROOM_DEPTH / 2, Math.PI, ROOM_WIDTH);
makeWall(-ROOM_WIDTH / 2, 0, Math.PI / 2, ROOM_DEPTH);
makeWall(ROOM_WIDTH / 2, 0, -Math.PI / 2, ROOM_DEPTH);
// The back is the Two Sides corner: two walls at 45 degrees that meet in the middle
const BACK_Z = -ROOM_DEPTH / 2;
const WING_LENGTH = ROOM_WIDTH / Math.SQRT2;
makeWall(-ROOM_WIDTH / 4, BACK_Z + ROOM_WIDTH / 4, Math.PI / 4, WING_LENGTH);
makeWall(ROOM_WIDTH / 4, BACK_Z + ROOM_WIDTH / 4, -Math.PI / 4, WING_LENGTH);

// Lights as in Two Sides: warm onto the left wall, cool onto the right wall.
// Each runs parallel to the other wall, so it casts its shadow on its own wall only.
const PEDESTAL_Z = BACK_Z + 7;
scene.add(new THREE.HemisphereLight(0xffffff, 0x20222c, 0.35));
const makeLight = (color, side) => {
  const light = new THREE.DirectionalLight(color, 2.6);
  light.target.position.set(0, 3.4, PEDESTAL_Z);
  const reach = 16 / Math.SQRT2;
  light.position.set(side * reach, 3.4, PEDESTAL_Z + reach);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  const cam = light.shadow.camera;
  cam.left = cam.bottom = -7;
  cam.right = cam.top = 7;
  cam.near = 1;
  cam.far = 40;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;
  scene.add(light, light.target);
};
makeLight(WARM, 1); // from the front right
makeLight(COOL, -1); // from the front left

/* ================= PLAYERS ================= */
// Placeholder capsule per player, until the glTF characters arrive.
const makePlayer = (color, x, z) => {
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.4, 1, 4, 12),
    new THREE.MeshStandardMaterial({ color }),
  );
  body.position.set(x, 0.9, z);
  scene.add(body);
  return body;
};
// Each player starts in their own half of the room (P1 left, P2 right)
const players = [makePlayer(WARM, -5, 14), makePlayer(COOL, 5, 14)];

/* ================= MOVEMENT ================= */
const SPEED = 4; // units per second at full stick
// Keep the capsule inside the walls: half the room minus the capsule radius
const LIMIT_X = ROOM_WIDTH / 2 - 0.4;
const LIMIT_Z = ROOM_DEPTH / 2 - 0.4;

const SPRINT = 1.8; // speed multiplier while sprinting
const sprinting = [false, false]; // per player, flipped by clicking L3
// Last direction each player walked in (length 1). Starts facing the back wall.
const facing = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)];

const movePlayer = (player, index, dt) => {
  if (justPressed(index, BUTTON.L3)) sprinting[index] = !sprinting[index];
  const speed = sprinting[index] ? SPEED * SPRINT : SPEED;
  const stick = readLeftStick(index);
  // The camera looks along -z, so stick up (negative y) walks away from the camera
  player.position.x += stick.x * speed * dt;
  player.position.z += stick.y * speed * dt;
  if (stick.x || stick.y) facing[index].set(stick.x, 0, stick.y).normalize();
  blockByPedestal(player);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -LIMIT_X, LIMIT_X);
  player.position.z = THREE.MathUtils.clamp(player.position.z, minZ(player.position.x), LIMIT_Z);
  jump(player, index, dt);
};

// How far back you can go at this x: the corner walls come forward towards the sides
const minZ = (x) => BACK_Z + Math.abs(x) + 0.6;

/* ================= JUMP ================= */
const GROUND_Y = 0.9; // capsule centre height when standing on the floor
const JUMP_SPEED = 6; // upward speed at take-off
const GRAVITY = 18; // pulls down every second. Jump height = JUMP_SPEED² / (2 × GRAVITY) = 1 unit
const velocityY = [0, 0]; // vertical speed per player

const jump = (player, index, dt) => {
  const onGround = player.position.y <= GROUND_Y;
  // Only jump from the floor, so you can't jump again in mid-air
  if (onGround && justPressed(index, BUTTON.CROSS)) velocityY[index] = JUMP_SPEED;
  velocityY[index] -= GRAVITY * dt;
  player.position.y += velocityY[index] * dt;
  // Landed: stand on the floor and stop falling
  if (player.position.y <= GROUND_Y) {
    player.position.y = GROUND_Y;
    velocityY[index] = 0;
  }
};

/* ================= PEDESTAL ================= */
// The meeting point at the far end of the room, where both halves become one object
const PEDESTAL_RADIUS = 1.2;
const PEDESTAL_HEIGHT = 1;
const PLACE_RANGE = 2.6; // how close (to the pedestal centre) a player must be to place a half
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(PEDESTAL_RADIUS, PEDESTAL_RADIUS, PEDESTAL_HEIGHT, 32),
  new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.9 }),
);
pedestal.position.set(0, PEDESTAL_HEIGHT / 2, PEDESTAL_Z);
pedestal.receiveShadow = true;
scene.add(pedestal);

// Placed halves go into this group. The shadow puzzle will rotate the group as one object.
const BLOCK = 0.23; // size of one block of the object
const HALF_HEIGHT = (7 * BLOCK) / 2; // the object is 7 blocks high
const merged = new THREE.Group();
merged.position.set(0, PEDESTAL_HEIGHT + HALF_HEIGHT, pedestal.position.z);
scene.add(merged);

const distanceOnFloor = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);

// Simple round collision: if a player is inside the pedestal, push them straight back out
const blockByPedestal = (player) => {
  const minDistance = PEDESTAL_RADIUS + 0.4; // pedestal radius + capsule radius
  const dist = distanceOnFloor(player, pedestal);
  if (dist >= minDistance || dist === 0) return;
  const push = minDistance / dist;
  player.position.x = pedestal.position.x + (player.position.x - pedestal.position.x) * push;
  player.position.z = pedestal.position.z + (player.position.z - pedestal.position.z) * push;
};

/* ================= HALVES ================= */
// The object casts a 7 on the left wall and a 3 on the right wall. It is cut into two halves.
// halves[0] belongs to P1, halves[1] to P2. Each player can only pick up their own half.
const PICKUP_RANGE = 1.5; // how close (on the floor) a player must be to pick up
const cells = buildCells("7", "3");
const blockGeometry = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
const blockMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.65 });

const makeHalf = (index, x, z) => {
  const own = cells.filter((cell) => cell.half === index);
  // One mesh with many copies is much faster than separate cubes
  const blocks = new THREE.InstancedMesh(blockGeometry, blockMaterial, own.length);
  const matrix = new THREE.Matrix4();
  own.forEach((cell, n) => blocks.setMatrixAt(n, matrix.makeTranslation(cell.x * BLOCK, cell.y * BLOCK, cell.z * BLOCK)));
  // Turned 45 degrees so the unrotated object lines up with the two angled walls
  blocks.rotation.y = -Math.PI / 4;
  blocks.castShadow = true;

  // Centre the blocks on the half's own position, and remember where that centre
  // sits inside the whole object, so the two halves fit together exactly
  const centre = new THREE.Box3().setFromObject(blocks).getCenter(new THREE.Vector3());
  centre.y = 0;
  blocks.position.sub(centre);
  const half = new THREE.Group();
  half.add(blocks);
  half.userData.placeInObject = centre;
  half.position.set(x, HALF_HEIGHT, z);
  scene.add(half);
  return half;
};
const halves = [makeHalf(0, -9, 6), makeHalf(1, 9, 6)];
const carrying = [false, false];
const placed = [false, false]; // true once a half is on the pedestal, where it stays

const DROP_DISTANCE = 1; // put the half down this far in front of the player

// Button icons for the prompts (Kenney Input Prompts, CC0). All PS5 icons are in assets/prompts/playstation.
const ICON_DIR = "assets/prompts/playstation/";
const ICON = {
  // White button with the shape cut out, so the dark prompt box shows through as a dark shape (like the white PS5 pad)
  SQUARE: ICON_DIR + "playstation_button_square.svg",
  CIRCLE: ICON_DIR + "playstation_button_circle.svg",
};

// Square picks up your half when close. While carrying, it places the half on the
// pedestal if you are next to it, and otherwise puts it down on the floor.
// Returns the prompt for this player ({ icon, label }), or null when there is nothing to do.
const handleHalf = (player, index) => {
  const half = halves[index];
  const pressed = justPressed(index, BUTTON.SQUARE);

  if (placed[index]) return null;

  if (carrying[index]) {
    if (distanceOnFloor(player, pedestal) <= PLACE_RANGE) {
      if (!pressed) return { icon: ICON.SQUARE, label: "Place" };
      // Each half slots into its own spot, so together they form the object
      merged.add(half);
      half.position.copy(half.userData.placeInObject);
      carrying[index] = false;
      placed[index] = true;
      return null;
    }
    if (pressed) {
      // Back into the room, on the floor, a step in the direction the player last walked
      scene.add(half);
      const x = player.position.x + facing[index].x * DROP_DISTANCE;
      const z = player.position.z + facing[index].z * DROP_DISTANCE;
      half.position.set(
        THREE.MathUtils.clamp(x, -LIMIT_X, LIMIT_X),
        HALF_HEIGHT,
        THREE.MathUtils.clamp(z, minZ(x), LIMIT_Z),
      );
      carrying[index] = false;
      return null;
    }
    return { icon: ICON.SQUARE, label: "Put down" };
  }

  // Distance on the floor only, so jumping doesn't matter
  if (distanceOnFloor(half, player) > PICKUP_RANGE) return null;
  if (pressed) {
    // Make the half a child of the player, so it moves along. It floats above the head.
    player.add(half);
    half.position.set(0, 0.9 + HALF_HEIGHT, 0);
    carrying[index] = true;
    return { icon: ICON.SQUARE, label: "Put down" };
  }
  return { icon: ICON.SQUARE, label: "Pick up" };
};

/* ================= SHADOW PUZZLE ================= */
// phase: "collect" -> "rising" -> "play" -> "snapping" -> "solved"
let phase = "collect";
let rotation = [0, 0, 0, 1]; // the object's rotation, see puzzle.js
let startRotation = rotation;
let riseTime = 0;
const RISE_SECONDS = 2.5;
const FLOAT_Y = 3.4;
const TURN_SPEED = 0.9; // radians per second at full stick
const START_Y = merged.position.y;

// Each player's mechanism: a station on the floor and a ring around the object, in their colour.
// The ring shows which way that player can turn it.
const atStation = [false, false];
const mechanisms = [WARM, COOL].map((color, i) => {
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 });
  const station = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 32), material);
  disc.position.y = 0.05;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 12), material);
  post.position.set(0, 0.45, -0.8);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), material);
  knob.position.set(0, 0.95, -0.8);
  station.add(disc, post, knob);
  station.position.set(i === 0 ? -3.5 : 3.5, 0, PEDESTAL_Z + 3);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.04, 8, 96), new THREE.MeshBasicMaterial({ color }));
  ring.position.set(0, FLOAT_Y, PEDESTAL_Z);
  // P1 tilts (upright ring, front to back), P2 spins (flat ring)
  if (i === 0) ring.rotation.y = Math.PI / 2;
  else ring.rotation.x = Math.PI / 2;

  station.visible = ring.visible = false;
  scene.add(station, ring);
  return { station, ring };
});

const updatePuzzle = (dt) => {
  if (phase === "collect" && placed[0] && placed[1]) {
    phase = "rising";
    startRotation = scramble();
  }
  if (phase === "rising") {
    // Float up off the pedestal, grow, and turn into the scrambled position
    riseTime += dt;
    const t = THREE.MathUtils.smoothstep(riseTime / RISE_SECONDS, 0, 1);
    merged.position.y = THREE.MathUtils.lerp(START_Y, FLOAT_Y, t);
    merged.scale.setScalar(1 + t);
    merged.quaternion.identity().slerp(new THREE.Quaternion(...startRotation), t);
    if (riseTime >= RISE_SECONDS) {
      phase = "play";
      rotation = startRotation;
      mechanisms.forEach(({ station, ring }) => (station.visible = ring.visible = true));
    }
    return;
  }
  if (phase === "play") {
    // Split controls: P1 only tilts (stick up/down), P2 only spins (stick left/right)
    if (atStation[0]) rotation = rotate(rotation, "x", readLeftStick(0).y * TURN_SPEED * dt);
    if (atStation[1]) rotation = rotate(rotation, "y", readLeftStick(1).x * TURN_SPEED * dt);
    merged.quaternion.set(...rotation);
    if (isSolved(rotation)) phase = "snapping";
  }
  if (phase === "snapping") {
    // Glide into the solved position, as in Two Sides
    merged.quaternion.slerp(new THREE.Quaternion(), 1 - Math.exp(-dt * 6));
    if (offAngle(merged.quaternion.toArray()) < 0.002) {
      merged.quaternion.identity();
      phase = "solved";
      mechanisms.forEach(({ ring }) => (ring.visible = false));
    }
  }
};

// Alignment meter, same percentage and hints as Two Sides
const meter = document.getElementById("meter");
const meterValue = document.getElementById("meterValue");
const meterFill = document.getElementById("meterFill");
const meterHint = document.getElementById("meterHint");
const updateMeter = () => {
  meter.hidden = phase === "collect" || phase === "rising";
  if (meter.hidden) return;
  const off = offAngle(merged.quaternion.toArray());
  const percent = Math.round((1 - off / Math.PI) * 100) + "%";
  meterValue.textContent = percent;
  meterFill.style.width = percent;
  if (phase !== "play") meterHint.textContent = "Lined up.";
  else if (off < THREE.MathUtils.degToRad(30)) meterHint.textContent = "Almost there...";
  else meterHint.textContent = "Turn it together.";
};

// Square steps onto your own station, Circle steps off. Returns this player's prompt.
const handleStation = (player, index) => {
  const { station } = mechanisms[index];
  const use = justPressed(index, BUTTON.SQUARE);
  const leave = justPressed(index, BUTTON.CIRCLE);

  if (atStation[index]) {
    if (leave) atStation[index] = false;
    const how = index === 0 ? "stick up/down tilts" : "stick left/right spins";
    return { icon: ICON.CIRCLE, label: phase === "solved" ? "Both sides are true. Step away" : `Step away · ${how}` };
  }
  if (phase === "solved" || distanceOnFloor(player, station) > 1.2) return null;
  if (use) {
    atStation[index] = true;
    player.position.set(station.position.x, GROUND_Y, station.position.z);
    velocityY[index] = 0;
  }
  return { icon: ICON.SQUARE, label: "Use" };
};

/* ================= CAMERAS ================= */
// One camera per player. It sits behind and above, looking at its player.
const cameras = players.map(() => new THREE.PerspectiveCamera(50, 1, 0.1, 100));
const CAM_OFFSET = new THREE.Vector3(0, 5, 7);

// The camera follows only on the floor (x and z). If it also followed the jump,
// the whole room would drop instead of the player rising, and the jump would be invisible.
const TRANSITION_SECONDS = 1;
const stationBlend = [0, 0]; // per player: 0 = following the player, 1 = puzzle view
let sharedBlend = 0; // 0 = split screen, 1 = one shared view
const divider = document.getElementById("divider");

// Move a 0..1 value towards its goal at a fixed pace, so a switch takes TRANSITION_SECONDS
const approach = (value, goal, dt) =>
  goal ? Math.min(1, value + dt / TRANSITION_SECONDS) : Math.max(0, value - dt / TRANSITION_SECONDS);
const smooth = (t) => THREE.MathUtils.smoothstep(t, 0, 1); // gentle start and stop

// Pulled-back views, wide enough to see both walls and the object
const puzzleViews = [-2, 2].map((x) => new THREE.Vector3(x, 6, PEDESTAL_Z + 15));
const sharedView = new THREE.Vector3(0, 6, PEDESTAL_Z + 15);
const puzzleTarget = new THREE.Vector3(0, 3, PEDESTAL_Z - 2);

const lookTarget = new THREE.Vector3();
const placeCamera = (camera, index) => {
  const player = players[index];
  lookTarget.set(player.position.x, GROUND_Y, player.position.z);
  camera.position.copy(lookTarget).add(CAM_OFFSET);
  // follow view -> own puzzle view -> shared view
  const own = smooth(stationBlend[index]);
  const shared = smooth(sharedBlend);
  camera.position.lerp(puzzleViews[index], own).lerp(sharedView, shared);
  lookTarget.lerp(puzzleTarget, own).lerp(puzzleTarget, shared);
  camera.lookAt(lookTarget);
};

// Each player's half of the screen is a window onto a full-width picture. In split screen the
// window shows the middle of that picture. Shared, P1 shows its left part and P2 its right part,
// from the same spot, so the two halves join into one image without a cut.
const renderView = (camera, index, width, height) => {
  const left = (width / 2) * index;
  const windowX = THREE.MathUtils.lerp(width / 4, left, smooth(sharedBlend));
  camera.aspect = width / height;
  camera.setViewOffset(width, height, windowX, 0, width / 2, height);
  renderer.setViewport(left, 0, width / 2, height);
  renderer.setScissor(left, 0, width / 2, height);
  renderer.render(scene, camera);
};

/* ================= RENDER LOOP ================= */
const clock = new THREE.Clock();
// One prompt per player, shown at the bottom of that player's half of the screen
const prompts = [document.getElementById("prompt-p1"), document.getElementById("prompt-p2")];

// Show { icon, label } in a prompt box, or hide it when prompt is null
const showPrompt = (box, prompt) => {
  box.hidden = !prompt;
  if (!prompt) return;
  const img = box.querySelector("img");
  // Only swap the image when it changes, so the browser doesn't reload it every frame
  if (img.getAttribute("src") !== prompt.icon) img.src = prompt.icon;
  box.querySelector("span").textContent = prompt.label;
};

const render = () => {
  const dt = clock.getDelta();
  players.forEach((player, i) => {
    if (!atStation[i]) movePlayer(player, i, dt); // players stand still while solving
    const puzzleOn = phase === "play" || phase === "snapping" || phase === "solved";
    showPrompt(prompts[i], puzzleOn ? handleStation(player, i) : handleHalf(player, i));
  });
  updatePuzzle(dt);
  updateMeter();

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  renderer.setScissorTest(true);

  sharedBlend = approach(sharedBlend, atStation[0] && atStation[1], dt);
  divider.style.opacity = 1 - smooth(sharedBlend);
  cameras.forEach((camera, i) => {
    stationBlend[i] = approach(stationBlend[i], atStation[i], dt);
    placeCamera(camera, i);
    renderView(camera, i, w, h);
  });
  requestAnimationFrame(render);
};
requestAnimationFrame(render);
