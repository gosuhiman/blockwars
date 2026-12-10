// Klawiatura i myszka: co sie dzieje po wcisnieciu klawisza.
// Zeby dodac nowy klawisz, dopisz go do KEY_ACTIONS.
import { game } from './state.js';
import { keys, fast, releaseAllKeys } from './keys.js';
import { drinkPotion, punch } from './hero.js';
import { toggleUntouchable } from './health.js';
import { showMessage } from './hud.js';
import { placeTurret } from './turrets.js';
import { openChest } from './chests.js';
import { findNearDoor, goToWorld } from './world.js';
import { openMenu, pressMenuKey } from './menu.js';

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
const lastTap = {};  // kiedy ostatnio kliknieto klawisz

// T = wejdz do domku, przy ktorym stoisz
function useDoor() {
  const door = findNearDoor();
  if (!door) return;
  if (door.locked && !game.hasKey) showMessage('Zamknięte! Klucz jest ukryty w obozie potworów w dżungli.');
  else if (door.target) goToWorld(door.target);
  else openMenu();
}

const KEY_ACTIONS = {
  KeyY: drinkPotion,              // Y = wypij miksture
  KeyP: () => placeTurret(false), // P = postaw wiezyczke
  KeyO: () => placeTurret(true),  // O = postaw lepsza wiezyczke
  KeyI: toggleUntouchable,        // I = potwory nie moga Cie bic (albo znowu moga)
  KeyT: useDoor,                  // T = wejdz do domku
};

window.addEventListener('keydown', (e) => {
  // Dwa szybkie klikniecia klawisza ruchu = szybki ruch
  if (MOVE_KEYS.includes(e.code) && !e.repeat) {
    const now = performance.now();
    if (now - (lastTap[e.code] || 0) < 300) fast.key = e.code;
    lastTap[e.code] = now;
  }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;

  // Jestesmy w domku: wybieramy swiat
  if (game.menuOpen) {
    pressMenuKey(e.code);
    return;
  }

  keys.add(e.code);
  KEY_ACTIONS[e.code]?.();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === fast.key) fast.key = null;
});
window.addEventListener('blur', releaseAllKeys);

// Prawy klawisz myszki = cios, lewy = otworz skrzynie
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousedown', (e) => {
  if (game.menuOpen) return;
  if (e.button === 2) punch();
  if (e.button === 0) openChest();
});
