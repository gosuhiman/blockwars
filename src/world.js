// Swiaty: budowanie mapy, przechodzenie miedzy swiatami i powrot potworow.
// Opisy swiatow sa w folderze worlds/.
import * as THREE from 'three';
import { scene } from './engine.js';
import { game } from './state.js';
import { on } from './events.js';
import { GROUND_SIZE, placeFarFrom } from './ground.js';
import { player, putHeroAt } from './hero.js';
import { showMessage, showWorldTitle } from './hud.js';
import { addMonster } from './monsters/monsters.js';
import { addHeartPickups } from './pickups.js';
import { addHouse } from './props.js';
import { WORLDS, START_WORLD } from './worlds/index.js';

const RESPAWN_TIME = 10;   // po ilu sekundach wracaja potwory, kiedy pokonasz wszystkie w swiecie
const ARRIVAL_SAFE_TIME = 2; // chwila spokoju po wejsciu do swiata

// Buduje caly swiat: ziemie, rzeczy na mapie, domki i potwory
function buildWorld(name) {
  const info = WORLDS[name];
  if (!info) throw new Error('Nie ma takiego swiata: ' + name);
  const world = {
    name, info, group: new THREE.Group(),
    obstacles: [], doors: [], monsters: [], islands: [], cacti: [], pyramids: [], spawners: [],
    chests: [], pickups: [], turrets: [], bombs: [], bullets: [],
    key: null, respawnTimer: 0, lastPosition: null,
  };

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(GROUND_SIZE, 1, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: info.ground })
  );
  ground.position.y = -0.5;
  ground.receiveShadow = true;
  world.group.add(ground);

  // Domek powrotny do wioski, zaraz obok miejsca startu
  if (info.returnHouse !== false) addHouse(world, 0, -8, START_WORLD, WORLDS[START_WORLD].sign);

  info.build(world);
  addHeartPickups(world);
  addWorldMonsters(world, 0, 0, false);
  return world;
}

// Wstawia do swiata wszystkie jego potwory, daleko od podanego miejsca
function addWorldMonsters(world, x, z, grow) {
  for (const [typeName, count] of Object.entries(world.info.monsters)) {
    for (let i = 0; i < count; i++) {
      const monster = addMonster(world, typeName, 0, 0);
      placeFarFrom(monster, x, z);
      if (grow) monster.scale.setScalar(0.1); // nowe potwory wyrastaja z ziemi
    }
  }
}

// Potwory, ktore stoja za blisko bohatera, odsuwamy
export function moveMonstersAway() {
  for (const monster of game.current.monsters) {
    if (monster.userData.guard && !monster.userData.awake) continue; // pilnujace potwory zostaja na miejscu
    if (Math.hypot(monster.position.x - player.position.x, monster.position.z - player.position.z) < 12) {
      placeFarFrom(monster, player.position.x, player.position.z);
    }
  }
}

export function goToWorld(name) {
  if (game.current) {
    game.current.lastPosition = player.position.clone();
    scene.remove(game.current.group);
  }
  if (!game.worlds[name]) game.worlds[name] = buildWorld(name);
  const world = game.worlds[name];
  game.current = world;
  scene.add(world.group);
  scene.background = new THREE.Color(world.info.sky);
  showWorldTitle(world.info.title);

  // Wracamy tam, gdzie bylismy ostatnio, albo na srodek mapy
  if (world.lastPosition) putHeroAt(world.lastPosition.x, world.lastPosition.z);
  else putHeroAt(0, 0);
  game.safeTimer = ARRIVAL_SAFE_TIME;

  moveMonstersAway();
  if (world.info.arrivalMessage) showMessage(world.info.arrivalMessage());
}

// Szuka domku, przy ktorym stoi bohater
export function findNearDoor() {
  for (const door of game.current.doors) {
    const reach = door.half + 1.5;
    if (Math.abs(player.position.x - door.x) < reach && Math.abs(player.position.z - door.z) < reach) {
      return door;
    }
  }
  return null;
}

// ---------- Powrot potworow ----------
// Ostatni potwor pokonany: za chwile wroca nowe (chyba ze w tym swiecie potwory nie wracaja)
on('worldCleared', world => {
  if (world.info.monstersReturn === false) {
    showMessage(world.info.clearedMessage ?? 'Wszystkie potwory pokonane!');
    return;
  }
  world.respawnTimer = RESPAWN_TIME;
  showMessage('Wszystkie potwory pokonane! Za ' + RESPAWN_TIME + ' sekund przyjdą nowe.');
});

export function updateRespawn(dt) {
  const world = game.current;
  if (world.respawnTimer <= 0) return;
  world.respawnTimer -= dt;
  if (world.respawnTimer <= 0 && world.monsters.length === 0) {
    addWorldMonsters(world, player.position.x, player.position.z, true);
    showMessage('Potwory wróciły!');
  }
}
