// Nagrody za pokonane potwory: serca, mikstura, wiezyczki, zadanie (tarcza) i lowy (lepsza wiezyczka).
// Zeby dodac nowa nagrode, dopisz na dole pliku kolejne on('monsterDefeated', ...).
import { game } from './state.js';
import { on } from './events.js';
import { heal } from './health.js';
import { showPower, showMessage, showLine } from './hud.js';

const KILL_REWARD = 3;   // ile serc dostajesz za pokonanie potwora

// ---------- Wiezyczki za potwory ----------
const TURRET_REWARD = 2; // ile wiezyczek dostajesz naraz
const TURRET_KILLS = { big: 1, magic: 2, small: 5 }; // za 1 duzego, 2 magiczne (z mikstura) albo 5 malych
const turretKills = { big: 0, magic: 0, small: 0 };  // ile potworow pokonales od ostatniej nagrody

// ---------- Zadanie: pokonaj potwory, zeby dostac wielka tarcze ----------
const QUEST_BIG = 5;        // ile duzych potworow trzeba pokonac
const QUEST_SMALL = 20;     // ile malych potworow trzeba pokonac
const QUEST_SHIELD = 60;    // na ile sekund dostajesz tarcze
let bigKills = 0;
let smallKills = 0;

function showQuest() {
  showLine('quest', 'Zadanie: duże potwory ' + Math.min(bigKills, QUEST_BIG) + '/' + QUEST_BIG
    + ', małe potwory ' + Math.min(smallKills, QUEST_SMALL) + '/' + QUEST_SMALL);
}

// ---------- Lowy: pokonaj duzo potworow jednego rodzaju, zeby dostac lepsza wiezyczke ----------
// Wystarczy jeden rodzaj: 2 duze ALBO 40 malych ALBO 20 magicznych ALBO 20 bombowych
const HUNT_GOALS = { big: 2, small: 40, magic: 20, bomber: 20 };
const HUNT_NAMES = { big: 'duże', small: 'małe', magic: 'magiczne', bomber: 'bombowe' };
const huntKills = { big: 0, small: 0, magic: 0, bomber: 0 };

function showHunt() {
  showLine('hunt', 'Łowy: ' + Object.keys(HUNT_GOALS)
    .map(kind => HUNT_NAMES[kind] + ' ' + huntKills[kind] + '/' + HUNT_GOALS[kind]).join(' albo '));
}

showQuest();
showHunt();

// Nagrody sa rozdawane w tej kolejnosci. Jesli kilka pokazuje napis, widac ten ostatni.
on('monsterDefeated', () => heal(KILL_REWARD));

on('monsterDefeated', monster => {
  if (monster.userData.type.drops !== 'potion') return;
  // Potwor mial miksture: teraz jest Twoja
  game.potions += 1;
  showPower();
  showMessage('Masz miksturę! Naciśnij Y, żeby ją wypić i latać.');
});

on('monsterDefeated', monster => {
  // Potwor z bombami liczy sie tutaj jak maly
  const kind = monster.userData.type.kind === 'bomber' ? 'small' : monster.userData.type.kind;
  turretKills[kind] += 1;
  if (turretKills[kind] < TURRET_KILLS[kind]) return;
  turretKills[kind] = 0;
  game.turretsReady += TURRET_REWARD;
  showPower();
  showMessage('Masz ' + TURRET_REWARD + ' wieżyczki! Naciśnij P, żeby postawić.');
});

on('monsterDefeated', monster => {
  if (monster.userData.type.kind === 'big') bigKills += 1;
  else smallKills += 1;
  if (bigKills >= QUEST_BIG && smallKills >= QUEST_SMALL) {
    // Nagroda: tarcza na 60 sekund. Potem zadanie zaczyna sie od nowa.
    bigKills = 0;
    smallKills = 0;
    game.shieldTimer = Math.max(game.shieldTimer, QUEST_SHIELD);
    showMessage('Zadanie zrobione! Tarcza ochronna na 60 sekund!');
  }
  showQuest();
});

on('monsterDefeated', monster => {
  const kind = monster.userData.type.kind;
  huntKills[kind] += 1;
  if (huntKills[kind] >= HUNT_GOALS[kind]) {
    huntKills[kind] = 0; // ten rodzaj liczy sie od nowa
    // Nagroda: lepsza wiezyczka, ktora zabiera 5 serc
    game.betterTurretsReady += 1;
    showPower();
    showMessage('Łowy udane! Masz lepszą wieżyczkę (zabiera 5 serc)! Naciśnij O, żeby postawić.');
  }
  showHunt();
});
