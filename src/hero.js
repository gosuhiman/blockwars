// Bohater: jak wyglada, jak biega, skacze, plywa, lata i bije.
import * as THREE from 'three';
import { scene } from './engine.js';
import { makeBox, makeLimb } from './helpers.js';
import { game } from './state.js';
import { keys, fast } from './keys.js';
import { isInWater, keepOnMap, pushOutOfObstacles, WATER_DEPTH } from './ground.js';
import { hitPlayer } from './health.js';
import { showPower, showMessage } from './hud.js';
import { damageMonster } from './monsters/damage.js';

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

// Niebieska banka dookola bohatera, kiedy dziala tarcza
const bubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.3, depthWrite: false })
);
bubble.position.y = 1;
bubble.visible = false;
player.add(bubble);

export { player };

// Zaklada bohaterowi miecz ze skrzyni. "reward" to jeden z mieczy z chests.js.
export function equipSword(reward) {
  blade.material.color.set(reward.blade);
  blade.material.emissive.set(reward.glow);
  guard.material.color.set(reward.guard);
  gems.visible = reward.gems === true;
  sword.visible = true;
}

export function showBubble() {
  bubble.visible = game.shieldTimer > 0;
}

// ---------- Ruch ----------
const SPEED = 6;          // jak szybko biega
const JUMP = 8;           // jak wysoko skacze
const GRAVITY = 20;       // jak mocno ciagnie w dol
const SWIM_SPEED = 3.5;   // jak szybko plywa
const FAST_BOOST = 1.8;   // ile razy szybciej po dwoch szybkich kliknieciach
const SUPER_JUMP = 17;    // jak mocny jest super skok (zwykly to 8)
const FLY_TIME = 10;      // ile sekund latasz po wypiciu mikstury
const FLY_MAX_HEIGHT = 14; // jak wysoko mozna wleciec
let walkTime = 0; // do machania rekami i nogami
let swing = 0;
let spaceHeld = false;
let flyShown = 0;

// Stawia bohatera na ziemi w podanym miejscu
export function putHeroAt(x, z) {
  player.position.set(x, 0, z);
  game.velocityY = 0;
  game.onGround = true;
}

// Wypij miksture i lataj
export function drinkPotion() {
  if (game.potions <= 0 || game.flyTimer > 0) return;
  game.potions -= 1;
  game.flyTimer = FLY_TIME;
  game.velocityY = 0;
  showMessage('Latasz! Trzymaj Spację, żeby lecieć w górę.');
  showPower();
}

export function updateHero(dt) {
  // Po zlapaniu bohater chwile mruga i jest bezpieczny
  if (game.safeTimer > 0) {
    game.safeTimer -= dt;
    player.visible = game.safeTimer <= 0 || Math.floor(game.safeTimer * 10) % 2 === 0;
  }

  let dx = 0;
  let dz = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dz -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) dz += 1;

  const flyingNow = game.flyTimer > 0;
  const swimming = isInWater(player.position) && !flyingNow;
  const moving = dx !== 0 || dz !== 0;
  const isFast = fast.key !== null && keys.has(fast.key);

  if (moving) {
    const len = Math.hypot(dx, dz);
    const speed = (swimming ? SWIM_SPEED : SPEED) * (isFast ? FAST_BOOST : 1);
    player.position.x += (dx / len) * speed * dt;
    player.position.z += (dz / len) * speed * dt;
    player.rotation.y = Math.atan2(dx, dz); // patrzy tam, gdzie idzie
    walkTime += dt * (isFast ? 18 : 12);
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
    armR.rotation.x = game.hasSword ? -2.7 + (1 - Math.max(0, punchTimer) / 0.2) * 1.9 : -1.7;
  }

  // Nie spadamy z mapy
  keepOnMap(player.position);
  if (player.position.y < 9) pushOutOfObstacles(player.position, 0.4); // wysoko w gorze przelatujesz nad wszystkim
  if (player.position.y < 2) checkCacti();

  // Skok
  const floorY = swimming ? WATER_DEPTH : 0; // w wodzie postac sie zanurza
  const spaceDown = keys.has('Space');
  if (flyingNow) {
    // Latanie: Spacja = w gore, bez Spacji powoli opadasz
    game.flyTimer -= dt;
    game.velocityY = 0;
    game.onGround = false;
    player.position.y = THREE.MathUtils.clamp(player.position.y + (spaceDown ? 6 : -1.5) * dt, 0, FLY_MAX_HEIGHT);
    armL.rotation.z = -1.3; // rece na boki jak skrzydla
    armR.rotation.z = 1.3;
    if (Math.ceil(game.flyTimer) !== flyShown) {
      flyShown = Math.ceil(game.flyTimer);
      showPower();
    }
  } else {
    armL.rotation.z = 0;
    armR.rotation.z = 0;
  }
  if (!flyingNow && spaceDown && game.onGround) {
    if (game.superJumps > 0 && !spaceHeld) {
      // Super skok az do sufitu! Po nim nastepny cios jest podwojny.
      game.velocityY = SUPER_JUMP;
      game.superJumps -= 1;
      game.doubleHit = true;
      showPower();
    } else {
      game.velocityY = swimming ? JUMP * 0.6 : JUMP; // z wody skacze sie nizej
    }
    game.onGround = false;
  }
  spaceHeld = spaceDown;
  if (!flyingNow) {
    game.velocityY -= GRAVITY * dt;
    player.position.y += game.velocityY * dt;
  }
  if (!flyingNow && player.position.y <= floorY) {
    player.position.y = floorY;
    game.velocityY = 0;
    game.onGround = true;
  }
}

// ---------- Kaktusy ----------
const CACTUS_DAMAGE = 5; // ile serc zabiera kaktus

// Jesli bohater dotknie kaktusa, traci serca i odskakuje
function checkCacti() {
  if (game.safeTimer > 0) return;
  for (const cactus of game.current.cacti) {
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

// ---------- Cios ----------
const PUNCH_DAMAGE = 2;    // ile serc zabiera Twoj cios bez miecza
const PUNCH_RANGE = 3;     // jak daleko siega cios
const PUNCH_WAIT = 0.35;   // ile sekund miedzy ciosami
let punchTimer = 0; // ile jeszcze trwa machniecie reka
let punchWait = 0;  // ile trzeba poczekac do nastepnego ciosu

// Cios: bije najblizszego potwora, jesli jest blisko
export function punch() {
  if (punchWait > 0) return;
  punchWait = PUNCH_WAIT;
  punchTimer = 0.2;

  let target = null;
  let targetDist = PUNCH_RANGE;
  for (const monster of game.current.monsters) {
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

  let baseDamage = game.hasSword ? game.swordDamage : PUNCH_DAMAGE;
  // Miecz dzungli: cios w podskoku jest duzo mocniejszy
  if (game.jumpDamage > 0 && !game.onGround) baseDamage = Math.max(baseDamage, game.jumpDamage);
  // Po super skoku cios zabiera 2 razy wiecej (jeden raz)
  const damage = baseDamage * (game.doubleHit ? 2 : 1);
  if (game.doubleHit) {
    game.doubleHit = false;
    showPower();
  }
  damageMonster(target, damage, player.position.x, player.position.z, 2.5);
}
