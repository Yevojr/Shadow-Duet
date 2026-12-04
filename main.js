// Shadow Duet: scaffold. One room, two placeholder players, two cameras side by side.
import * as THREE from "three";
import { readLeftStick, justPressed, BUTTON } from "./input.js";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16181f);

/* ================= ROOM ================= */
const ROOM = 25; // room is ROOM x ROOM units

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x2a2d38, roughness: 1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Grid with one line per unit, to judge movement speed. Lifted a hair so it doesn't flicker into the floor.
const grid = new THREE.GridHelper(ROOM, ROOM, 0xffffff, 0xffffff);
grid.material.transparent = true;
grid.material.opacity = 0.15;
grid.position.y = 0.01;
scene.add(grid);

// Four walls: [x, z, rotation around y]
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xedeae4, roughness: 1 });
[
  [0, -ROOM / 2, 0],
  [0, ROOM / 2, Math.PI],
  [-ROOM / 2, 0, Math.PI / 2],
  [ROOM / 2, 0, -Math.PI / 2],
].forEach(([x, z, rotY]) => {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 6), wallMaterial);
  wall.position.set(x, 3, z);
  wall.rotation.y = rotY;
  wall.receiveShadow = true;
  scene.add(wall);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x20222c, 0.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(6, 12, 4);
sun.castShadow = true;
sun.shadow.camera.left = sun.shadow.camera.bottom = -ROOM / 2;
sun.shadow.camera.right = sun.shadow.camera.top = ROOM / 2;
scene.add(sun);

/* ================= PLAYERS ================= */
// Placeholder capsule per player, until the glTF characters arrive.
const makePlayer = (color, x, z) => {
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.4, 1, 4, 12),
    new THREE.MeshStandardMaterial({ color }),
  );
  body.position.set(x, 0.9, z);
  body.castShadow = true;
  scene.add(body);
  return body;
};
// Each player starts in their own half of the room (P1 left, P2 right)
const players = [makePlayer(0xffa66b, -5, 0), makePlayer(0x7fb0ff, 5, 0)];

/* ================= MOVEMENT ================= */
const SPEED = 4; // units per second at full stick
// Keep the capsule inside the walls: half the room minus the capsule radius
const LIMIT = ROOM / 2 - 0.4;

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
  player.position.x = THREE.MathUtils.clamp(player.position.x, -LIMIT, LIMIT);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -LIMIT, LIMIT);
  jump(player, index, dt);
};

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

/* ================= HALVES ================= */
// Placeholder: one block per player, in the back corner of that player's section.
// halves[0] belongs to P1, halves[1] to P2. Each player can only pick up their own half.
const PICKUP_RANGE = 1.5; // how close (on the floor) a player must be to pick up
const makeHalf = (x, z) => {
  const half = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.8, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.65 }),
  );
  half.position.set(x, 0.4, z);
  half.castShadow = true;
  scene.add(half);
  return half;
};
const halves = [makeHalf(-9, -9), makeHalf(9, -9)];
const carrying = [false, false];

const DROP_DISTANCE = 1; // put the half down this far in front of the player

// Button icons for the prompts (Kenney Input Prompts, CC0). All PS5 icons are in assets/prompts/playstation.
const ICON_DIR = "assets/prompts/playstation/";
const ICON = {
  SQUARE: ICON_DIR + "playstation_button_color_square.svg",
};

// Square picks up your half when close, and puts it down again when carrying.
// Returns the prompt for this player ({ icon, label }), or null when there is nothing to do.
const handleHalf = (player, index) => {
  const half = halves[index];
  const pressed = justPressed(index, BUTTON.SQUARE);

  if (carrying[index]) {
    if (pressed) {
      // Back into the room, on the floor, a step in the direction the player last walked
      scene.add(half);
      const x = player.position.x + facing[index].x * DROP_DISTANCE;
      const z = player.position.z + facing[index].z * DROP_DISTANCE;
      half.position.set(
        THREE.MathUtils.clamp(x, -LIMIT, LIMIT),
        0.4,
        THREE.MathUtils.clamp(z, -LIMIT, LIMIT),
      );
      carrying[index] = false;
      return null;
    }
    return { icon: ICON.SQUARE, label: "Put down" };
  }

  // Distance on the floor only, so jumping doesn't matter
  const dist = Math.hypot(half.position.x - player.position.x, half.position.z - player.position.z);
  if (dist > PICKUP_RANGE) return null;
  if (pressed) {
    // Make the half a child of the player, so it moves along. It floats above the head.
    player.add(half);
    half.position.set(0, 1.4, 0);
    carrying[index] = true;
    return { icon: ICON.SQUARE, label: "Put down" };
  }
  return { icon: ICON.SQUARE, label: "Pick up" };
};

/* ================= CAMERAS ================= */
// One camera per player. It sits behind and above, looking at its player.
const cameras = players.map(() => new THREE.PerspectiveCamera(50, 1, 0.1, 100));
const CAM_OFFSET = new THREE.Vector3(0, 5, 7);

// The camera follows only on the floor (x and z). If it also followed the jump,
// the whole room would drop instead of the player rising, and the jump would be invisible.
const camTarget = new THREE.Vector3();
const followPlayer = (camera, player) => {
  camTarget.set(player.position.x, GROUND_Y, player.position.z);
  camera.position.copy(camTarget).add(CAM_OFFSET);
  camera.lookAt(camTarget);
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
    movePlayer(player, i, dt);
    showPrompt(prompts[i], handleHalf(player, i));
  });

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  renderer.setScissorTest(true);

  // Draw the same scene twice: left half for P1, right half for P2
  cameras.forEach((camera, i) => {
    followPlayer(camera, players[i]);
    camera.aspect = w / 2 / h;
    camera.updateProjectionMatrix();
    renderer.setViewport((w / 2) * i, 0, w / 2, h);
    renderer.setScissor((w / 2) * i, 0, w / 2, h);
    renderer.render(scene, camera);
  });
  requestAnimationFrame(render);
};
requestAnimationFrame(render);
