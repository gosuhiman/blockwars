// Napisy na ekranie: serca, moce, tarcza, nazwa swiata, zadania i podpowiedzi.
// Tylko ten plik dotyka napisow ze strony index.html.
import { game, MAX_HEARTS } from './state.js';

const element = id => document.getElementById(id);
const heartsElement = element('hearts');
const heartCountElement = element('heartcount');
const shieldElement = element('shield');
const powerElement = element('power');
const worldElement = element('world');
const hintElement = element('hint');

export function showHearts() {
  heartCountElement.textContent = '❤️ ' + game.hearts + ' / ' + MAX_HEARTS;
  heartsElement.textContent = '❤️'.repeat(game.hearts) + '🖤'.repeat(MAX_HEARTS - game.hearts);
}

// Zolty napis pod sercami: co bohater teraz ma i umie
export function showPower() {
  const parts = [];
  if (game.superJumps > 0) parts.push('🚀 Super skok: ' + game.superJumps);
  if (game.doubleHit) parts.push('💥 Cios x2');
  if (game.jumpDamage > 0) parts.push('🌿 Cios w podskoku: ' + game.jumpDamage);
  if (game.untouchable) parts.push('😎 Potwory nie mogą Cię bić (I = wyłącz)');
  if (game.hasKey) parts.push('🔑 Klucz do bossa');
  if (game.potions > 0) parts.push('🧪 Mikstura: ' + game.potions + ' (Y = wypij)');
  if (game.flyTimer > 0) parts.push('🕊️ Latasz: ' + Math.ceil(game.flyTimer));
  if (game.betterTurretsReady > 0) {
    parts.push('🏆 Lepsze wieżyczki: ' + game.betterTurretsReady
      + (game.betterTurretWait > 0 ? ' (trzeba poczekać)' : ' (O = postaw)'));
  }
  if (game.turretsReady > 0) parts.push('🗼 Wieżyczki: ' + game.turretsReady + ' (P = postaw)');
  powerElement.textContent = parts.join('   ');
}

export function showShield() {
  const text = game.shieldTimer > 0 ? '🛡️ ' + Math.ceil(game.shieldTimer) : '';
  if (shieldElement.textContent !== text) shieldElement.textContent = text;
}

export function showWorldTitle(title) {
  worldElement.textContent = 'Świat: ' + title;
}

// Wpisuje tekst w jedna z linijek zadan po lewej stronie (np. 'quest' albo 'hunt')
export function showLine(id, text) {
  element(id).textContent = text;
}

// ---------- Napis na dole ekranu ----------
let hintText = '';
export function showHint(text) {
  if (text === hintText) return;
  hintText = text;
  hintElement.textContent = text;
  hintElement.style.display = text ? 'block' : 'none';
}

let messageText = '';  // wazna wiadomosc, np. "Masz miecz!"
let messageTimer = 0;

// Pokazuje wiadomosc na 3 sekundy
export function showMessage(text) {
  messageText = text;
  messageTimer = 3;
}

// Zwraca wiadomosc, ktora trzeba teraz pokazac, albo pusty tekst
export function currentMessage(dt) {
  messageTimer -= dt;
  return messageTimer > 0 ? messageText : '';
}
