// Dzungla: gesty las, skrzynia z mieczem dzungli, oboz potworow z kluczem i czarny domek do bossa.
import * as THREE from 'three';
import { game } from '../state.js';
import { makeBox, rand } from '../helpers.js';
import { findSpot } from '../ground.js';
import { addBeacon, addBush, addJungleTree, addLockedHouse } from '../props.js';
import { addChest } from '../chests.js';
import { addKey } from '../pickups.js';
import { addMonster } from '../monsters/monsters.js';
import boss from './boss.js';

// Oboz potworow: tyle potworow pilnuje klucza do bossa
const CAMP = { big: 20, bomber: 30, magic: 40, normal: 50 };
const CAMP_X = 34;         // gdzie jest oboz (w prawo i w gore ekranu)
const CAMP_Z = -34;
const CAMP_SPACE = 2.2;    // jak daleko od siebie stoja potwory w obozie
const BOSS_HOUSE_X = -34;  // gdzie stoi czarny domek z kratami (w lewo i w gore ekranu)
const BOSS_HOUSE_Z = -30;

// Oboz: potwory stoja w rzedach, a w srodku jest namiot z kluczem
function addCamp(world) {
  const kinds = [];
  for (const [typeName, count] of Object.entries(CAMP)) {
    for (let i = 0; i < count; i++) kinds.push(typeName);
  }
  kinds.sort(() => Math.random() - 0.5); // rodzaje sa wymieszane
  // Kwadrat tak duzy, zeby zmiescily sie wszystkie potwory i 4 wolne miejsca w srodku na klucz
  const side = Math.ceil(Math.sqrt(kinds.length + 4));
  const middle = (side - 1) / 2;
  for (let i = 0; i < side; i++) {
    for (let j = 0; j < side; j++) {
      if (Math.abs(i - middle) < 1 && Math.abs(j - middle) < 1) continue; // srodek zostaje pusty
      const typeName = kinds.pop();
      if (!typeName) continue;
      const monster = addMonster(world, typeName, CAMP_X + (i - middle) * CAMP_SPACE, CAMP_Z + (j - middle) * CAMP_SPACE);
      monster.userData.guard = true;  // pilnuje obozu
      monster.userData.awake = false; // stoi, dopoki Cie nie zauwazy
      monster.rotation.y = rand(0, Math.PI * 2);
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

  addKey(world, CAMP_X, CAMP_Z);
}

export default {
  name: 'dzungla',
  title: 'Dżungla', emoji: '🌴', travelKey: 'KeyF',
  sky: 0xa5d6a7, ground: 0x2e7d32, sign: 0x1b5e20,
  monsters: { normal: 5, big: 3, magic: 2, bomber: 1 },

  // Po wejsciu do dzungli podpowiadamy, gdzie isc
  arrivalMessage() {
    return game.hasKey
      ? 'Masz klucz! Czarny domek z kratami stoi pod czerwonym światłem.'
      : 'Szukaj obozu potworów pod złotym światłem. W namiocie jest klucz do bossa!';
  },

  build(world) {
    // Najpierw zostawiamy puste miejsce na oboz potworow, potem stawiamy czarny domek z kratami
    const campSpace = { x: CAMP_X, z: CAMP_Z, half: 16 };
    world.obstacles.push(campSpace);
    addLockedHouse(world, BOSS_HOUSE_X, BOSS_HOUSE_Z, boss.name, boss.sign);
    addBeacon(world, BOSS_HOUSE_X, BOSS_HOUSE_Z, 0xff1744); // czerwone swiatlo nad domkiem

    // Skrzynia z mieczem dzungli stoi na kamiennej plycie gdzies w dzungli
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
  },
};
