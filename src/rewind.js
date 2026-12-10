// Powrot po przegranej: kiedy bohater straci wszystkie serca, wraca tam, gdzie byl 3 minuty temu.
import { game, MAX_HEARTS } from './state.js';
import { on } from './events.js';
import { player } from './hero.js';
import { showHearts, showMessage } from './hud.js';
import { goToWorld, moveMonstersAway } from './world.js';

const BACK_TIME = 180;    // o ile sekund cofasz sie, kiedy potwor Cie pokona (3 minuty)
const BACK_SAFE_TIME = 3; // ile sekund spokoju po powrocie
let playTime = 0;         // ile sekund trwa juz gra
const trail = [];         // gdzie byl bohater w kazdej sekundzie

// Co sekunde zapisuje, gdzie jest bohater
export function rememberPlace(dt) {
  playTime += dt;
  const last = trail[trail.length - 1];
  if (last && playTime - last.time < 1) return;
  trail.push({ time: playTime, world: game.current.name, x: player.position.x, z: player.position.z });
  // Starsze miejsca niz sprzed 3 minut nie sa potrzebne (zostaje jedno, do ktorego wracamy)
  while (trail.length > 1 && trail[1].time <= playTime - BACK_TIME) trail.shift();
}

// Potwor Cie pokonal: wracasz tam, gdzie byles 3 minuty temu, z pelnymi sercami
on('heroDefeated', () => {
  const spot = trail[0]; // najstarsze zapisane miejsce
  if (spot) {
    if (spot.world !== game.current.name) goToWorld(spot.world);
    player.position.set(spot.x, 0, spot.z);
  }
  game.velocityY = 0;
  game.hearts = MAX_HEARTS;
  game.safeTimer = BACK_SAFE_TIME;
  showHearts();
  moveMonstersAway();
  showMessage('Potwór Cię pokonał! Wracasz tam, gdzie byłeś 3 minuty temu.');
});
