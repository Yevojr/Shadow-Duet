// Shadow Duet: scaffold. One room, two placeholder players, two cameras side by side.
import * as THREE from "three";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16181f);

/* ================= ROOM ================= */
const ROOM = 20; // room is ROOM x ROOM units

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x2a2d38, roughness: 1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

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
// Placeholder capsule per player. Real movement comes next.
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

/* ================= CAMERAS ================= */
// One camera per player. It sits behind and above, looking at its player.
const cameras = players.map(() => new THREE.PerspectiveCamera(50, 1, 0.1, 100));
const CAM_OFFSET = new THREE.Vector3(0, 5, 7);

const followPlayer = (camera, player) => {
  camera.position.copy(player.position).add(CAM_OFFSET);
  camera.lookAt(player.position);
};

/* ================= RENDER LOOP ================= */
const render = () => {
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
