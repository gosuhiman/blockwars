// Menu w domku: wybierasz, do jakiego swiata sie teleportowac.
// Lista swiatow robi sie sama z plikow w folderze worlds/ (te, ktore maja "travelKey").
import { game } from './state.js';
import { releaseAllKeys } from './keys.js';
import { goToWorld } from './world.js';
import { WORLDS } from './worlds/index.js';

const menuElement = document.getElementById('menu');

// Klawisze w domku: ktory klawisz przenosi do ktorego swiata
const travelKeys = {};
const lines = [];
for (const info of Object.values(WORLDS)) {
  if (!info.travelKey) continue;
  travelKeys[info.travelKey] = info.name;
  lines.push('<p><b class="key">' + info.travelKey.replace('Key', '') + '</b> ' + info.title + ' ' + (info.emoji ?? '') + '</p>');
}
document.getElementById('destinations').innerHTML = lines.join('');

export function openMenu() {
  game.menuOpen = true;
  releaseAllKeys();
  menuElement.style.display = 'flex';
}

function closeMenu() {
  game.menuOpen = false;
  menuElement.style.display = 'none';
}

// Klawisz wcisniety w domku: wybor swiata albo wyjscie
export function pressMenuKey(code) {
  if (travelKeys[code]) {
    closeMenu();
    goToWorld(travelKeys[code]);
  } else if (code === 'KeyT' || code === 'Escape') {
    closeMenu(); // wychodzimy z domku
  }
}
