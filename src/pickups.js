// Rzeczy do zbierania: serduszka i klucz. Wystarczy na nie wejsc.
import * as THREE from 'three';
import { game, MAX_HEARTS } from './state.js';
import { makeBox } from './helpers.js';
import { findSpot } from './ground.js';
import { player } from './hero.js';
import { showHearts, showPower, showMessage } from './hud.js';

const PICKUP_COUNT = 15;     // ile serduszek lezy w kazdym swiecie
const PICKUP_BACK_TIME = 30; // po ilu sekundach zebrane serduszko pojawia sie w nowym miejscu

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

// Rozklada serduszka po calym swiecie
export function addHeartPickups(world) {
  for (let i = 0; i < PICKUP_COUNT; i++) {
    const spot = findSpot(world, 4, 1.5);
    if (!spot) continue;
    const mesh = makeHeart();
    mesh.position.set(spot.x, 1, spot.z);
    world.group.add(mesh);
    world.pickups.push({ mesh, hiddenTimer: 0 });
  }
}

// Kladzie w swiecie klucz do bossa
export function addKey(world, x, z) {
  const mesh = makeKey();
  mesh.position.set(x, 1, z);
  world.group.add(mesh);
  world.key = { mesh, x, z, taken: false };
}

// Serduszka kreca sie, a kiedy na nie wejdziesz, dostajesz 1 serce
export function updatePickups(dt) {
  for (const pickup of game.current.pickups) {
    if (pickup.hiddenTimer > 0) {
      pickup.hiddenTimer -= dt;
      if (pickup.hiddenTimer <= 0) {
        // Serduszko wraca w nowym miejscu
        const spot = findSpot(game.current, 0, 1.5);
        if (spot) pickup.mesh.position.set(spot.x, 1, spot.z);
        pickup.mesh.visible = true;
      }
      continue;
    }
    pickup.mesh.rotation.y += dt * 2;
    pickup.mesh.position.y = 1 + Math.sin(performance.now() / 300 + pickup.mesh.position.x) * 0.15;
    const dist = Math.hypot(player.position.x - pickup.mesh.position.x, player.position.z - pickup.mesh.position.z);
    if (dist < 1 && game.hearts < MAX_HEARTS) {
      game.hearts += 1;
      showHearts();
      pickup.mesh.visible = false;
      pickup.hiddenTimer = PICKUP_BACK_TIME;
    }
  }
}

// Klucz do bossa kreci sie i czeka, az bohater na niego wejdzie
export function updateKey(dt) {
  const key = game.current.key;
  if (!key || key.taken) return;
  key.mesh.rotation.y += dt * 2;
  if (Math.hypot(player.position.x - key.x, player.position.z - key.z) < 1.3 && player.position.y < 2) {
    key.taken = true;
    key.mesh.visible = false;
    game.hasKey = true;
    showPower();
    showMessage('Masz klucz do bossa! Idź do czarnego domku z kratami.');
  }
}
