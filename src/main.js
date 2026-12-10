// Start gry i glowna petla. Ten plik tylko laczy pozostale pliki w calosc:
//   engine.js    - scena, kamera, swiatlo          state.js   - stan gry (serca, rzeczy, swiat)
//   hero.js      - bohater                         health.js  - serca bohatera
//   monsters/    - potwory i ich rodzaje           worlds/    - opisy swiatow
//   world.js     - budowanie i zmiana swiata       props.js   - rzeczy na mapie
//   turrets.js, chests.js, pickups.js, spawners.js, projectiles.js, guide.js - mechaniki
//   rewards.js   - nagrody za potwory              rewind.js  - powrot po przegranej
//   hud.js       - napisy na ekranie               input.js, menu.js - klawisze i menu
import * as THREE from 'three';
import { scene, camera, renderer, followWithCamera } from './engine.js';
import { game } from './state.js';
import { player, updateHero, showBubble } from './hero.js';
import { updateCalm, updateShield } from './health.js';
import { showHint, showPower, showHearts, currentMessage } from './hud.js';
import { updateMonsters } from './monsters/monsters.js';
import { updateBombs, updateBullets } from './projectiles.js';
import { updateTurrets, updateTurretWait } from './turrets.js';
import { updatePickups, updateKey } from './pickups.js';
import { updateSpawners } from './spawners.js';
import { updateGuide } from './guide.js';
import { updatePyramids } from './props.js';
import { findNearChest } from './chests.js';
import { findNearDoor, goToWorld, updateRespawn } from './world.js';
import { rememberPlace } from './rewind.js';
import { WORLDS, START_WORLD } from './worlds/index.js';
import './rewards.js';
import './input.js';

// Napis na dole ekranu: wazna wiadomosc albo podpowiedz, co nacisnac
function updateHints(dt) {
  const message = currentMessage(dt);
  const door = findNearDoor();
  if (message) {
    showHint(message);
  } else if (door) {
    showHint(door.locked
      ? (game.hasKey ? 'Naciśnij T, żeby iść do bossa' : 'Czarny domek jest zamknięty. Potrzebny jest klucz!')
      : door.target
      ? 'Naciśnij T, żeby wrócić do świata: ' + WORLDS[door.target].title
      : 'Naciśnij T, żeby wejść do domku');
  } else if (findNearChest()) {
    showHint('Naciśnij lewy klawisz myszki, żeby otworzyć skrzynię');
  } else {
    showHint('');
  }
}

// Jeden krok gry. dt = ile sekund minelo od poprzedniego kroku.
export function update(dt) {
  if (game.menuOpen) return; // w domku gra czeka

  rememberPlace(dt);
  updateTurretWait(dt);
  updateHero(dt);
  updateCalm(dt);
  updateShield(dt);
  showBubble();
  updatePyramids();
  updatePickups(dt);
  updateKey(dt);
  updateGuide(dt);
  updateSpawners(dt);
  updateTurrets(dt);
  updateMonsters(dt);
  updateRespawn(dt);
  updateBombs(dt);
  updateBullets(dt);
  updateHints(dt);
  followWithCamera(player.position);
}

goToWorld(START_WORLD);
game.safeTimer = 0;
showHearts();
showPower();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
});
