// Strzalki na podlodze: zolte strzalki przed bohaterem pokazuja droge do klucza,
// a kiedy juz go masz, do zamknietego domku.
import * as THREE from 'three';
import { scene } from './engine.js';
import { game } from './state.js';
import { player } from './hero.js';

const GUIDE_ARROWS = 3;      // ile strzalek widac naraz
const GUIDE_STOP = 5;        // tak blisko celu strzalki znikaja
export const guideArrows = [];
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

export function updateGuide(dt) {
  const world = game.current;
  // Cel: klucz, a kiedy juz go masz, zamkniety domek
  let target = null;
  if (world.key && !world.key.taken) target = world.key;
  else if (game.hasKey) target = world.doors.find(door => door.locked) || null;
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
