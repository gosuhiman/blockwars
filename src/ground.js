// Ziemia: wielkosc mapy, wolne miejsca, przeszkody i woda.
import * as THREE from 'three';
import { game } from './state.js';
import { rand } from './helpers.js';

export const GROUND_SIZE = 120;  // wielkosc mapy
export const WATER_DEPTH = -0.9; // jak gleboko zanurza sie postac w wodzie

// Szuka wolnego miejsca na mapie: nie na srodku i nie na innych rzeczach
export function findSpot(world, awayFromStart, space, margin = 6) {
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

// Stawia potwora daleko od podanego miejsca
export function placeFarFrom(thing, x, z) {
  const limit = GROUND_SIZE / 2 - 2;
  // Przy brzegu mapy probuje kilka razy, zeby potwor nie stanal za blisko
  for (let tries = 0; tries < 20; tries++) {
    const angle = rand(0, Math.PI * 2);
    const distance = rand(20, 45);
    thing.position.set(
      THREE.MathUtils.clamp(x + Math.cos(angle) * distance, -limit, limit),
      0,
      THREE.MathUtils.clamp(z + Math.sin(angle) * distance, -limit, limit)
    );
    if (Math.hypot(thing.position.x - x, thing.position.z - z) >= 12) break;
  }
}

// Nie pozwala wyjsc poza mape
export function keepOnMap(position) {
  const limit = GROUND_SIZE / 2 - 0.5;
  position.x = THREE.MathUtils.clamp(position.x, -limit, limit);
  position.z = THREE.MathUtils.clamp(position.z, -limit, limit);
}

// Wypycha postac z domkow, drzew i skal, zeby przez nie nie przechodzila
export function pushOutOfObstacles(position, radius) {
  for (const o of game.current.obstacles) {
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

// Czy to miejsce jest w wodzie? (tylko w swiecie z woda, poza wyspami)
export function isInWater(position) {
  if (!game.current.info.water) return false;
  return game.current.islands.every(i => Math.hypot(position.x - i.x, position.z - i.z) > i.radius);
}
