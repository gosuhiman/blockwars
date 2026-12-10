// Rzeczy na mapie: domki, drzewa, skaly, kaktusy, piramidy, wyspy, kolumny i swiatla.
// Kazda funkcja "add..." stawia jedna rzecz w podanym swiecie.
import * as THREE from 'three';
import { game } from './state.js';
import { makeBox, pick, rand } from './helpers.js';
import { addChest } from './chests.js';
import { player } from './hero.js';

export const HOUSE_SIZE = 4;    // szerokosc domku
const WALL_COLORS = [0xf5deb3, 0xffe082, 0xffab91, 0xb3e5fc, 0xe1bee7, 0xffffff];
const ROOF_COLORS = [0xb71c1c, 0x6d4c41, 0x37474f];
const MENU_SIGN = 0x9c27b0;     // fioletowa tabliczka: w tym domku wybierasz swiat

// Domek. "target" mowi, do jakiego swiata prowadzi (bez niego w srodku wybierasz swiat),
// a "signColor" to kolor tabliczki nad drzwiami.
export function addHouse(world, x, z, target = null, signColor = MENU_SIGN) {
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
  const sign = makeBox(1.1, 0.5, 0.12, signColor);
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
export function addBeacon(world, x, z, color) {
  const beacon = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 40, 1.2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  beacon.position.set(x, 26, z);
  world.group.add(beacon);
}

// Czarny domek z kratami. Prowadzi do swiata "target", ale trzeba miec klucz.
export function addLockedHouse(world, x, z, target, signColor) {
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
  const sign = makeBox(1.1, 0.5, 0.12, signColor);
  sign.position.set(0, 2.2, HOUSE_SIZE / 2);
  house.add(sign);
  // Okna swieca na czerwono zza krat
  for (const wx of [-1.3, 1.3]) {
    const windowBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), new THREE.MeshBasicMaterial({ color: 0xb71c1c }));
    windowBox.position.set(wx, 1.6, HOUSE_SIZE / 2);
    house.add(windowBox);
  }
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
  world.doors.push({ x, z, half: HOUSE_SIZE / 2, target, locked: true });
}

export function addCactus(world, x, z) {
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
export function addPyramid(world, x, z, size) {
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

// Kiedy jestes w piramidzie, robi sie przezroczysta, zeby bylo Cie widac
export function updatePyramids() {
  for (const p of game.current.pyramids) {
    const inside = Math.abs(player.position.x - p.x) < p.half && Math.abs(player.position.z - p.z) < p.half;
    if (inside !== p.faded) {
      p.faded = inside;
      p.material.transparent = inside;
      p.material.opacity = inside ? 0.25 : 1;
      p.material.needsUpdate = true;
    }
  }
}

export function addRock(world, x, z) {
  const size = rand(0.7, 1.6);
  const rock = makeBox(size, size * 0.7, size, 0x8d8d8d);
  rock.position.set(x, size * 0.35, z);
  rock.rotation.y = rand(0, Math.PI);
  world.group.add(rock);
  world.obstacles.push({ x, z, half: size / 2 });
}

export function addJungleTree(world, x, z) {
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

export function addBush(world, x, z) {
  const size = rand(0.6, 1.2);
  const bush = makeBox(size * 1.4, size, size * 1.4, pick([0x2fa84a, 0x43c463, 0x1f8f3a]));
  bush.position.set(x, size / 2, z);
  world.group.add(bush); // przez krzaki mozna przechodzic
}

export function addPalm(world, x, z) {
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

export function addIsland(world, x, z, radius) {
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

export function addPillar(world, x, z) {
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
