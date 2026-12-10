// Serca bohatera: kiedy je traci, kiedy wracaja i kiedy nic mu nie grozi.
import { game, MAX_HEARTS } from './state.js';
import { emit } from './events.js';
import { showHearts, showPower, showShield, showMessage } from './hud.js';

export const HIT_DAMAGE = 2;    // ile serc zabiera zwykly potwor
const SAFE_TIME = 1.5;          // ile sekund po zlapaniu nic Ci nie grozi
const CALM_TIME = 5;            // po ilu sekundach spokoju wracaja serca
const CALM_REWARD = 2;          // ile serc wraca

// Czy potwor (dotykiem, bomba albo nabojem) moze teraz zabrac bohaterowi serca?
export function canBeHurt() {
  return game.safeTimer <= 0 && game.shieldTimer <= 0 && !game.untouchable;
}

export function hitPlayer(damage = HIT_DAMAGE) {
  game.hearts = Math.max(0, game.hearts - damage);
  game.calmTimer = 0; // koniec spokoju
  game.safeTimer = SAFE_TIME;
  // Bohater podskakuje, kiedy cos go trafi
  game.velocityY = 7;
  game.onGround = false;
  showHearts();
  if (game.hearts === 0) emit('heroDefeated');
}

// Oddaje serca (nie wiecej niz pelne serca)
export function heal(amount) {
  game.hearts = Math.min(MAX_HEARTS, game.hearts + amount);
  showHearts();
}

// Spokoj: jesli przez 5 sekund nikt Cie nie zaatakuje, wracaja 2 serca
export function updateCalm(dt) {
  game.calmTimer += dt;
  if (game.calmTimer >= CALM_TIME) {
    game.calmTimer = 0;
    if (game.hearts < MAX_HEARTS) heal(CALM_REWARD);
  }
}

// Tarcza (po otwarciu skrzyni albo za zadanie) powoli sie konczy
export function updateShield(dt) {
  if (game.shieldTimer > 0) game.shieldTimer -= dt;
  showShield();
}

// Klawisz I: wlacza albo wylacza to, ze potwory nie moga Cie bic
export function toggleUntouchable() {
  game.untouchable = !game.untouchable;
  showPower();
  showMessage(game.untouchable ? 'Teraz żaden potwór nie może Cię bić.' : 'Uwaga! Potwory znowu mogą Cię bić.');
}
