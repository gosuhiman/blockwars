import * as THREE from 'three';

// ---------- Scena, kamera, obraz ----------
const scene = new THREE.Scene();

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

// ---------- Pomocnicy ----------
function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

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

// ---------- Bohater ----------
const SKIN = 0xffcc99;   // skora
const SHIRT = 0xff3b30;  // koszulka
const PANTS = 0x2255cc;  // spodnie
const HAIR = 0x4a2f1a;   // wlosy

const player = new THREE.Group(); // stopy sa na wysokosci 0
player.rotation.order = 'YXZ';    // zeby mogl sie pochylac do przodu przy plywaniu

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

const SPEED = 6;       // jak szybko biega
const JUMP = 8;        // jak wysoko skacze
const GRAVITY = 20;    // jak mocno ciagnie w dol
let velocityY = 0;
let onGround = true;
let walkTime = 0; // do machania rekami i nogami
let swing = 0;

// ---------- Swiaty (mapy) ----------
const GROUND_SIZE = 120; // wielkosc mapy
const HOUSE_SIZE = 4;    // szerokosc domku
const MONSTER_SPEED = 2.5; // jak szybko chodza potwory
const MONSTER_BLACK = 0x111111;
const MONSTER_HEARTS = 5;  // ile serc ma potwor
const BIG_MONSTER_COUNT = 3;    // ile wielkich potworow jest w kazdym swiecie
const BIG_MONSTER_HEARTS = 10;  // ile serc ma wielki potwor
const BIG_MONSTER_DAMAGE = 8;   // ile serc zabiera wielki potwor
const BIG_MONSTER_SPEED = 2;    // wielki potwor chodzi troche wolniej
const BIG_MONSTER_SIZE = 1.7;   // ile razy jest wiekszy
const BIG_MONSTER_COLOR = 0x1565c0; // niebieski
const PUNCH_DAMAGE = 2;    // ile serc zabiera Twoj cios
const PUNCH_RANGE = 3;     // jak daleko siega cios
const PUNCH_WAIT = 0.35;   // ile sekund miedzy ciosami

const WORLD_INFO = {
  wioska:   { title: 'Wioska',   sky: 0x87ceeb, ground: 0x4caf50, sign: 0xffffff, monsters: 5 },
  pustynia: { title: 'Pustynia', sky: 0xffe0a3, ground: 0xe8c872, sign: 0xffc107, monsters: 5 },
  morze:    { title: 'Morze',    sky: 0xa8e6ff, ground: 0x1e88e5, sign: 0x2196f3, monsters: 2 },
  dzungla:  { title: 'Dżungla',  sky: 0xa5d6a7, ground: 0x2e7d32, sign: 0x1b5e20, monsters: 5 },
  swiatynia: { title: 'Świątynia Śmierci', sky: 0x1a0b1f, ground: 0x3a3340, sign: 0x000000, monsters: 3 },
  boss:     { title: 'Kraina Bossa', sky: 0x2b0a00, ground: 0x3b1408, sign: 0xff3d00, monsters: 0, bossOnly: true },
};
// Oboz potworow w dzungli: tyle potworow pilnuje klucza do bossa
const CAMP = { big: 20, bomber: 30, flying: 40, normal: 50 };
const CAMP_X = 34;         // gdzie w dzungli jest oboz (w prawo i w gore ekranu)
const CAMP_Z = -34;
const CAMP_SPACE = 2.2;    // jak daleko od siebie stoja potwory w obozie
const CAMP_WAKE = 14;      // z jak daleka potwor z obozu Cie zauwazy
const BOSS_HOUSE_X = -34;  // gdzie w dzungli stoi czarny domek z kratami (w lewo i w gore ekranu)
const BOSS_HOUSE_Z = -30;
const BOSS_HEARTS = 200;   // ile serc ma boss
const BOSS_DAMAGE = 19;    // ile serc zabiera boss, kiedy Cie zlapie
const BOSS_SIZE = 3;       // ile razy boss jest wiekszy od zwyklego potwora
const BOSS_SPEED = 2;      // jak szybko chodzi boss
const BOSS_BULLET_DAMAGE = 5; // ile serc zabiera naboj bossa
const BOSS_BULLET_SPEED = 10; // jak szybko leci naboj
const BOSS_SHOT_WAIT = 2;     // co ile sekund boss strzela
const BOSS_RANGE = 30;        // z jak daleka boss strzela
const SPAWNER_COUNT = 5;   // ile respawnow jest w swiatyni
const SPAWN_TIME = 20;     // co ile sekund z respawnu wychodzi potwor
const BIG_SPAWN_TIME = 60; // co ile sekund z respawnu wychodzi wielki potwor
const RESPAWN_TIME = 10;   // po ilu sekundach wracaja potwory, kiedy pokonasz wszystkie w swiecie
const MAX_MONSTERS = 10;   // limit: wiecej potworow naraz na mapie nie bedzie
// Miecze: im wyzszy poziom, tym lepszy miecz
const SWORDS = {
  // Miecz dzungli: z ziemi zabiera 3 serca, ale w podskoku az 10
  jungle:  { level: 0.5, damage: 3, jump: 10, blade: 0x43a047, glow: 0x1b5e20, guard: 0x795548, name: 'miecz dżungli' },
  gold:    { level: 1, damage: 4, blade: 0xffc400, glow: 0x7a5200, guard: 0xb8860b, name: 'złoty miecz' },
  diamond: { level: 2, damage: 5, blade: 0x40e0ff, glow: 0x0a6f8a, guard: 0x18a0c8, name: 'diamentowy miecz' },
  gem:     { level: 3, damage: 6, blade: 0x9e9e9e, glow: 0x222222, guard: 0x616161, name: 'szary miecz z klejnotami' },
};
const RAGGED_MONSTER_COUNT = 3;        // ile niebieskich potworow w podartym ubraniu zyje w morzu
const DRY_TIME = 2;                    // na ladzie taki potwor traci 1 serce co tyle sekund
const RAGGED_MONSTER_COLOR = 0x1e88e5; // niebieski
const RAGGED_CLOTHES_COLOR = 0x2e9d32; // zielone ubranie
const POTION_MONSTER_COUNT = 2;       // ile potworow z mikstura jest w kazdym swiecie
const POTION_MONSTER_COLOR = 0x8e24aa; // fioletowy
const POTION_MONSTER_SPEED = 3.5;      // latajacy potwor jest szybszy
const BOMBER_MONSTER_COUNT = 1;        // ile potworow z bombami jest w kazdym swiecie
const BOMBER_CLOTHES_COLOR = 0xff8c00; // pomaranczowe ubranie
const BOMB_DAMAGE = 3;                 // ile serc zabiera bomba
const BOMB_RANGE = 12;                 // z jak daleka potwor rzuca bomba
const BOMB_KEEP = 6;                   // potwor z bombami nie podchodzi blizej niz tyle
const BOMB_WAIT = 3;                   // co ile sekund rzuca bombe
const BOMB_FLY_TIME = 1.2;             // ile sekund leci bomba
const BOMB_RADIUS = 2.5;               // jak duzy jest wybuch
const FLY_TIME = 10;                   // ile sekund latasz po wypiciu mikstury
const FLY_MAX_HEIGHT = 14;             // jak wysoko mozna wleciec
// Wiezyczki dostajesz za pokonane potwory:
const TURRET_REWARD = 2;        // ile wiezyczek dostajesz naraz
const TURRET_KILLS = { big: 1, magic: 2, small: 5 }; // za 1 duzego, 2 magiczne (z mikstura) albo 5 malych
const TURRET_DAMAGE = 2;        // ile serc zabiera strzal wiezyczki
const BETTER_TURRET_DAMAGE = 5; // ile serc zabiera strzal lepszej wiezyczki (nagroda za lowy)
const TURRET_LIFE = 120;        // po tylu sekundach zwykla wiezyczka znika (2 minuty). U bossa wiezyczki nie znikaja.
const BETTER_TURRET_LIFE = 300; // po tylu sekundach lepsza wiezyczka znika (5 minut)
const BETTER_TURRET_WAIT = 120; // tyle sekund czekasz potem na postawienie nastepnej (2 minuty)
const TURRET_RANGE = 14;        // jak daleko strzela
const TURRET_RELOAD = 1;        // co ile sekund strzela
const TURRET_BIG_TIME = 20;     // tyle sekund 1 duzy potwor niszczy wiezyczke
const TURRET_SMALL_COUNT = 10;  // tyle malych potworow...
const TURRET_SMALL_TIME = 30;   // ...niszczy wiezyczke w tyle sekund
const SUPER_JUMPS = 2;     // ile super skokow daje skrzynia
const SUPER_JUMP = 17;     // jak mocny jest super skok (zwykly to 8)
const SHIELD_TIME = 10;    // ile sekund po otwarciu skrzyni potwory nie moga atakowac
const PICKUP_COUNT = 15;   // ile serduszek lezy w kazdym swiecie
const PICKUP_BACK_TIME = 30; // po ilu sekundach zebrane serduszko pojawia sie w nowym miejscu
// Klawisze w domku: ktory klawisz przenosi do ktorego swiata
const TRAVEL_KEYS = { KeyA: 'pustynia', KeyD: 'morze', KeyF: 'dzungla', KeyG: 'swiatynia' };

const WALL_COLORS = [0xf5deb3, 0xffe082, 0xffab91, 0xb3e5fc, 0xe1bee7, 0xffffff];
const ROOF_COLORS = [0xb71c1c, 0x6d4c41, 0x37474f];

// Szuka wolnego miejsca na mapie: nie na srodku i nie na innych rzeczach
function findSpot(world, awayFromStart, space, margin = 6) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const range = GROUND_SIZE - margin * 2;
    const x = (Math.random() - 0.5) * range;
    const z = (Math.random() - 0.5) * range;
    if (Math.hypot(x, z) < awayFromStart) continue;
    if (world.obstacles.every(o => Math.hypot(o.x - x, o.z - z) > o.half + space)) {
      return { x, z };
    }
  }
  return null;
}

// Domek. "target" mowi, do jakiego swiata prowadzi.
function addHouse(world, x, z, target) {
  const house = new THREE.Group();

  const walls = makeBox(HOUSE_SIZE, 3, HOUSE_SIZE, pick(WALL_COLORS));
  walls.position.y = 1.5;
  walls.receiveShadow = true;
  house.add(walls);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(HOUSE_SIZE * 0.85, 2, 4),
    new THREE.MeshStandardMaterial({ color: pick(ROOF_COLORS) })
  );
  roof.position.y = 4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);

  const door = makeBox(0.9, 1.7, 0.1, 0x5d4037);
  door.position.set(0, 0.85, HOUSE_SIZE / 2);
  house.add(door);

  // Kolorowa tabliczka nad drzwiami pokazuje, dokad prowadzi domek
  const sign = makeBox(1.1, 0.5, 0.12, target ? WORLD_INFO[target].sign : 0x9c27b0);
  sign.position.set(0, 2.2, HOUSE_SIZE / 2);
  house.add(sign);

  for (const wx of [-1.3, 1.3]) {
    const windowBox = makeBox(0.7, 0.8, 0.1, 0x81d4fa);
    windowBox.position.set(wx, 1.6, HOUSE_SIZE / 2);
    house.add(windowBox);
  }

  house.position.set(x, 0, z);
  world.group.add(house);
  world.obstacles.push({ x, z, half: HOUSE_SIZE / 2 });
  world.doors.push({ x, z, half: HOUSE_SIZE / 2, target });
}

// Wysokie swiatlo, ktore widac z daleka. Pokazuje, gdzie jest cos waznego.
function addBeacon(world, x, z, color) {
  const beacon = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 40, 1.2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  beacon.position.set(x, 26, z);
  world.group.add(beacon);
}

// Czarny domek z kratami. Prowadzi do bossa, ale trzeba miec klucz.
function addBossHouse(world, x, z) {
  const house = new THREE.Group();
  const walls = makeBox(HOUSE_SIZE, 3, HOUSE_SIZE, 0x111111);
  walls.position.y = 1.5;
  house.add(walls);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(HOUSE_SIZE * 0.85, 2, 4),
    new THREE.MeshStandardMaterial({ color: 0x000000 })
  );
  roof.position.y = 4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  house.add(roof);
  const door = makeBox(0.9, 1.7, 0.1, 0x3b1408);
  door.position.set(0, 0.85, HOUSE_SIZE / 2);
  house.add(door);
  const sign = makeBox(1.1, 0.5, 0.12, WORLD_INFO.boss.sign);
  sign.position.set(0, 2.2, HOUSE_SIZE / 2);
  house.add(sign);
  // Okna swieca na czerwono zza krat
  for (const wx of [-1.3, 1.3]) {
    const windowBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), new THREE.MeshBasicMaterial({ color: 0xb71c1c }));
    windowBox.position.set(wx, 1.6, HOUSE_SIZE / 2);
    house.add(windowBox);
  }
  addBeacon(world, x, z, 0xff1744); // czerwone swiatlo nad domkiem
  // Kraty z przodu domku
  for (let i = 0; i < 9; i++) {
    const bar = makeBox(0.1, 2.6, 0.1, 0x9e9e9e);
    bar.position.set(-1.8 + i * 0.45, 1.3, HOUSE_SIZE / 2 + 0.2);
    house.add(bar);
  }
  for (const y of [0.5, 2.1]) {
    const bar = makeBox(HOUSE_SIZE, 0.1, 0.1, 0x9e9e9e);
    bar.position.set(0, y, HOUSE_SIZE / 2 + 0.2);
    house.add(bar);
  }
  house.position.set(x, 0, z);
  world.group.add(house);
  world.obstacles.push({ x, z, half: HOUSE_SIZE / 2 });
  world.doors.push({ x, z, half: HOUSE_SIZE / 2, target: 'boss', locked: true });
}

// Zloty klucz do bossa
function makeKey() {
  const key = new THREE.Group();
  const gold = 0xffd500;
  const ring = makeBox(0.5, 0.5, 0.12, gold);
  ring.position.y = 0.55;
  const stem = makeBox(0.14, 0.7, 0.12, gold);
  const tooth1 = makeBox(0.25, 0.12, 0.12, gold);
  tooth1.position.set(0.18, -0.28, 0);
  const tooth2 = makeBox(0.2, 0.12, 0.12, gold);
  tooth2.position.set(0.15, -0.05, 0);
  key.add(ring, stem, tooth1, tooth2);
  return key;
}

// Oboz w dzungli: potwory stoja w rzedach, a w srodku lezy klucz
function addCamp(world) {
  const kinds = [];
  for (let i = 0; i < CAMP.big; i++) kinds.push('big');
  for (let i = 0; i < CAMP.bomber; i++) kinds.push('bomber');
  for (let i = 0; i < CAMP.flying; i++) kinds.push('flying');
  for (let i = 0; i < CAMP.normal; i++) kinds.push('normal');
  kinds.sort(() => Math.random() - 0.5); // rodzaje sa wymieszane
  // Kwadrat tak duzy, zeby zmiescily sie wszystkie potwory i 4 wolne miejsca w srodku na klucz
  const side = Math.ceil(Math.sqrt(kinds.length + 4));
  const middle = (side - 1) / 2;
  for (let i = 0; i < side; i++) {
    for (let j = 0; j < side; j++) {
      if (Math.abs(i - middle) < 1 && Math.abs(j - middle) < 1) continue; // srodek zostaje pusty
      const kind = kinds.pop();
      if (!kind) continue;
      const monster = makeMonster(kind === 'big', kind === 'flying', false, kind === 'bomber');
      monster.userData.guard = true;  // pilnuje obozu
      monster.userData.awake = false; // stoi, dopoki Cie nie zauwazy
      monster.position.set(CAMP_X + (i - middle) * CAMP_SPACE, 0, CAMP_Z + (j - middle) * CAMP_SPACE);
      monster.rotation.y = rand(0, Math.PI * 2);
      world.group.add(monster);
      world.monsters.push(monster);
    }
  }
  // Namiot w srodku obozu. Klucz jest ukryty w namiocie.
  const tent = new THREE.Group();
  const tilt = Math.atan(2 / 3.2);
  for (const side of [-1, 1]) {
    const panel = makeBox(0.12, 3.8, 4, 0xc62828);
    panel.position.set(side, 1.6, 0);
    panel.rotation.z = -side * tilt;
    const stripe = makeBox(0.14, 0.5, 4.02, 0xffffff);
    stripe.position.set(side, 1.6, 0);
    stripe.rotation.z = -side * tilt;
    tent.add(panel, stripe);
  }
  const pole = makeBox(0.15, 8, 0.15, 0x6d4c41);
  pole.position.set(0, 4, -2.1);
  const flag = makeBox(1.4, 0.8, 0.08, 0xffd500);
  flag.position.set(0.75, 7.5, -2.1);
  tent.add(pole, flag);
  tent.position.set(CAMP_X, 0, CAMP_Z);
  world.group.add(tent);
  addBeacon(world, CAMP_X, CAMP_Z, 0xffd500); // zlote swiatlo nad obozem

  const mesh = makeKey();
  mesh.position.set(CAMP_X, 1, CAMP_Z);
  world.group.add(mesh);
  world.key = { mesh, x: CAMP_X, z: CAMP_Z, taken: false };
}

// Boss: wielki potwor z lawy
function makeBoss() {
  const m = new THREE.Group();
  const rock = 0x3b1408;  // ciemna skala
  const lava = 0xff5a00;  // lawa
  const hot = 0xffd200;   // najgoretsza lawa
  // Swiecacy klocek (swieci nawet w ciemnosci)
  const glow = (w, h, d, color, x, y, z, parent = m) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    box.position.set(x, y, z);
    parent.add(box);
    return box;
  };
  const body = makeBox(0.9, 1.0, 0.55, rock);
  body.position.y = 1.25;
  m.add(body);
  const head = makeBox(0.65, 0.6, 0.6, rock);
  head.position.y = 2.05;
  m.add(head);
  // Pekniecia, przez ktore widac lawe
  glow(0.32, 0.32, 0.04, hot, 0, 1.35, 0.28);
  glow(0.7, 0.07, 0.04, lava, 0, 1.05, 0.28);
  glow(0.07, 0.5, 0.04, lava, -0.3, 1.35, 0.28);
  glow(0.07, 0.4, 0.04, lava, 0.3, 1.45, 0.28);
  glow(0.6, 0.07, 0.04, lava, 0, 1.4, -0.28);
  glow(0.07, 0.6, 0.04, lava, 0.15, 1.2, -0.28);
  // Oczy i paszcza
  glow(0.16, 0.12, 0.04, hot, -0.16, 2.12, 0.31);
  glow(0.16, 0.12, 0.04, hot, 0.16, 2.12, 0.31);
  glow(0.36, 0.1, 0.04, lava, 0, 1.9, 0.31);
  // Plomienie na glowie
  glow(0.16, 0.35, 0.16, lava, -0.2, 2.5, 0);
  glow(0.18, 0.5, 0.18, hot, 0, 2.58, 0);
  glow(0.16, 0.3, 0.16, lava, 0.2, 2.48, 0);

  const parts = {
    armL: makeLimb(0.28, 1.0, 0.28, 0x8b1a00, -0.62, 1.7),
    armR: makeLimb(0.28, 1.0, 0.28, 0x8b1a00, 0.62, 1.7),
    legL: makeLimb(0.34, 0.8, 0.34, 0x8b1a00, -0.22, 0.8),
    legR: makeLimb(0.34, 0.8, 0.34, 0x8b1a00, 0.22, 0.8),
  };
  m.add(parts.armL, parts.armR, parts.legL, parts.legR);
  glow(0.34, 0.3, 0.34, lava, 0, -0.95, 0, parts.armL); // piesci z lawy
  glow(0.34, 0.3, 0.34, lava, 0, -0.95, 0, parts.armR);

  const data = m.userData;
  data.parts = parts;
  data.boss = true;
  data.shootTimer = BOSS_SHOT_WAIT;
  data.ragged = false;
  data.dryTimer = 0;
  data.potion = false;
  data.flying = false;
  data.bomber = false;
  data.bombTimer = 0;
  data.walkTime = 0;
  data.maxHp = BOSS_HEARTS;
  data.hp = BOSS_HEARTS;
  data.damage = BOSS_DAMAGE;
  data.speed = BOSS_SPEED;
  data.baseScale = BOSS_SIZE;
  data.hpBlocks = [];
  data.hitTimer = 0;
  data.dying = false;
  // Boss ma tyle serc, ze zamiast klockow ma czerwony pasek nad glowa
  data.hpBar = glow(2.4, 0.18, 0.18, 0xff2d55, 0, 3.05, 0);
  m.scale.setScalar(BOSS_SIZE);
  return m;
}

function addCactus(world, x, z) {
  const cactus = new THREE.Group();
  const height = rand(1.8, 3.2);
  const trunk = makeBox(0.5, height, 0.5, 0x2e8b3a);
  trunk.position.y = height / 2;
  cactus.add(trunk);
  const arm1 = makeBox(0.9, 0.3, 0.3, 0x2e8b3a);
  arm1.position.set(0.5, height * 0.55, 0);
  const arm1up = makeBox(0.3, 0.8, 0.3, 0x2e8b3a);
  arm1up.position.set(0.8, height * 0.55 + 0.4, 0);
  const arm2 = makeBox(0.9, 0.3, 0.3, 0x2e8b3a);
  arm2.position.set(-0.5, height * 0.4, 0);
  const arm2up = makeBox(0.3, 0.7, 0.3, 0x2e8b3a);
  arm2up.position.set(-0.8, height * 0.4 + 0.35, 0);
  cactus.add(arm1, arm1up, arm2, arm2up);
  cactus.position.set(x, 0, z);
  cactus.rotation.y = rand(0, Math.PI);
  world.group.add(cactus);
  world.obstacles.push({ x, z, half: 0.4 });
  world.cacti.push({ x, z });
}

// Piramida z wykopanym przejsciem. W srodku stoi skrzynia ze zlotym mieczem.
function addPyramid(world, x, z, size) {
  const half = size / 2;
  const material = new THREE.MeshStandardMaterial({ color: 0xd9a441 });
  const pyramid = new THREE.Mesh(new THREE.ConeGeometry(size / Math.SQRT2, size * 0.7, 4), material);
  pyramid.position.set(x, size * 0.35, z);
  pyramid.rotation.y = Math.PI / 4;
  pyramid.castShadow = true;
  pyramid.receiveShadow = true;
  world.group.add(pyramid);
  world.pyramids.push({ x, z, half, material, faded: false });

  // Wejscie do przejscia: ciemna brama ze zlota rama (od strony kamery)
  const entrance = new THREE.Group();
  const dark = makeBox(2.0, 2.1, 1.6, 0x1a1208);
  dark.position.y = 1.05;
  entrance.add(dark);
  for (const px of [-1.15, 1.15]) {
    const post = makeBox(0.3, 2.4, 1.8, 0xffc400);
    post.position.set(px, 1.2, 0);
    entrance.add(post);
  }
  const lintel = makeBox(2.6, 0.3, 1.8, 0xffc400);
  lintel.position.y = 2.5;
  entrance.add(lintel);
  entrance.position.set(x, 0, z + half - 0.7);
  world.group.add(entrance);

  // Sciany piramidy: lewa, prawa i tylna. Miedzy nimi jest przejscie do srodka.
  const corridor = 1.2;  // polowa szerokosci przejscia
  const backEnd = -1.5;  // jak daleko za srodek siega przejscie
  const sideHalf = (half - corridor) / 2;
  world.obstacles.push({ x: x - corridor - sideHalf, z, hx: sideHalf, hz: half, half });
  world.obstacles.push({ x: x + corridor + sideHalf, z, hx: sideHalf, hz: half, half });
  const backHalf = (half + backEnd) / 2;
  world.obstacles.push({ x, z: z - half + backHalf, hx: corridor, hz: backHalf, half });

  addChest(world, x, z, 'gold'); // skrzynia w samym srodku piramidy
}

function addRock(world, x, z) {
  const size = rand(0.7, 1.6);
  const rock = makeBox(size, size * 0.7, size, 0x8d8d8d);
  rock.position.set(x, size * 0.35, z);
  rock.rotation.y = rand(0, Math.PI);
  world.group.add(rock);
  world.obstacles.push({ x, z, half: size / 2 });
}

function addJungleTree(world, x, z) {
  const tree = new THREE.Group();
  const height = rand(5.5, 8);
  const trunk = makeBox(0.6, height, 0.6, 0x5d4037);
  trunk.position.y = height / 2;
  tree.add(trunk);
  const leaves = makeBox(3.2, 1.6, 3.2, 0x1b8a2f);
  leaves.position.y = height + 0.4;
  tree.add(leaves);
  const top = makeBox(2, 1.2, 2, 0x35a845);
  top.position.y = height + 1.7;
  tree.add(top);
  tree.position.set(x, 0, z);
  world.group.add(tree);
  world.obstacles.push({ x, z, half: 0.4 });
}

function addBush(world, x, z) {
  const size = rand(0.6, 1.2);
  const bush = makeBox(size * 1.4, size, size * 1.4, pick([0x2fa84a, 0x43c463, 0x1f8f3a]));
  bush.position.set(x, size / 2, z);
  world.group.add(bush); // przez krzaki mozna przechodzic
}

function addPalm(world, x, z) {
  const palm = new THREE.Group();
  const height = rand(3, 4.5);
  const trunk = makeBox(0.35, height, 0.35, 0x8d6e63);
  trunk.position.y = height / 2;
  palm.add(trunk);
  for (let i = 0; i < 4; i++) {
    const leaf = makeBox(2.2, 0.12, 0.6, 0x2fa84a);
    leaf.position.set(Math.cos(i * Math.PI / 2) * 1.1, height, Math.sin(i * Math.PI / 2) * 1.1);
    leaf.rotation.y = -i * Math.PI / 2;
    palm.add(leaf);
  }
  palm.position.set(x, 0, z);
  world.group.add(palm);
  world.obstacles.push({ x, z, half: 0.3 });
}

function addIsland(world, x, z, radius) {
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.6, 0.3, 24),
    new THREE.MeshStandardMaterial({ color: 0xf0d58a })
  );
  island.position.set(x, 0, z);
  island.receiveShadow = true;
  world.group.add(island);
  world.islands.push({ x, z, radius });
  const palms = Math.max(1, Math.floor(radius / 2.5));
  for (let i = 0; i < palms; i++) {
    const angle = rand(0, Math.PI * 2);
    const distance = rand(0, radius * 0.6);
    addPalm(world, x + Math.cos(angle) * distance, z + Math.sin(angle) * distance);
  }
}

function addPillar(world, x, z) {
  const height = rand(5, 8);
  const pillar = makeBox(1.2, height, 1.2, 0x5a5560);
  pillar.position.set(x, height / 2, z);
  pillar.receiveShadow = true;
  world.group.add(pillar);
  const top = makeBox(1.6, 0.4, 1.6, 0x77717d);
  top.position.set(x, height + 0.2, z);
  world.group.add(top);
  world.obstacles.push({ x, z, half: 0.6 });
}

// Respawn: czerwona brama, z ktorej wychodza potwory
function addSpawner(world, x, z) {
  const gate = new THREE.Group();
  const base = makeBox(3.4, 0.2, 3.4, 0x1c1c1c);
  base.position.y = 0.1;
  base.receiveShadow = true;
  gate.add(base);
  for (const px of [-1.3, 1.3]) {
    const post = makeBox(0.5, 3.6, 0.5, 0x1c1c1c);
    post.position.set(px, 1.8, 0);
    gate.add(post);
  }
  const beam = makeBox(3.6, 0.5, 0.6, 0x1c1c1c);
  beam.position.y = 3.85;
  gate.add(beam);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 3.4, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.75 })
  );
  glow.position.y = 1.9;
  gate.add(glow);
  gate.position.set(x, 0, z);
  world.group.add(gate);
  world.spawners.push({ x, z, timer: SPAWN_TIME, bigTimer: BIG_SPAWN_TIME, glow });
}

// Skrzynia z otwieranym wiekiem
function addChest(world, x, z, reward) {
  const chest = new THREE.Group();
  const base = makeBox(1.2, 0.6, 0.8, 0x8d5a2b);
  base.position.y = 0.3;
  chest.add(base);
  const lock = makeBox(0.2, 0.25, 0.06, 0xffd500);
  lock.position.set(0, 0.5, 0.42);
  chest.add(lock);
  const lid = new THREE.Group(); // wieko obraca sie z tylu skrzyni
  lid.position.set(0, 0.6, -0.4);
  const lidBox = makeBox(1.25, 0.25, 0.85, 0x6d4320);
  lidBox.position.set(0, 0.125, 0.4);
  lid.add(lidBox);
  chest.add(lid);
  chest.position.set(x, 0, z);
  world.group.add(chest);
  world.obstacles.push({ x, z, half: 0.6 });
  world.chests.push({ x, z, lid, opened: false, reward });
}

// Robi serduszko z klockow
function makeHeart() {
  const heart = new THREE.Group();
  const RED = 0xff1744;
  const rows = [ // [x, y, szerokosc]
    [-0.2, 0.3, 0.3], [0.2, 0.3, 0.3],
    [0, 0.15, 0.8],
    [0, 0, 0.55],
    [0, -0.15, 0.3],
  ];
  for (const [x, y, width] of rows) {
    const part = makeBox(width, 0.16, 0.2, RED);
    part.position.set(x, y, 0);
    heart.add(part);
  }
  return heart;
}

// Robi miecz: ostrze, jelec i raczke
function makeSword() {
  const group = new THREE.Group();
  const swordBlade = makeBox(0.1, 0.06, 1.3, 0xe0e6ee);
  swordBlade.position.z = 0.8;
  const swordGuard = makeBox(0.45, 0.1, 0.1, 0xffd500);
  swordGuard.position.z = 0.15;
  const swordHandle = makeBox(0.1, 0.1, 0.25, 0x5d4037);
  group.add(swordBlade, swordGuard, swordHandle);
  return group;
}

// Robi potwora. big = true robi wielkiego, groznego potwora.
// Bomba: czarny klocek z czerwonym lontem
function makeBomb() {
  const bomb = new THREE.Group();
  bomb.add(makeBox(0.4, 0.4, 0.4, 0x111111));
  const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
  fuse.position.y = 0.28;
  bomb.add(fuse);
  return bomb;
}

function makeMonster(big = false, potion = false, ragged = false, bomber = false) {
  const m = new THREE.Group();
  const color = big ? BIG_MONSTER_COLOR : potion ? POTION_MONSTER_COLOR : ragged ? RAGGED_MONSTER_COLOR : MONSTER_BLACK;
  const maxHp = big ? BIG_MONSTER_HEARTS : MONSTER_HEARTS;

  const body = makeBox(0.8, 0.9, 0.45, color);
  body.position.y = 1.25;
  m.add(body);

  const mHead = makeBox(0.6, 0.55, 0.55, color);
  mHead.position.y = 2.0;
  m.add(mHead);

  // Swiecace czerwone oczy
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  for (const x of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), eyeMaterial);
    eye.position.set(x, 2.05, 0.29);
    m.add(eye);
  }

  if (big) {
    // Wielki potwor ma rogi
    for (const x of [-0.25, 0.25]) {
      const horn = makeBox(0.12, 0.45, 0.12, 0xdddddd);
      horn.position.set(x, 2.45, 0);
      m.add(horn);
    }
  }

  const parts = {
    armL: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, -0.52, 1.7),
    armR: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, 0.52, 1.7),
    legL: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, -0.2, 0.8),
    legR: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, 0.2, 0.8),
  };
  m.add(parts.armL, parts.armR, parts.legL, parts.legR);
  m.userData.parts = parts;

  if (ragged) {
    // Podarte zielone ubranie: koszulka z postrzepionym dolem, jeden rekaw i strzepy spodni
    const shirt = makeBox(0.88, 0.45, 0.53, RAGGED_CLOTHES_COLOR);
    shirt.position.y = 1.5;
    m.add(shirt);
    const stripLengths = [0.4, 0.15, 0.5, 0.1, 0.3]; // kazdy strzep ma inna dlugosc
    stripLengths.forEach((length, i) => {
      const strip = makeBox(0.16, length, 0.53, RAGGED_CLOTHES_COLOR);
      strip.position.set(-0.36 + i * 0.18, 1.28 - length / 2, 0);
      m.add(strip);
    });
    const sleeve = makeBox(0.3, 0.35, 0.3, RAGGED_CLOTHES_COLOR);
    sleeve.position.y = -0.2;
    parts.armL.add(sleeve);
    const pantsL = makeBox(0.36, 0.45, 0.36, RAGGED_CLOTHES_COLOR);
    pantsL.position.y = -0.25;
    parts.legL.add(pantsL);
    const pantsR = makeBox(0.36, 0.2, 0.36, RAGGED_CLOTHES_COLOR);
    pantsR.position.y = -0.12;
    parts.legR.add(pantsR);
  }

  if (bomber) {
    // Caly w pomaranczowym ubraniu: kombinezon, kaptur, rekawy i spodnie
    const suit = makeBox(0.88, 0.98, 0.53, BOMBER_CLOTHES_COLOR);
    suit.position.y = 1.25;
    m.add(suit);
    const hood = makeBox(0.68, 0.63, 0.5, BOMBER_CLOTHES_COLOR); // twarz z oczami zostaje odkryta
    hood.position.set(0, 2.0, -0.06);
    m.add(hood);
    for (const arm of [parts.armL, parts.armR]) {
      const sleeve = makeBox(0.3, 0.8, 0.3, BOMBER_CLOTHES_COLOR);
      sleeve.position.y = -0.4;
      arm.add(sleeve);
    }
    for (const leg of [parts.legL, parts.legR]) {
      const pants = makeBox(0.36, 0.7, 0.36, BOMBER_CLOTHES_COLOR);
      pants.position.y = -0.35;
      leg.add(pants);
    }
    // W prawej rece trzyma bombe
    const handBomb = makeBomb();
    handBomb.position.set(0, -1.05, 0.1);
    parts.armR.add(handBomb);
  }

  m.userData.bomber = bomber;
  m.userData.bombTimer = BOMB_WAIT;
  m.userData.ragged = ragged;
  m.userData.dryTimer = 0;
  m.userData.potion = potion;
  m.userData.flying = false;
  if (potion) {
    // Potwor z mikstura trzyma zielona buteleczke w lewej rece
    const bottle = new THREE.Group();
    const glass = makeBox(0.28, 0.36, 0.28, 0x00e676);
    const neck = makeBox(0.12, 0.16, 0.12, 0xb9f6ca);
    neck.position.y = 0.26;
    const cork = makeBox(0.14, 0.08, 0.14, 0x8d6e63);
    cork.position.y = 0.38;
    bottle.add(glass, neck, cork);
    bottle.position.set(0, -1.0, 0.2);
    bottle.rotation.x = 1.3; // zeby stala prosto, kiedy reka jest wyciagnieta
    parts.armL.add(bottle);
  }

  if (big) {
    // Wielki potwor trzyma miecz w prawej rece
    const monsterSword = makeSword();
    monsterSword.position.set(0, -0.95, 0.05);
    parts.armR.add(monsterSword);
  }
  m.userData.walkTime = Math.random() * 10;

  // Serca potwora: czerwone klocki nad glowa
  m.userData.hp = maxHp;
  m.userData.damage = big ? BIG_MONSTER_DAMAGE : HIT_DAMAGE;
  m.userData.speed = big ? BIG_MONSTER_SPEED : MONSTER_SPEED;
  m.userData.baseScale = big ? BIG_MONSTER_SIZE : 1;
  m.scale.setScalar(m.userData.baseScale);
  m.userData.hpBlocks = [];
  m.userData.hitTimer = 0;
  m.userData.dying = false;
  const hpMaterial = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
  for (let i = 0; i < maxHp; i++) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), hpMaterial);
    block.position.set((i - (maxHp - 1) / 2) * 0.28, big ? 3.1 : 2.75, 0);
    m.add(block);
    m.userData.hpBlocks.push(block);
  }
  return m;
}

// Stawia potwora daleko od podanego miejsca
function placeMonsterFarFrom(monster, x, z) {
  const limit = GROUND_SIZE / 2 - 2;
  // Przy brzegu mapy probuje kilka razy, zeby potwor nie stanal za blisko
  for (let tries = 0; tries < 20; tries++) {
    const angle = rand(0, Math.PI * 2);
    const distance = rand(20, 45);
    monster.position.set(
      THREE.MathUtils.clamp(x + Math.cos(angle) * distance, -limit, limit),
      0,
      THREE.MathUtils.clamp(z + Math.sin(angle) * distance, -limit, limit)
    );
    if (Math.hypot(monster.position.x - x, monster.position.z - z) >= 12) break;
  }
}

// Buduje caly swiat: ziemie, rzeczy na mapie, domki i potwory
function buildWorld(name) {
  const info = WORLD_INFO[name];
  const world = { name, info, group: new THREE.Group(), obstacles: [], doors: [], monsters: [], islands: [], cacti: [], pyramids: [], spawners: [], chests: [], pickups: [], turrets: [], bombs: [], bullets: [], key: null, respawnTimer: 0, lastPosition: null };

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(GROUND_SIZE, 1, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: info.ground })
  );
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  world.group.add(ground);

  if (name === 'wioska') {
    for (let i = 0; i < 15; i++) {
      const spot = findSpot(world, 8, 6);
      if (spot) addHouse(world, spot.x, spot.z, null); // w srodku wybierasz swiat
    }
  } else {
    // Domek powrotny do wioski, zaraz obok miejsca startu
    addHouse(world, 0, -8, 'wioska');
  }

  if (name === 'pustynia') {
    for (let i = 0; i < 5; i++) {
      const size = rand(7, 12);
      const spot = findSpot(world, 16, size / 2 + 4, 10);
      if (spot) addPyramid(world, spot.x, spot.z, size);
    }
    for (let i = 0; i < 30; i++) {
      const spot = findSpot(world, 5, 2);
      if (spot) addCactus(world, spot.x, spot.z);
    }
    for (let i = 0; i < 18; i++) {
      const spot = findSpot(world, 5, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
  }

  if (name === 'morze') {
    addIsland(world, 0, -3, 11); // wyspa startowa z domkiem
    for (let i = 0; i < 9; i++) {
      const radius = rand(4, 8);
      const spot = findSpot(world, 22, radius + 3, 10);
      if (!spot) continue;
      addIsland(world, spot.x, spot.z, radius);
      if (world.chests.length === 0) {
        // Na jednej wysepce stoi skrzynia z szarym mieczem z klejnotami
        addChest(world, spot.x, spot.z + radius * 0.8, 'gem');
      }
    }
    for (let i = 0; i < 12; i++) {
      const spot = findSpot(world, 14, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
  }

  if (name === 'dzungla') {
    // Skrzynia z mieczem dzungli stoi na kamiennej plycie gdzies w dzungli
    // Najpierw zostawiamy puste miejsce na oboz potworow, potem stawiamy czarny domek z kratami
    const campSpace = { x: CAMP_X, z: CAMP_Z, half: 16 };
    world.obstacles.push(campSpace);
    addBossHouse(world, BOSS_HOUSE_X, BOSS_HOUSE_Z);
    const chestSpot = findSpot(world, 20, 4, 12) || { x: -25, z: -25 };
    const slab = makeBox(4, 0.2, 4, 0x9e9e9e);
    slab.position.set(chestSpot.x, 0.1, chestSpot.z);
    slab.receiveShadow = true;
    world.group.add(slab);
    addChest(world, chestSpot.x, chestSpot.z, 'jungle');

    for (let i = 0; i < 70; i++) {
      const spot = findSpot(world, 5, 2.5);
      if (spot) addJungleTree(world, spot.x, spot.z);
    }
    for (let i = 0; i < 60; i++) {
      const spot = findSpot(world, 3, 1);
      if (spot) addBush(world, spot.x, spot.z);
    }
    world.obstacles.splice(world.obstacles.indexOf(campSpace), 1); // oboz nie jest sciana
    addCamp(world);
  }

  if (name === 'boss') {
    // Kraina z lawy: skaly i swiecace jeziorka lawy (lawa tylko wyglada, nie parzy)
    for (let i = 0; i < 25; i++) {
      const spot = findSpot(world, 8, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
    for (let i = 0; i < 30; i++) {
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(rand(2, 6), 0.06, rand(2, 6)),
        new THREE.MeshBasicMaterial({ color: pick([0xff5a00, 0xff8f00, 0xffd200]) })
      );
      pool.position.set(rand(-55, 55), 0.03, rand(-55, 55));
      world.group.add(pool);
    }
    const boss = makeBoss();
    boss.position.set(0, 0, 30);
    world.group.add(boss);
    world.monsters.push(boss);
  }

  if (name === 'swiatynia') {
    for (let i = 0; i < 40; i++) {
      const spot = findSpot(world, 6, 4);
      if (spot) addPillar(world, spot.x, spot.z);
    }
    for (let i = 0; i < SPAWNER_COUNT; i++) {
      const spot = findSpot(world, 15, 7, 12);
      if (spot) {
        addSpawner(world, spot.x, spot.z);
        addChest(world, spot.x + 3.4, spot.z, 'diamond'); // skrzynia stoi obok respawnu
      }
    }
  }

  // Serduszka do zbierania
  for (let i = 0; i < PICKUP_COUNT; i++) {
    const spot = findSpot(world, 4, 1.5);
    if (!spot) continue;
    const mesh = makeHeart();
    mesh.position.set(spot.x, 1, spot.z);
    world.group.add(mesh);
    world.pickups.push({ mesh, hiddenTimer: 0 });
  }

  addWorldMonsters(world, 0, 0, false);
  return world;
}

// Wstawia do swiata wszystkie jego potwory, daleko od podanego miejsca
function addWorldMonsters(world, x, z, grow) {
  if (world.info.bossOnly) return; // w krainie bossa jest tylko boss
  const name = world.name;
  const firstBig = world.info.monsters;
  const firstPotion = firstBig + BIG_MONSTER_COUNT;
  const firstRagged = firstPotion + POTION_MONSTER_COUNT;
  // Potwory w podartym ubraniu zyja tylko w morzu
  const firstBomber = firstRagged + (name === 'morze' ? RAGGED_MONSTER_COUNT : 0);
  const monsterCount = firstBomber + BOMBER_MONSTER_COUNT;
  for (let i = 0; i < monsterCount; i++) {
    const big = i >= firstBig && i < firstPotion;       // 3 wielkie
    const potion = i >= firstPotion && i < firstRagged; // 4 z mikstura
    const ragged = i >= firstRagged && i < firstBomber; // w podartym ubraniu
    const bomber = i >= firstBomber;                    // w pomaranczowym ubraniu, z bombami
    const monster = makeMonster(big, potion, ragged, bomber);
    placeMonsterFarFrom(monster, x, z);
    if (grow) monster.scale.setScalar(0.1); // nowe potwory wyrastaja z ziemi
    world.group.add(monster);
    world.monsters.push(monster);
  }
}

const worlds = {};  // swiaty, ktore juz zbudowalismy
let current = null; // swiat, w ktorym teraz jestesmy

const worldElement = document.getElementById('world');
const hintElement = document.getElementById('hint');

function goToWorld(name) {
  if (current) {
    current.lastPosition = player.position.clone();
    scene.remove(current.group);
  }
  if (!worlds[name]) worlds[name] = buildWorld(name);
  current = worlds[name];
  scene.add(current.group);
  scene.background = new THREE.Color(current.info.sky);
  worldElement.textContent = 'Świat: ' + current.info.title;

  // Wracamy tam, gdzie bylismy ostatnio, albo na srodek mapy
  if (current.lastPosition) {
    player.position.copy(current.lastPosition);
  } else {
    player.position.set(0, 0, 0);
  }
  player.position.y = 0;
  velocityY = 0;
  onGround = true;
  safeTimer = 2; // chwila spokoju po wejsciu

  // Potwory, ktore stoja za blisko, odsuwamy
  for (const monster of current.monsters) {
    if (monster.userData.guard && !monster.userData.awake) continue; // oboz zostaje na miejscu
    if (Math.hypot(monster.position.x - player.position.x, monster.position.z - player.position.z) < 12) {
      placeMonsterFarFrom(monster, player.position.x, player.position.z);
    }
  }

  // W dzungli podpowiadamy, gdzie isc
  if (name === 'dzungla') {
    showMessage(hasKey
      ? 'Masz klucz! Czarny domek z kratami stoi pod czerwonym światłem.'
      : 'Szukaj obozu potworów pod złotym światłem. W namiocie jest klucz do bossa!');
  }
}

// Wypycha postac z domkow, drzew i skal, zeby przez nie nie przechodzila
function pushOutOfObstacles(position, radius) {
  for (const o of current.obstacles) {
    // Przeszkoda moze byc kwadratem (half) albo prostokatem (hx, hz)
    const halfX = (o.hx ?? o.half) + radius;
    const halfZ = (o.hz ?? o.half) + radius;
    const dx = position.x - o.x;
    const dz = position.z - o.z;
    if (Math.abs(dx) < halfX && Math.abs(dz) < halfZ) {
      if (halfX - Math.abs(dx) < halfZ - Math.abs(dz)) {
        position.x = o.x + Math.sign(dx || 1) * halfX;
      } else {
        position.z = o.z + Math.sign(dz || 1) * halfZ;
      }
    }
  }
}

// ---------- Plywanie ----------
const SWIM_SPEED = 3.5;   // jak szybko plywa
const FAST_BOOST = 1.8;   // ile razy szybciej po dwoch szybkich kliknieciach
const WATER_DEPTH = -0.9; // jak gleboko zanurza sie postac

// Czy to miejsce jest w wodzie? (tylko w swiecie Morze, poza wyspami)
function isInWater(position) {
  if (current.name !== 'morze') return false;
  return current.islands.every(i => Math.hypot(position.x - i.x, position.z - i.z) > i.radius);
}

// Szuka domku, przy ktorym stoi bohater
function findNearDoor() {
  for (const door of current.doors) {
    const reach = door.half + 1.5;
    if (Math.abs(player.position.x - door.x) < reach && Math.abs(player.position.z - door.z) < reach) {
      return door;
    }
  }
  return null;
}

let nearDoor = null;
let hintText = '';
function showHint(text) {
  if (text === hintText) return;
  hintText = text;
  hintElement.textContent = text;
  hintElement.style.display = text ? 'block' : 'none';
}

// ---------- Serca ----------
const MAX_HEARTS = 20;   // ile serc na poczatku
const HIT_DAMAGE = 2;    // ile serc zabiera potwor
const KILL_REWARD = 3;   // ile serc dostajesz za pokonanie potwora
const CALM_TIME = 5;     // po ilu sekundach spokoju wracaja serca
const CALM_REWARD = 2;   // ile serc wraca
let calmTimer = 0;       // ile sekund nikt Cie nie zaatakowal
const SAFE_TIME = 1.5;   // ile sekund po zlapaniu nic Ci nie grozi
let hearts = MAX_HEARTS;
let safeTimer = 0;
let gameOver = false;
const heartsElement = document.getElementById('hearts');
const gameOverElement = document.getElementById('gameover');

const heartCountElement = document.getElementById('heartcount');

function showHearts() {
  heartCountElement.textContent = '❤️ ' + hearts + ' / ' + MAX_HEARTS;
  heartsElement.textContent = '❤️'.repeat(hearts) + '🖤'.repeat(MAX_HEARTS - hearts);
}
showHearts();

function hitPlayer(damage = HIT_DAMAGE) {
  hearts = Math.max(0, hearts - damage);
  calmTimer = 0; // koniec spokoju
  safeTimer = SAFE_TIME;
  // Bohater podskakuje, kiedy potwor go zlapie
  velocityY = 7;
  onGround = false;
  showHearts();
  if (hearts === 0) goBackInTime();
}

// ---------- Powrot po przegranej ----------
const BACK_TIME = 180;   // o ile sekund cofasz sie, kiedy potwor Cie pokona (3 minuty)
const BACK_SAFE_TIME = 3; // ile sekund spokoju po powrocie
let playTime = 0;        // ile sekund trwa juz gra
const trail = [];        // gdzie byl bohater w kazdej sekundzie

// Co sekunde zapisuje, gdzie jest bohater
function rememberPlace(dt) {
  playTime += dt;
  const last = trail[trail.length - 1];
  if (last && playTime - last.time < 1) return;
  trail.push({ time: playTime, world: current.name, x: player.position.x, z: player.position.z });
  // Starsze miejsca niz sprzed 3 minut nie sa potrzebne (zostaje jedno, do ktorego wracamy)
  while (trail.length > 1 && trail[1].time <= playTime - BACK_TIME) trail.shift();
}

// Potwor Cie pokonal: wracasz tam, gdzie byles 3 minuty temu, z pelnymi sercami
function goBackInTime() {
  const spot = trail[0]; // najstarsze zapisane miejsce
  if (spot) {
    if (spot.world !== current.name) goToWorld(spot.world);
    player.position.set(spot.x, 0, spot.z);
  }
  velocityY = 0;
  hearts = MAX_HEARTS;
  safeTimer = BACK_SAFE_TIME;
  showHearts();
  // Potwory, ktore stoja za blisko, odsuwamy
  for (const monster of current.monsters) {
    if (monster.userData.guard && !monster.userData.awake) continue; // oboz zostaje na miejscu
    if (Math.hypot(monster.position.x - player.position.x, monster.position.z - player.position.z) < 12) {
      placeMonsterFarFrom(monster, player.position.x, player.position.z);
    }
  }
  showMessage('Potwór Cię pokonał! Wracasz tam, gdzie byłeś 3 minuty temu.');
}

// ---------- Kaktusy ----------
const CACTUS_DAMAGE = 5; // ile serc zabiera kaktus

// Jesli bohater dotknie kaktusa, traci serca i odskakuje
function checkCacti() {
  if (safeTimer > 0) return;
  for (const cactus of current.cacti) {
    const dx = player.position.x - cactus.x;
    const dz = player.position.z - cactus.z;
    if (Math.abs(dx) < 0.9 && Math.abs(dz) < 0.9) {
      hitPlayer(CACTUS_DAMAGE);
      const dist = Math.hypot(dx, dz) || 1;
      player.position.x += (dx / dist) * 1.5;
      player.position.z += (dz / dist) * 1.5;
      pushOutOfObstacles(player.position, 0.4);
      return;
    }
  }
}

// ---------- Zadanie: pokonaj potwory, zeby dostac wielka tarcze ----------
const QUEST_BIG = 5;        // ile duzych potworow trzeba pokonac
const QUEST_SMALL = 20;     // ile malych potworow trzeba pokonac
const QUEST_SHIELD = 60;    // na ile sekund dostajesz tarcze
let bigKills = 0;
let smallKills = 0;
const questElement = document.getElementById('quest');

function showQuest() {
  questElement.textContent = 'Zadanie: duże potwory ' + Math.min(bigKills, QUEST_BIG) + '/' + QUEST_BIG
    + ', małe potwory ' + Math.min(smallKills, QUEST_SMALL) + '/' + QUEST_SMALL;
}
showQuest();

// Liczy pokonanego potwora. Zwraca true, jesli zadanie jest zrobione.
function countKill(big) {
  if (big) bigKills += 1;
  else smallKills += 1;
  let done = false;
  if (bigKills >= QUEST_BIG && smallKills >= QUEST_SMALL) {
    // Nagroda: tarcza na 60 sekund. Potem zadanie zaczyna sie od nowa.
    bigKills = 0;
    smallKills = 0;
    shieldTimer = Math.max(shieldTimer, QUEST_SHIELD);
    done = true;
  }
  showQuest();
  return done;
}

// ---------- Lowy: pokonaj duzo potworow jednego rodzaju, zeby dostac nagrode ----------
// Wystarczy jeden rodzaj: 2 duze ALBO 40 malych ALBO 20 magicznych ALBO 20 bombowych
const HUNT_GOALS = { big: 2, small: 40, magic: 20, bomber: 20 };
const HUNT_NAMES = { big: 'duże', small: 'małe', magic: 'magiczne', bomber: 'bombowe' };
const huntKills = { big: 0, small: 0, magic: 0, bomber: 0 };
const huntElement = document.getElementById('hunt');

function showHunt() {
  huntElement.textContent = 'Łowy: ' + Object.keys(HUNT_GOALS)
    .map(kind => HUNT_NAMES[kind] + ' ' + huntKills[kind] + '/' + HUNT_GOALS[kind]).join(' albo ');
}
showHunt();

// Liczy pokonanego potwora. Zwraca true, jesli jest nagroda.
function countHunt(kind) {
  huntKills[kind] += 1;
  let done = false;
  if (huntKills[kind] >= HUNT_GOALS[kind]) {
    huntKills[kind] = 0; // ten rodzaj liczy sie od nowa
    // Nagroda: lepsza wiezyczka, ktora zabiera 5 serc
    betterTurretsReady += 1;
    showPower();
    done = true;
  }
  showHunt();
  return done;
}

// ---------- Respawny, skrzynie, miecze i mikstura ----------
let hasSword = false;
let swordLevel = 0;   // 0 = brak, 1 = zloty, 2 = diamentowy
let swordDamage = 0;  // ile serc zabiera Twoj miecz
let jumpDamage = 0;   // ile serc zabiera cios w podskoku (miecz dzungli)
let superJumps = 0;     // ile super skokow zostalo
let doubleHit = false;  // czy nastepny cios zabiera 2 razy wiecej
let spaceHeld = false;
let untouchable = true; // true = zaden potwor nie moze Cie bic (klawisz N przelacza)
let hasKey = false;     // czy masz klucz do bossa
let potions = 0;        // ile mikstur masz
let flyTimer = 0;       // ile sekund jeszcze latasz
let flyShown = 0;

// Wypij miksture i lataj
function drinkPotion() {
  if (potions <= 0 || flyTimer > 0) return;
  potions -= 1;
  flyTimer = FLY_TIME;
  velocityY = 0;
  showMessage('Latasz! Trzymaj Spację, żeby lecieć w górę.');
  showPower();
}
const powerElement = document.getElementById('power');

function showPower() {
  const parts = [];
  if (superJumps > 0) parts.push('🚀 Super skok: ' + superJumps);
  if (doubleHit) parts.push('💥 Cios x2');
  if (jumpDamage > 0) parts.push('🌿 Cios w podskoku: ' + jumpDamage);
  parts.push(untouchable ? '😎 Potwory nie mogą Cię bić (N = wyłącz)' : '⚔️ Potwory mogą Cię bić (N = wyłącz to)');
  if (hasKey) parts.push('🔑 Klucz do bossa');
  if (potions > 0) parts.push('🧪 Mikstura: ' + potions + ' (Y = wypij)');
  if (flyTimer > 0) parts.push('🕊️ Latasz: ' + Math.ceil(flyTimer));
  if (betterTurretsReady > 0) parts.push('🏆 Lepsze wieżyczki: ' + betterTurretsReady + (betterTurretWait > 0 ? ' (trzeba poczekać)' : ' (O = postaw)'));
  if (turretsReady > 0) parts.push('🗼 Wieżyczki: ' + turretsReady + ' (P = postaw)');
  powerElement.textContent = parts.join('   ');
}
let shieldTimer = 0; // ile sekund jeszcze dziala tarcza
const shieldElement = document.getElementById('shield');

// Niebieska banka dookola bohatera, kiedy dziala tarcza
const bubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.3, depthWrite: false })
);
bubble.position.y = 1;
bubble.visible = false;
player.add(bubble);

// Serduszka kreca sie, a kiedy na nie wejdziesz, dostajesz 1 serce
// Klucz do bossa lezy w obozie potworow. Wystarczy na niego wejsc.
function updateKey(dt) {
  const key = current.key;
  if (!key || key.taken) return;
  key.mesh.rotation.y += dt * 2;
  if (Math.hypot(player.position.x - key.x, player.position.z - key.z) < 1.3 && player.position.y < 2) {
    key.taken = true;
    key.mesh.visible = false;
    hasKey = true;
    showPower();
    showMessage('Masz klucz do bossa! Idź do czarnego domku z kratami.');
  }
}

// ---------- Strzalki na podlodze ----------
// Zolte strzalki na ziemi przed bohaterem pokazuja droge do klucza, a potem do czarnego domku.
const GUIDE_ARROWS = 3;      // ile strzalek widac naraz
const GUIDE_STOP = 5;        // tak blisko celu strzalki znikaja
const guideArrows = [];
let guideTime = 0;
for (let i = 0; i < GUIDE_ARROWS; i++) {
  const arrow = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xffea00 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.9), material);
  shaft.position.z = -0.25;
  arrow.add(shaft);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.7), material);
    wing.position.set(side * 0.2, 0, 0.25);
    wing.rotation.y = -side * 0.8;
    arrow.add(wing);
  }
  arrow.visible = false;
  scene.add(arrow);
  guideArrows.push(arrow);
}

function updateGuide(dt) {
  // Cel: klucz, a kiedy juz go masz, czarny domek z kratami
  let target = null;
  if (current.key && !current.key.taken) target = current.key;
  else if (hasKey) target = current.doors.find(door => door.locked) || null;
  const dx = target ? target.x - player.position.x : 0;
  const dz = target ? target.z - player.position.z : 0;
  const dist = Math.hypot(dx, dz);
  guideTime += dt;
  guideArrows.forEach((arrow, i) => {
    arrow.visible = target !== null && dist > GUIDE_STOP;
    if (!arrow.visible) return;
    // Strzalki powoli suna w strone celu
    const away = 2 + ((i + guideTime * 0.8) % GUIDE_ARROWS) * 1.4;
    arrow.position.set(player.position.x + (dx / dist) * away, 0.08, player.position.z + (dz / dist) * away);
    arrow.rotation.y = Math.atan2(dx, dz);
  });
}

function updatePickups(dt) {
  for (const pickup of current.pickups) {
    if (pickup.hiddenTimer > 0) {
      pickup.hiddenTimer -= dt;
      if (pickup.hiddenTimer <= 0) {
        // Serduszko wraca w nowym miejscu
        const spot = findSpot(current, 0, 1.5);
        if (spot) pickup.mesh.position.set(spot.x, 1, spot.z);
        pickup.mesh.visible = true;
      }
      continue;
    }
    pickup.mesh.rotation.y += dt * 2;
    pickup.mesh.position.y = 1 + Math.sin(performance.now() / 300 + pickup.mesh.position.x) * 0.15;
    const dist = Math.hypot(player.position.x - pickup.mesh.position.x, player.position.z - pickup.mesh.position.z);
    if (dist < 1 && hearts < MAX_HEARTS) {
      hearts += 1;
      showHearts();
      pickup.mesh.visible = false;
      pickup.hiddenTimer = PICKUP_BACK_TIME;
    }
  }
}
let messageText = '';  // napis na dole ekranu, np. "Masz miecz!"
let messageTimer = 0;

function showMessage(text) {
  messageText = text;
  messageTimer = 3;
}

// Miecz w prawej rece (widac go dopiero po otwarciu skrzyni)
const sword = new THREE.Group();
const blade = makeBox(0.12, 0.06, 1.3, 0xffffff); // kolor ustawia sie po zdobyciu miecza
blade.position.z = 0.8;
const guard = makeBox(0.45, 0.1, 0.1, 0xffffff);
guard.position.z = 0.15;
const handle = makeBox(0.1, 0.1, 0.25, 0x5d4037);
sword.add(blade, guard, handle);

// Klejnoty na mieczu (widac je tylko na szarym mieczu z klejnotami)
const gems = new THREE.Group();
[[0xff1744, 0.45], [0x00e676, 0.8], [0xd500f9, 1.15]].forEach(([gemColor, z]) => {
  const gem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: gemColor }));
  gem.position.z = z;
  gems.add(gem);
});
const guardGem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0x2979ff }));
guardGem.position.z = 0.15;
gems.add(guardGem);
gems.visible = false;
sword.add(gems);
sword.position.set(0, -0.68, 0.05);
sword.visible = false;
armR.add(sword);

// Z respawnow co jakis czas wychodza nowe potwory
function updateSpawners(dt) {
  for (const spawner of current.spawners) {
    spawner.glow.material.opacity = 0.55 + Math.sin(performance.now() / 200) * 0.25;
    spawner.timer -= dt;
    spawner.bigTimer -= dt;
    if (spawner.timer <= 0) {
      spawner.timer = SPAWN_TIME;
      spawnFrom(spawner, false);
    }
    if (spawner.bigTimer <= 0) {
      spawner.bigTimer = BIG_SPAWN_TIME;
      spawnFrom(spawner, true); // wielki potwor
    }
  }
}

function spawnFrom(spawner, big) {
  if (current.monsters.length >= MAX_MONSTERS) return;
  const monster = makeMonster(big);
  monster.position.set(spawner.x, 0, spawner.z);
  monster.scale.setScalar(0.1); // wyrasta z bramy
  current.group.add(monster);
  current.monsters.push(monster);
}

// Szuka zamknietej skrzyni, przy ktorej stoi bohater
function findNearChest() {
  for (const chest of current.chests) {
    if (!chest.opened && Math.hypot(player.position.x - chest.x, player.position.z - chest.z) < 2.8) {
      return chest;
    }
  }
  return null;
}

function openChest() {
  const chest = findNearChest();
  if (!chest) return;
  chest.opened = true;
  chest.lid.rotation.x = -1.9; // wieko sie otwiera
  shieldTimer = SHIELD_TIME;   // tarcza: potwory nie moga atakowac
  superJumps = SUPER_JUMPS;    // i dwa super skoki
  showPower();
  const reward = SWORDS[chest.reward];
  const newJumpPower = reward && reward.jump && reward.jump > jumpDamage;
  if (newJumpPower) jumpDamage = reward.jump; // moc ciosu w podskoku zostaje na zawsze
  if (reward && reward.level > swordLevel) {
    // Nowy, lepszy miecz
    hasSword = true;
    swordLevel = reward.level;
    swordDamage = reward.damage;
    blade.material.color.set(reward.blade);
    blade.material.emissive.set(reward.glow);
    guard.material.color.set(reward.guard);
    gems.visible = chest.reward === 'gem';
    sword.visible = true;
    showMessage(reward.jump
      ? 'Masz ' + reward.name + '! W podskoku zabiera ' + reward.jump + ' serc, a z ziemi ' + reward.damage + '.'
      : 'Masz ' + reward.name + '! Zabiera potworom ' + reward.damage + (reward.damage < 5 ? ' serca.' : ' serc.'));
  } else if (newJumpPower) {
    showMessage('Moc miecza dżungli! Cios w podskoku zabiera ' + reward.jump + ' serc.');
  } else {
    showMessage('Masz już lepszy miecz. Dostajesz tarczę na 10 sekund!');
  }
}

// ---------- Dzwieki ----------
let audio = null; // wlacza sie przy pierwszym kliknieciu

// Jek potwora: niski, opadajacy dzwiek. Wielki potwor jeczy nizej.
function playGroan(big) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audio) audio = new AudioContextClass();
  if (audio.state === 'suspended') audio.resume();

  const now = audio.currentTime;
  const start = (big ? 95 : 150) * (0.9 + Math.random() * 0.25);
  const length = big ? 0.7 : 0.45;

  const voice = audio.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(start, now);
  voice.frequency.exponentialRampToValueAtTime(start * 0.5, now + length);

  // Drzenie glosu, zeby brzmialo jak jek
  const wobble = audio.createOscillator();
  wobble.frequency.value = 9;
  const wobbleSize = audio.createGain();
  wobbleSize.gain.value = start * 0.06;
  wobble.connect(wobbleSize);
  wobbleSize.connect(voice.frequency);

  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;

  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.25, now + 0.04);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + length);

  voice.connect(filter);
  filter.connect(volume);
  volume.connect(audio.destination);
  voice.start(now);
  wobble.start(now);
  voice.stop(now + length + 0.05);
  wobble.stop(now + length + 0.05);
}

// Wybuch bomby: krotki, niski huk
function playBoom() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!audio) audio = new AudioContextClass();
  if (audio.state === 'suspended') audio.resume();

  const now = audio.currentTime;
  const voice = audio.createOscillator();
  voice.type = 'square';
  voice.frequency.setValueAtTime(120, now);
  voice.frequency.exponentialRampToValueAtTime(30, now + 0.4);
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.4, now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  voice.connect(filter);
  filter.connect(volume);
  volume.connect(audio.destination);
  voice.start(now);
  voice.stop(now + 0.5);
}

// ---------- Cios ----------
let punchTimer = 0; // ile jeszcze trwa machniecie reka
let punchWait = 0;  // ile trzeba poczekac do nastepnego ciosu

// Cios: bije najblizszego potwora, jesli jest blisko
function punch() {
  if (punchWait > 0) return;
  punchWait = PUNCH_WAIT;
  punchTimer = 0.2;

  let target = null;
  let targetDist = PUNCH_RANGE;
  for (const monster of current.monsters) {
    if (monster.userData.dying) continue;
    const dist = Math.hypot(monster.position.x - player.position.x, monster.position.z - player.position.z);
    const tooHigh = Math.abs(monster.position.y - player.position.y) > 3; // za wysoko albo za nisko
    if (dist < targetDist && !tooHigh) {
      target = monster;
      targetDist = dist;
    }
  }
  if (!target) return;

  const toX = target.position.x - player.position.x;
  const toZ = target.position.z - player.position.z;
  player.rotation.y = Math.atan2(toX, toZ); // odwraca sie do potwora

  const data = target.userData;
  // Po super skoku cios zabiera 2 razy wiecej (jeden raz)
  let baseDamage = hasSword ? swordDamage : PUNCH_DAMAGE;
  // Miecz dzungli: cios w podskoku jest duzo mocniejszy
  if (jumpDamage > 0 && !onGround) baseDamage = Math.max(baseDamage, jumpDamage);
  const damage = baseDamage * (doubleHit ? 2 : 1);
  if (doubleHit) {
    doubleHit = false;
    showPower();
  }
  damageMonster(target, damage, player.position.x, player.position.z, 2.5);
}

// Zabiera potworowi serca. Uzywa tego Twoj cios i wiezyczka.
function damageMonster(monster, damage, fromX, fromZ, knockback) {
  const data = monster.userData;
  data.hp = Math.max(0, data.hp - damage);
  playGroan(data.baseScale > 1); // uderzony potwor jeczy
  data.hpBlocks.forEach((block, i) => { block.visible = i < data.hp; });
  if (data.hpBar) data.hpBar.scale.x = Math.max(0.001, data.hp / data.maxHp); // pasek bossa robi sie krotszy
  data.awake = true; // uderzony potwor z obozu budzi sie
  data.hitTimer = 0.15;
  if (data.hp === 0) {
    data.dying = true; // potwor znika
    // Nagroda za pokonanie potwora (nie wiecej niz pelne serca)
    hearts = Math.min(MAX_HEARTS, hearts + KILL_REWARD);
    showHearts();
    if (data.potion) {
      // Potwor mial miksture: teraz jest Twoja
      potions += 1;
      showPower();
      showMessage('Masz miksturę! Naciśnij Y, żeby ją wypić i latać.');
    }
    // Wiezyczki: 2 sztuki za 1 duzego potwora, za 2 magiczne albo za 5 malych
    const kind = data.baseScale > 1 ? 'big' : data.potion ? 'magic' : 'small';
    turretKills[kind] += 1;
    if (turretKills[kind] >= TURRET_KILLS[kind]) {
      turretKills[kind] = 0;
      turretsReady += TURRET_REWARD;
      showPower();
      showMessage('Masz ' + TURRET_REWARD + ' wieżyczki! Naciśnij P, żeby postawić.');
    }
    if (countKill(data.baseScale > 1)) {
      showMessage('Zadanie zrobione! Tarcza ochronna na 60 sekund!');
    }
    const huntKind = data.baseScale > 1 ? 'big' : data.potion ? 'magic' : data.bomber ? 'bomber' : 'small';
    if (countHunt(huntKind)) {
      showMessage('Łowy udane! Masz lepszą wieżyczkę (zabiera 5 serc)! Naciśnij O, żeby postawić.');
    }
    return;
  }
  // Potwor odlatuje do tylu
  const awayX = monster.position.x - fromX;
  const awayZ = monster.position.z - fromZ;
  const awayDist = Math.hypot(awayX, awayZ);
  if (awayDist > 0.001 && knockback > 0) {
    monster.position.x += (awayX / awayDist) * knockback;
    monster.position.z += (awayZ / awayDist) * knockback;
    if (!data.flying) pushOutOfObstacles(monster.position, 0.5);
  }
}

// ---------- Wiezyczki ----------
let turretsReady = 0;      // ile wiezyczek mozesz postawic
let betterTurretsReady = 0; // ile lepszych wiezyczek mozesz postawic
let betterTurretWait = 0;   // ile sekund trzeba jeszcze poczekac na nastepna lepsza wiezyczke
const turretKills = { big: 0, magic: 0, small: 0 }; // ile potworow pokonales od ostatniej nagrody

// Stawia wiezyczke przed bohaterem. P = zwykla, O = lepsza.
function placeTurret(better = false) {
  if ((better ? betterTurretsReady : turretsReady) <= 0) return;
  if (better && betterTurretWait > 0) {
    showMessage('Następną lepszą wieżyczkę postawisz za ' + Math.ceil(betterTurretWait) + ' sekund.');
    return;
  }
  const x = player.position.x + Math.sin(player.rotation.y) * 2;
  const z = player.position.z + Math.cos(player.rotation.y) * 2;
  if (better) betterTurretsReady -= 1;
  else turretsReady -= 1;
  showPower();

  const mesh = new THREE.Group();
  const base = makeBox(1, 1.1, 1, better ? 0xffc107 : 0x607d8b); // lepsza jest zlota
  base.position.y = 0.55;
  mesh.add(base);
  const head = new THREE.Group(); // glowa obraca sie w strone potwora
  head.position.y = 1.45;
  const dome = makeBox(0.8, 0.6, 0.8, 0x37474f);
  const barrel = better ? makeBox(0.32, 0.32, 1.3, 0x212121) : makeBox(0.2, 0.2, 1.1, 0x212121); // i ma grubsza lufe
  barrel.position.z = 0.7;
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: better ? 0xff1744 : 0x00e5ff }));
  light.position.y = 0.4;
  head.add(dome, barrel, light);
  mesh.add(head);
  // Pasek zycia wiezyczki
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: 0x00e676 }));
  bar.position.y = 2.4;
  mesh.add(bar);
  // Promien strzalu (widac go tylko przez chwile)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1), new THREE.MeshBasicMaterial({ color: 0xffea00 }));
  beam.visible = false;
  current.group.add(beam);

  mesh.position.set(x, 0, z);
  current.group.add(mesh);
  const obstacle = { x, z, half: 0.5 };
  current.obstacles.push(obstacle);
  current.turrets.push({ x, z, mesh, head, bar, beam, obstacle, hp: 1, reload: 0.5, beamTimer: 0, damage: better ? BETTER_TURRET_DAMAGE : TURRET_DAMAGE,
    better, life: better ? BETTER_TURRET_LIFE : TURRET_LIFE });
  showMessage(better ? 'Lepsza wieżyczka stoi! Jej strzał zabiera 5 serc.' : 'Wieżyczka stoi i strzela w potwory!');
}

// Szuka wiezyczki blisko podanego miejsca
function findTurretNear(position, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const turret of current.turrets) {
    const dist = Math.hypot(turret.x - position.x, turret.z - position.z);
    if (dist < bestDist) {
      best = turret;
      bestDist = dist;
    }
  }
  return best;
}

function updateTurrets(dt) {
  for (const turret of current.turrets) {
    // Promien znika po chwili
    if (turret.beamTimer > 0) {
      turret.beamTimer -= dt;
      if (turret.beamTimer <= 0) turret.beam.visible = false;
    }
    turret.bar.scale.x = Math.max(0.02, turret.hp);

    // Wiezyczka znika sama: zwykla po 2 minutach, lepsza po 5. W krainie bossa czas wiezyczek stoi.
    if (!current.info.bossOnly) turret.life -= dt;
    const tooOld = turret.life <= 0;
    if (tooOld && turret.better) {
      // Na nastepna lepsza wiezyczke trzeba poczekac 2 minuty
      betterTurretWait = BETTER_TURRET_WAIT;
      showPower();
    }

    // Zniszczona wiezyczka znika
    if (turret.hp <= 0 || tooOld) {
      current.group.remove(turret.mesh);
      current.group.remove(turret.beam);
      current.obstacles.splice(current.obstacles.indexOf(turret.obstacle), 1);
      turret.gone = true;
      showMessage(!tooOld ? 'Potwory zniszczyły wieżyczkę!'
        : turret.better ? 'Lepsza wieżyczka zniknęła. Następną postawisz za 2 minuty.' : 'Wieżyczka zniknęła po 2 minutach.');
      continue;
    }

    // Szuka najblizszego potwora
    let target = null;
    let targetDist = TURRET_RANGE;
    for (const monster of current.monsters) {
      if (monster.userData.dying) continue;
      const dist = Math.hypot(monster.position.x - turret.x, monster.position.z - turret.z);
      if (dist < targetDist) {
        target = monster;
        targetDist = dist;
      }
    }
    turret.reload -= dt;
    if (!target) continue;
    turret.head.rotation.y = Math.atan2(target.position.x - turret.x, target.position.z - turret.z);
    if (turret.reload > 0) continue;

    // Strzal!
    turret.reload = TURRET_RELOAD;
    const aimY = target.position.y + 1.2 * target.userData.baseScale;
    turret.beam.position.set((turret.x + target.position.x) / 2, (1.45 + aimY) / 2, (turret.z + target.position.z) / 2);
    turret.beam.lookAt(target.position.x, aimY, target.position.z);
    turret.beam.scale.z = Math.hypot(targetDist, aimY - 1.45);
    turret.beam.visible = true;
    turret.beamTimer = 0.12;
    damageMonster(target, turret.damage, turret.x, turret.z, 0.6);
  }
  current.turrets = current.turrets.filter(turret => !turret.gone);
}


// ---------- Bomby ----------
// Potwor rzuca bombe tam, gdzie teraz stoi bohater. Mozna uciec!
function throwBomb(monster) {
  const mesh = makeBomb();
  mesh.position.set(monster.position.x, monster.position.y + 1.6, monster.position.z);
  current.group.add(mesh);
  current.bombs.push({
    mesh, time: 0, blast: 0,
    fromX: monster.position.x, fromY: monster.position.y + 1.6, fromZ: monster.position.z,
    toX: player.position.x, toZ: player.position.z,
  });
}

function updateBombs(dt) {
  for (const bomb of current.bombs) {
    if (bomb.blast > 0) {
      // Wybuch rosnie i znika
      bomb.blast -= dt;
      const grow = 1 - Math.max(0, bomb.blast) / 0.3;
      bomb.mesh.scale.setScalar(0.3 + grow * 0.7);
      bomb.mesh.material.opacity = 0.8 * (1 - grow);
      if (bomb.blast <= 0) {
        current.group.remove(bomb.mesh);
        bomb.gone = true;
      }
      continue;
    }
    bomb.time += dt;
    const t = Math.min(1, bomb.time / BOMB_FLY_TIME);
    // Bomba leci lukiem
    bomb.mesh.position.set(
      bomb.fromX + (bomb.toX - bomb.fromX) * t,
      bomb.fromY * (1 - t) + Math.sin(t * Math.PI) * 4,
      bomb.fromZ + (bomb.toZ - bomb.fromZ) * t
    );
    bomb.mesh.rotation.x += dt * 8;
    if (t < 1) continue;

    // Bum! Bomba zamienia sie w pomaranczowy wybuch
    current.group.remove(bomb.mesh);
    const size = BOMB_RADIUS * 2;
    bomb.mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshBasicMaterial({ color: 0xff9100, transparent: true, opacity: 0.8 })
    );
    bomb.mesh.position.set(bomb.toX, 0.5, bomb.toZ);
    bomb.mesh.scale.setScalar(0.3);
    current.group.add(bomb.mesh);
    bomb.blast = 0.3;
    playBoom();
    const dist = Math.hypot(player.position.x - bomb.toX, player.position.z - bomb.toZ);
    if (dist < BOMB_RADIUS && player.position.y < 2.5 && safeTimer <= 0 && shieldTimer <= 0 && !gameOver && !untouchable) {
      hitPlayer(BOMB_DAMAGE);
    }
  }
  current.bombs = current.bombs.filter(bomb => !bomb.gone);
}

// ---------- Naboje bossa ----------
// Naboj leci prosto tam, gdzie stal bohater. Mozna odskoczyc!
function shootBullet(monster) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0xff9100 }));
  mesh.position.set(monster.position.x, monster.position.y + 1.3 * monster.userData.baseScale, monster.position.z);
  const dx = player.position.x - mesh.position.x;
  const dy = player.position.y + 1 - mesh.position.y;
  const dz = player.position.z - mesh.position.z;
  const length = Math.hypot(dx, dy, dz) || 1;
  current.group.add(mesh);
  current.bullets.push({
    mesh, life: 6,
    vx: (dx / length) * BOSS_BULLET_SPEED, vy: (dy / length) * BOSS_BULLET_SPEED, vz: (dz / length) * BOSS_BULLET_SPEED,
  });
  playBoom();
}

function updateBullets(dt) {
  for (const bullet of current.bullets) {
    bullet.life -= dt;
    bullet.mesh.position.x += bullet.vx * dt;
    bullet.mesh.position.y += bullet.vy * dt;
    bullet.mesh.position.z += bullet.vz * dt;
    bullet.mesh.rotation.x += dt * 6;
    bullet.mesh.rotation.y += dt * 6;
    const dist = Math.hypot(
      bullet.mesh.position.x - player.position.x,
      bullet.mesh.position.y - (player.position.y + 1),
      bullet.mesh.position.z - player.position.z
    );
    let gone = bullet.life <= 0 || bullet.mesh.position.y < -0.5;
    if (dist < 1 && !gameOver) {
      gone = true; // tarcza i chwila spokoju zatrzymuja naboj
      if (safeTimer <= 0 && shieldTimer <= 0 && !untouchable) hitPlayer(BOSS_BULLET_DAMAGE);
    }
    if (gone) {
      current.group.remove(bullet.mesh);
      bullet.gone = true;
    }
  }
  current.bullets = current.bullets.filter(bullet => !bullet.gone);
}

// ---------- Potwory: ruch i atak ----------
function updateMonsters(dt) {
  // Pokonane potwory kurcza sie i znikaja
  for (const monster of current.monsters) {
    if (!monster.userData.dying) continue;
    const size = monster.scale.x - dt * 4 * monster.userData.baseScale;
    if (size <= 0.05) {
      current.group.remove(monster);
      monster.userData.gone = true;
    } else {
      monster.scale.setScalar(size);
      monster.rotation.y += dt * 15;
    }
  }
  const monstersBefore = current.monsters.length;
  current.monsters = current.monsters.filter(m => !m.userData.gone);
  // Ostatni potwor pokonany: za chwile wroca nowe
  if (current.monsters.length === 0 && monstersBefore > 0) {
    if (current.info.bossOnly) {
      showMessage('Boss pokonany! Brawo!'); // boss juz nie wraca
    } else {
      current.respawnTimer = RESPAWN_TIME;
      showMessage('Wszystkie potwory pokonane! Za ' + RESPAWN_TIME + ' sekund przyjdą nowe.');
    }
  }
  if (current.respawnTimer > 0) {
    current.respawnTimer -= dt;
    if (current.respawnTimer <= 0 && current.monsters.length === 0) {
      addWorldMonsters(current, player.position.x, player.position.z, true);
      showMessage('Potwory wróciły!');
    }
  }

  for (const monster of current.monsters) {
    if (monster.userData.dying) continue;

    // Po ciosie potwor na chwile robi sie wiekszy
    if (monster.userData.hitTimer > 0) {
      monster.userData.hitTimer -= dt;
      monster.scale.setScalar(monster.userData.baseScale * (monster.userData.hitTimer > 0 ? 1.2 : 1));
    } else if (monster.scale.x < monster.userData.baseScale) {
      // Nowy potwor wyrasta z respawnu
      monster.scale.setScalar(Math.min(monster.userData.baseScale, monster.scale.x + dt * 2));
    }

    const toX = player.position.x - monster.position.x;
    const toZ = player.position.z - monster.position.z;
    const dist = Math.hypot(toX, toZ);

    // Potwor zlapal bohatera (mozna go przeskoczyc!)
    const reach = 0.9 + 0.5 * monster.userData.baseScale; // wielki potwor siega dalej
    const heightGap = Math.abs(player.position.y - monster.position.y);
    if (dist < reach && heightGap < 2.2 * monster.userData.baseScale && safeTimer <= 0 && shieldTimer <= 0 && !gameOver && !untouchable) {
      hitPlayer(monster.userData.damage);
      // Potwor odskakuje do tylu
      const away = dist > 0.001 ? 4 / dist : 0;
      monster.position.x -= toX * away;
      monster.position.z -= toZ * away;
      if (!monster.userData.flying) pushOutOfObstacles(monster.position, 0.5);
      continue;
    }

    // Potwor z obozu stoi w miejscu, dopoki nie podejdziesz blisko
    if (monster.userData.guard && !monster.userData.awake) {
      if (dist >= CAMP_WAKE) continue;
      monster.userData.awake = true;
    }

    const parts = monster.userData.parts;
    let mSwing = 0;
    // W wodzie potwor sie zanurza i jest wolniejszy
    const monsterInWater = isInWater(monster.position);
    // Potwor w podartym ubraniu jest z morza: na ladzie traci 1 serce co 2 sekundy
    if (monster.userData.ragged) {
      if (monsterInWater) {
        monster.userData.dryTimer = 0;
      } else {
        monster.userData.dryTimer += dt;
        if (monster.userData.dryTimer >= DRY_TIME) {
          monster.userData.dryTimer = 0;
          monster.userData.hp -= 1;
          monster.userData.hpBlocks.forEach((block, i) => { block.visible = i < monster.userData.hp; });
          monster.userData.hitTimer = 0.15;
          if (monster.userData.hp <= 0) {
            monster.userData.dying = true; // wyschnal i znika
            continue;
          }
        }
      }
    }

    // Potwor z mikstura wypija ja, kiedy Cie zobaczy, i zaczyna latac
    if (monster.userData.potion && !monster.userData.flying && dist < 22) monster.userData.flying = true;
    const flying = monster.userData.flying;
    if (flying) {
      // Leci na wysokosci bohatera (ale nie nizej niz troche nad ziemia)
      const targetY = Math.max(1.2, player.position.y) + Math.sin(monster.userData.walkTime * 0.5) * 0.2;
      monster.position.y += THREE.MathUtils.clamp(targetY - monster.position.y, -4 * dt, 4 * dt);
    } else {
      monster.position.y = monsterInWater ? WATER_DEPTH * monster.userData.baseScale : 0;
    }
    const monsterSpeed = flying ? POTION_MONSTER_SPEED
      : monsterInWater ? monster.userData.speed * 0.6 : monster.userData.speed;
    // Dokad idzie potwor: do bohatera albo do wiezyczki, jesli jest blizej
    let goX = toX;
    let goZ = toZ;
    let goDist = dist;
    let stopDist = reach - 0.2;
    let pounding = false;
    const turret = flying ? null : findTurretNear(monster.position, Math.min(dist, 10));
    if (monster.userData.boss) {
      // Boss strzela nabojami z lawy
      monster.userData.shootTimer -= dt;
      if (dist < BOSS_RANGE && monster.userData.shootTimer <= 0 && !gameOver) {
        monster.userData.shootTimer = BOSS_SHOT_WAIT;
        shootBullet(monster);
      }
    }
    if (monster.userData.bomber && !turret) {
      // Potwor z bombami trzyma sie z daleka i rzuca bombami
      stopDist = BOMB_KEEP;
      monster.userData.bombTimer -= dt;
      if (dist < BOMB_RANGE && monster.userData.bombTimer <= 0 && !gameOver) {
        monster.userData.bombTimer = BOMB_WAIT;
        throwBomb(monster);
      }
    }
    if (turret) {
      goX = turret.x - monster.position.x;
      goZ = turret.z - monster.position.z;
      goDist = Math.hypot(goX, goZ);
      stopDist = reach + 0.3;
      if (goDist <= stopDist + 0.4) {
        // Wali w wiezyczke. Duzy potwor niszczy ja w 20 sekund, 10 malych w 30 sekund.
        pounding = true;
        const big = monster.userData.baseScale > 1;
        turret.hp -= dt / (big ? TURRET_BIG_TIME : TURRET_SMALL_COUNT * TURRET_SMALL_TIME);
      }
    }
    if (goDist > stopDist) {
      monster.position.x += (goX / goDist) * monsterSpeed * dt;
      monster.position.z += (goZ / goDist) * monsterSpeed * dt;
      if (!flying) pushOutOfObstacles(monster.position, 0.5); // latajacy przelatuje nad wszystkim
      monster.userData.walkTime += dt * 8;
      mSwing = Math.sin(monster.userData.walkTime) * 0.6;
    } else if (pounding) {
      monster.userData.walkTime += dt * 14;
      mSwing = Math.sin(monster.userData.walkTime) * 1.5; // macha rekami, kiedy wali
    }
    monster.rotation.y = Math.atan2(goX, goZ);
    parts.legL.rotation.x = flying ? 0.5 : pounding ? 0 : mSwing;
    parts.legR.rotation.x = flying ? 0.5 : pounding ? 0 : -mSwing;
    // Rece wyciagniete do przodu, jak u potwora
    parts.armL.rotation.x = -1.3 - mSwing * 0.3;
    parts.armR.rotation.x = -1.3 + mSwing * 0.3;
  }
}

// ---------- Menu w domku ----------
const menuElement = document.getElementById('menu');
let menuOpen = false;

function openMenu() {
  menuOpen = true;
  keys.clear();
  fastKey = null;
  menuElement.style.display = 'flex';
}

function closeMenu() {
  menuOpen = false;
  menuElement.style.display = 'none';
}

// ---------- Klawiatura ----------
const keys = new Set();
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const lastTap = {};  // kiedy ostatnio kliknieto klawisz
let fastKey = null;  // klawisz, ktory wlaczyl szybki ruch
window.addEventListener('keydown', (e) => {
  // Dwa szybkie klikniecia klawisza ruchu = szybki ruch
  if (MOVE_KEYS.includes(e.code) && !e.repeat) {
    const now = performance.now();
    if (now - (lastTap[e.code] || 0) < 300) fastKey = e.code;
    lastTap[e.code] = now;
  }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (gameOver && e.code === 'Enter') location.reload();
  if (gameOver || e.repeat) return;

  // Jestesmy w domku: wybieramy swiat
  if (menuOpen) {
    if (TRAVEL_KEYS[e.code]) {
      closeMenu();
      goToWorld(TRAVEL_KEYS[e.code]);
    } else if (e.code === 'KeyT' || e.code === 'Escape') {
      closeMenu(); // wychodzimy z domku
    }
    return;
  }

  keys.add(e.code);
  if (e.code === 'KeyY') drinkPotion(); // Y = wypij miksture
  if (e.code === 'KeyP') placeTurret(); // P = postaw wiezyczke
  if (e.code === 'KeyO') placeTurret(true); // O = postaw lepsza wiezyczke
  if (e.code === 'KeyN') {
    // N = wlacz albo wylacz to, ze potwory nie moga Cie bic
    untouchable = !untouchable;
    showPower();
    showMessage(untouchable ? 'Teraz żaden potwór nie może Cię bić.' : 'Uwaga! Potwory znowu mogą Cię bić.');
  }
  // T = wejdz do domku
  if (e.code === 'KeyT' && nearDoor) {
    if (nearDoor.locked && !hasKey) showMessage('Zamknięte! Klucz jest ukryty w obozie potworów w dżungli.');
    else if (nearDoor.target) goToWorld(nearDoor.target);
    else openMenu();
  }
});
// Prawy klawisz myszki = cios
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousedown', (e) => {
  if (gameOver || menuOpen) return;
  if (e.button === 2) punch();
  if (e.button === 0) openChest(); // lewy klawisz myszki = otworz skrzynie
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === fastKey) fastKey = null;
});
window.addEventListener('blur', () => {
  keys.clear();
  fastKey = null;
});

// ---------- Petla gry ----------
const clock = new THREE.Clock();

function update(dt) {
  if (gameOver || menuOpen) return; // w domku gra czeka

  rememberPlace(dt);
  if (betterTurretWait > 0) {
    betterTurretWait -= dt;
    if (betterTurretWait <= 0) showPower();
  }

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

  const flyingNow = flyTimer > 0;
  const swimming = isInWater(player.position) && !flyingNow;
  const moving = dx !== 0 || dz !== 0;
  const fast = fastKey !== null && keys.has(fastKey);

  if (moving) {
    const len = Math.hypot(dx, dz);
    const speed = (swimming ? SWIM_SPEED : SPEED) * (fast ? FAST_BOOST : 1);
    player.position.x += (dx / len) * speed * dt;
    player.position.z += (dz / len) * speed * dt;
    player.rotation.y = Math.atan2(dx, dz); // patrzy tam, gdzie idzie
    walkTime += dt * (fast ? 18 : 12);
    swing = Math.sin(walkTime) * 0.8;
  } else {
    swing *= 0.8; // staje spokojnie
  }

  if (swimming) {
    // Plynie: kladzie sie na wodzie, macha rekami w kolko i kopie nogami
    const tilt = moving ? 1.1 : 0.15;
    player.rotation.x += (tilt - player.rotation.x) * Math.min(1, dt * 8);
    if (!moving) walkTime += dt * 3; // spokojnie utrzymuje sie na wodzie
    armL.rotation.x = moving ? -walkTime * 0.6 : Math.sin(walkTime) * 0.5 - 1.2;
    armR.rotation.x = moving ? -walkTime * 0.6 + Math.PI : -Math.sin(walkTime) * 0.5 - 1.2;
    legL.rotation.x = Math.sin(walkTime * 1.5) * 0.4;
    legR.rotation.x = -Math.sin(walkTime * 1.5) * 0.4;
  } else {
    player.rotation.x += (0 - player.rotation.x) * Math.min(1, dt * 10);
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing;
    armR.rotation.x = swing;
  }

  // Cios: prawa reka leci do przodu
  punchWait -= dt;
  if (punchTimer > 0) {
    punchTimer -= dt;
    // Z mieczem reka robi zamach z gory na dol
    armR.rotation.x = hasSword ? -2.7 + (1 - Math.max(0, punchTimer) / 0.2) * 1.9 : -1.7;
  }

  // Nie spadamy z mapy
  const limit = GROUND_SIZE / 2 - 0.5;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -limit, limit);
  if (player.position.y < 9) pushOutOfObstacles(player.position, 0.4); // wysoko w gorze przelatujesz nad wszystkim
  if (player.position.y < 2) checkCacti();

  // Skok
  const floorY = swimming ? WATER_DEPTH : 0; // w wodzie postac sie zanurza
  const spaceDown = keys.has('Space');
  if (flyingNow) {
    // Latanie: Spacja = w gore, bez Spacji powoli opadasz
    flyTimer -= dt;
    velocityY = 0;
    onGround = false;
    player.position.y = THREE.MathUtils.clamp(player.position.y + (spaceDown ? 6 : -1.5) * dt, 0, FLY_MAX_HEIGHT);
    armL.rotation.z = -1.3; // rece na boki jak skrzydla
    armR.rotation.z = 1.3;
    if (Math.ceil(flyTimer) !== flyShown) {
      flyShown = Math.ceil(flyTimer);
      showPower();
    }
  } else {
    armL.rotation.z = 0;
    armR.rotation.z = 0;
  }
  if (!flyingNow && spaceDown && onGround) {
    if (superJumps > 0 && !spaceHeld) {
      // Super skok az do sufitu! Po nim nastepny cios jest podwojny.
      velocityY = SUPER_JUMP;
      superJumps -= 1;
      doubleHit = true;
      showPower();
    } else {
      velocityY = swimming ? JUMP * 0.6 : JUMP; // z wody skacze sie nizej
    }
    onGround = false;
  }
  spaceHeld = spaceDown;
  if (!flyingNow) {
    velocityY -= GRAVITY * dt;
    player.position.y += velocityY * dt;
  }
  if (!flyingNow && player.position.y <= floorY) {
    player.position.y = floorY;
    velocityY = 0;
    onGround = true;
  }

  // Spokoj: jesli przez 5 sekund nikt Cie nie zaatakuje, wracaja 2 serca
  calmTimer += dt;
  if (calmTimer >= CALM_TIME) {
    calmTimer = 0;
    if (hearts < MAX_HEARTS) {
      hearts = Math.min(MAX_HEARTS, hearts + CALM_REWARD);
      showHearts();
    }
  }

  // Tarcza po otwarciu skrzyni
  if (shieldTimer > 0) shieldTimer -= dt;
  bubble.visible = shieldTimer > 0;
  const shieldText = shieldTimer > 0 ? '🛡️ ' + Math.ceil(shieldTimer) : '';
  if (shieldElement.textContent !== shieldText) shieldElement.textContent = shieldText;

  // Kiedy jestes w piramidzie, robi sie przezroczysta, zeby bylo Cie widac
  for (const p of current.pyramids) {
    const inside = Math.abs(player.position.x - p.x) < p.half && Math.abs(player.position.z - p.z) < p.half;
    if (inside !== p.faded) {
      p.faded = inside;
      p.material.transparent = inside;
      p.material.opacity = inside ? 0.25 : 1;
      p.material.needsUpdate = true;
    }
  }

  updatePickups(dt);
  updateKey(dt);
  updateGuide(dt);
  updateSpawners(dt);
  updateTurrets(dt);
  updateMonsters(dt);
  updateBombs(dt);
  updateBullets(dt);

  // Czy stoimy przy domku albo przy skrzyni?
  nearDoor = findNearDoor();
  messageTimer -= dt;
  if (messageTimer > 0) {
    showHint(messageText);
  } else if (nearDoor) {
    showHint(nearDoor.locked
      ? (hasKey ? 'Naciśnij T, żeby iść do bossa' : 'Czarny domek jest zamknięty. Potrzebny jest klucz!')
      : nearDoor.target
      ? 'Naciśnij T, żeby wrócić do świata: ' + WORLD_INFO[nearDoor.target].title
      : 'Naciśnij T, żeby wejść do domku');
  } else if (findNearChest()) {
    showHint('Naciśnij lewy klawisz myszki, żeby otworzyć skrzynię');
  } else {
    showHint('');
  }

  // Slonce idzie za bohaterem, zeby cien byl wszedzie
  sun.position.set(player.position.x + 10, 20, player.position.z + 8);
  sun.target.position.set(player.position.x, 0, player.position.z);

  // Kamera idzie za bohaterem
  camera.position.set(player.position.x, player.position.y + 8, player.position.z + 12);
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
}

goToWorld('wioska');
safeTimer = 0;
showPower();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});
