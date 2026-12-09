import * as THREE from 'three';

// ---------- Scena, kamera, obraz ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // niebo

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Swiatlo ----------
scene.add(new THREE.HemisphereLight(0xffffff, 0x557755, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(10, 20, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);
scene.add(sun.target);

// ---------- Ziemia ----------
const GROUND_SIZE = 120; // wielkosc mapy
const ground = new THREE.Mesh(
  new THREE.BoxGeometry(GROUND_SIZE, 1, GROUND_SIZE),
  new THREE.MeshStandardMaterial({ color: 0x4caf50 })
);
ground.position.y = -0.5;
ground.receiveShadow = true;
scene.add(ground);

// ---------- Bohater (klocek) ----------
const player = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xff3b30 })
);
player.position.set(0, 0.5, 0);
player.castShadow = true;
scene.add(player);

const SPEED = 6;       // jak szybko biega
const JUMP = 8;        // jak wysoko skacze
const GRAVITY = 20;    // jak mocno ciagnie w dol
let velocityY = 0;
let onGround = true;

// ---------- Klawiatura ----------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// ---------- Petla gry ----------
const clock = new THREE.Clock();

function update(dt) {
  let dx = 0;
  let dz = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dz -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) dz += 1;

  if (dx !== 0 || dz !== 0) {
    const len = Math.hypot(dx, dz);
    player.position.x += (dx / len) * SPEED * dt;
    player.position.z += (dz / len) * SPEED * dt;
  }

  // Nie spadamy z mapy
  const limit = GROUND_SIZE / 2 - 0.5;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -limit, limit);

  // Skok
  if (keys.has('Space') && onGround) {
    velocityY = JUMP;
    onGround = false;
  }
  velocityY -= GRAVITY * dt;
  player.position.y += velocityY * dt;
  if (player.position.y <= 0.5) {
    player.position.y = 0.5;
    velocityY = 0;
    onGround = true;
  }

  // Slonce idzie za bohaterem, zeby cien byl wszedzie
  sun.position.set(player.position.x + 10, 20, player.position.z + 8);
  sun.target.position.set(player.position.x, 0, player.position.z);

  // Kamera idzie za bohaterem
  camera.position.set(player.position.x, player.position.y + 7, player.position.z + 10);
  camera.lookAt(player.position);
}

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});
