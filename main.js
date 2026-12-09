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
// Robi jeden klocek w podanym kolorze
function makeBox(w, h, d, color) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color })
  );
  box.castShadow = true;
  return box;
}

// Robi reke albo noge, ktora moze sie machac (obraca sie u gory)
function makeLimb(w, h, d, color, x, y) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  const box = makeBox(w, h, d, color);
  box.position.y = -h / 2;
  pivot.add(box);
  return pivot;
}

const SKIN = 0xffcc99;   // skora
const SHIRT = 0xff3b30;  // koszulka
const PANTS = 0x2255cc;  // spodnie
const HAIR = 0x4a2f1a;   // wlosy

const player = new THREE.Group(); // stopy sa na wysokosci 0

const torso = makeBox(0.6, 0.7, 0.3, SHIRT);
torso.position.y = 1.05;
player.add(torso);

const head = makeBox(0.45, 0.45, 0.45, SKIN);
head.position.y = 1.65;
player.add(head);

const hair = makeBox(0.5, 0.15, 0.5, HAIR);
hair.position.y = 1.9;
player.add(hair);

// Czapka: daszek i wieza z klockow
const HAT_BLOCKS = 20;      // ile klockow ma czapka
const HAT_BLOCK_HEIGHT = 0.2;
const brim = makeBox(0.7, 0.06, 0.7, 0x222222);
brim.position.y = 2.0;
player.add(brim);
for (let i = 0; i < HAT_BLOCKS; i++) {
  const color = i % 2 === 0 ? 0xffd500 : 0x7b2cff; // zolty i fioletowy na zmiane
  const block = makeBox(0.4, HAT_BLOCK_HEIGHT, 0.4, color);
  block.position.y = 2.03 + HAT_BLOCK_HEIGHT / 2 + i * HAT_BLOCK_HEIGHT;
  player.add(block);
}

const eyeL = makeBox(0.08, 0.08, 0.02, 0x222222);
eyeL.position.set(-0.1, 1.7, 0.23);
player.add(eyeL);
const eyeR = makeBox(0.08, 0.08, 0.02, 0x222222);
eyeR.position.set(0.1, 1.7, 0.23);
player.add(eyeR);

const armL = makeLimb(0.2, 0.7, 0.2, SKIN, -0.4, 1.4);
const armR = makeLimb(0.2, 0.7, 0.2, SKIN, 0.4, 1.4);
const legL = makeLimb(0.25, 0.7, 0.25, PANTS, -0.15, 0.7);
const legR = makeLimb(0.25, 0.7, 0.25, PANTS, 0.15, 0.7);
player.add(armL, armR, legL, legR);

scene.add(player);

// ---------- Domki ----------
const HOUSE_COUNT = 14; // ile domkow
const HOUSE_SIZE = 4;   // szerokosc domku
const WALL_COLORS = [0xf5deb3, 0xffe082, 0xffab91, 0xb3e5fc, 0xe1bee7, 0xffffff];
const ROOF_COLORS = [0xb71c1c, 0x6d4c41, 0x37474f];
const houses = []; // srodki domkow, zeby nie dalo sie przez nie przechodzic

function makeHouse() {
  const house = new THREE.Group();

  const walls = makeBox(HOUSE_SIZE, 3, HOUSE_SIZE, WALL_COLORS[Math.floor(Math.random() * WALL_COLORS.length)]);
  walls.position.y = 1.5;
  walls.receiveShadow = true;
  house.add(walls);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(HOUSE_SIZE * 0.85, 2, 4),
    new THREE.MeshStandardMaterial({ color: ROOF_COLORS[Math.floor(Math.random() * ROOF_COLORS.length)] })
  );
  roof.position.y = 4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);

  const door = makeBox(0.9, 1.7, 0.1, 0x5d4037);
  door.position.set(0, 0.85, HOUSE_SIZE / 2);
  house.add(door);

  for (const x of [-1.2, 1.2]) {
    const windowBox = makeBox(0.8, 0.8, 0.1, 0x81d4fa);
    windowBox.position.set(x, 1.8, HOUSE_SIZE / 2);
    house.add(windowBox);
  }
  return house;
}

for (let i = 0; i < HOUSE_COUNT; i++) {
  // Szukamy wolnego miejsca: nie na srodku i nie na innym domku
  for (let attempt = 0; attempt < 50; attempt++) {
    const range = GROUND_SIZE - HOUSE_SIZE * 2;
    const x = (Math.random() - 0.5) * range;
    const z = (Math.random() - 0.5) * range;
    const farFromStart = Math.hypot(x, z) > 8;
    const farFromHouses = houses.every(h => Math.hypot(h.x - x, h.z - z) > HOUSE_SIZE * 2);
    if (farFromStart && farFromHouses) {
      const house = makeHouse();
      house.position.set(x, 0, z);
      scene.add(house);
      houses.push({ x, z });
      break;
    }
  }
}

// Wypycha postac z domku, zeby nie przechodzila przez sciany
function pushOutOfHouses(position, radius) {
  const half = HOUSE_SIZE / 2 + radius;
  for (const h of houses) {
    const dx = position.x - h.x;
    const dz = position.z - h.z;
    if (Math.abs(dx) < half && Math.abs(dz) < half) {
      if (half - Math.abs(dx) < half - Math.abs(dz)) {
        position.x = h.x + Math.sign(dx || 1) * half;
      } else {
        position.z = h.z + Math.sign(dz || 1) * half;
      }
    }
  }
}

let walkTime = 0; // do machania rekami i nogami
let swing = 0;

// ---------- Potwory ----------
const MONSTER_COUNT = 18;  // ile potworow
const MONSTER_SPEED = 2.5; // jak szybko chodza
const MONSTER_BLACK = 0x111111;
const monsters = [];

function makeMonster() {
  const m = new THREE.Group();

  const body = makeBox(0.8, 0.9, 0.45, MONSTER_BLACK);
  body.position.y = 1.25;
  m.add(body);

  const mHead = makeBox(0.6, 0.55, 0.55, MONSTER_BLACK);
  mHead.position.y = 2.0;
  m.add(mHead);

  // Swiecace czerwone oczy
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  for (const x of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), eyeMaterial);
    eye.position.set(x, 2.05, 0.29);
    m.add(eye);
  }

  const parts = {
    armL: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, -0.52, 1.7),
    armR: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, 0.52, 1.7),
    legL: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, -0.2, 0.8),
    legR: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, 0.2, 0.8),
  };
  m.add(parts.armL, parts.armR, parts.legL, parts.legR);
  m.userData.parts = parts;
  m.userData.walkTime = Math.random() * 10;
  return m;
}

for (let i = 0; i < MONSTER_COUNT; i++) {
  const monster = makeMonster();
  // Potwory zaczynaja daleko od bohatera
  const angle = Math.random() * Math.PI * 2;
  const distance = 20 + Math.random() * 30;
  monster.position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
  scene.add(monster);
  monsters.push(monster);
}

// ---------- Serca ----------
const MAX_HEARTS = 20;   // ile serc na poczatku
const HIT_DAMAGE = 2;    // ile serc zabiera potwor
const SAFE_TIME = 1.5;   // ile sekund po zlapaniu nic Ci nie grozi
let hearts = MAX_HEARTS;
let safeTimer = 0;
let gameOver = false;
const heartsElement = document.getElementById('hearts');
const gameOverElement = document.getElementById('gameover');

function showHearts() {
  heartsElement.textContent = '❤️'.repeat(hearts) + '🖤'.repeat(MAX_HEARTS - hearts);
}
showHearts();

function hitPlayer() {
  hearts = Math.max(0, hearts - HIT_DAMAGE);
  safeTimer = SAFE_TIME;
  showHearts();
  if (hearts === 0) {
    gameOver = true;
    gameOverElement.style.display = 'flex';
  }
}

window.addEventListener('keydown', (e) => {
  if (gameOver && e.code === 'Enter') location.reload();
});

function updateMonsters(dt) {
  for (const monster of monsters) {
    const toX = player.position.x - monster.position.x;
    const toZ = player.position.z - monster.position.z;
    const dist = Math.hypot(toX, toZ);

    // Potwor zlapal bohatera (mozna go przeskoczyc!)
    if (dist < 1.4 && player.position.y < 2.2 && safeTimer <= 0 && !gameOver) {
      hitPlayer();
      // Potwor odskakuje do tylu
      const away = dist > 0.001 ? 4 / dist : 0;
      monster.position.x -= toX * away;
      monster.position.z -= toZ * away;
      pushOutOfHouses(monster.position, 0.5);
      continue;
    }
    const parts = monster.userData.parts;
    let mSwing = 0;
    if (dist > 1.2) {
      // Idzie w strone bohatera
      monster.position.x += (toX / dist) * MONSTER_SPEED * dt;
      monster.position.z += (toZ / dist) * MONSTER_SPEED * dt;
      pushOutOfHouses(monster.position, 0.5);
      monster.userData.walkTime += dt * 8;
      mSwing = Math.sin(monster.userData.walkTime) * 0.6;
    }
    monster.rotation.y = Math.atan2(toX, toZ);
    parts.legL.rotation.x = mSwing;
    parts.legR.rotation.x = -mSwing;
    // Rece wyciagniete do przodu, jak u potwora
    parts.armL.rotation.x = -1.3 - mSwing * 0.3;
    parts.armR.rotation.x = -1.3 + mSwing * 0.3;
  }
}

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
  if (gameOver) return;

  // Po zlapaniu bohater chwile mruga i jest bezpieczny
  if (safeTimer > 0) {
    safeTimer -= dt;
    player.visible = safeTimer <= 0 || Math.floor(safeTimer * 10) % 2 === 0;
  }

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
    player.rotation.y = Math.atan2(dx, dz); // patrzy tam, gdzie idzie
    walkTime += dt * 12;
    swing = Math.sin(walkTime) * 0.8;
  } else {
    swing *= 0.8; // staje spokojnie
  }
  legL.rotation.x = swing;
  legR.rotation.x = -swing;
  armL.rotation.x = -swing;
  armR.rotation.x = swing;

  // Nie spadamy z mapy
  const limit = GROUND_SIZE / 2 - 0.5;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -limit, limit);
  pushOutOfHouses(player.position, 0.4);

  // Skok
  if (keys.has('Space') && onGround) {
    velocityY = JUMP;
    onGround = false;
  }
  velocityY -= GRAVITY * dt;
  player.position.y += velocityY * dt;
  if (player.position.y <= 0) {
    player.position.y = 0;
    velocityY = 0;
    onGround = true;
  }

  updateMonsters(dt);

  // Slonce idzie za bohaterem, zeby cien byl wszedzie
  sun.position.set(player.position.x + 10, 20, player.position.z + 8);
  sun.target.position.set(player.position.x, 0, player.position.z);

  // Kamera idzie za bohaterem
  camera.position.set(player.position.x, player.position.y + 8, player.position.z + 12);
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
}

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});
