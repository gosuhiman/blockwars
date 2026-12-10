// Skrzynie i miecze. W skrzyni jest miecz, tarcza na 10 sekund i 2 super skoki.
import * as THREE from 'three';
import { game } from './state.js';
import { makeBox } from './helpers.js';
import { player, equipSword } from './hero.js';
import { showPower, showMessage } from './hud.js';

const SUPER_JUMPS = 2;     // ile super skokow daje skrzynia
const SHIELD_TIME = 10;    // ile sekund po otwarciu skrzyni potwory nie moga atakowac

// Miecze: im wyzszy poziom, tym lepszy miecz. Skrzynia mowi, ktory miecz jest w srodku.
export const SWORDS = {
  // Miecz dzungli: z ziemi zabiera 3 serca, ale w podskoku az 10
  jungle:  { level: 0.5, damage: 3, jump: 10, blade: 0x43a047, glow: 0x1b5e20, guard: 0x795548, name: 'miecz dżungli' },
  gold:    { level: 1, damage: 4, blade: 0xffc400, glow: 0x7a5200, guard: 0xb8860b, name: 'złoty miecz' },
  diamond: { level: 2, damage: 5, blade: 0x40e0ff, glow: 0x0a6f8a, guard: 0x18a0c8, name: 'diamentowy miecz' },
  gem:     { level: 3, damage: 6, blade: 0x9e9e9e, glow: 0x222222, guard: 0x616161, gems: true, name: 'szary miecz z klejnotami' },
};

// Skrzynia z otwieranym wiekiem
export function addChest(world, x, z, reward) {
  const chest = new THREE.Group();
  const base = makeBox(1.2, 0.6, 0.8, 0x8d5a2b);
  base.position.y = 0.3;
  chest.add(base);
  const lock = makeBox(0.2, 0.25, 0.06, 0xffd500);
  lock.position.set(0, 0.5, 0.42);
  chest.add(lock);
  const lid = new THREE.Group(); // wieko obraca sie z tylu skrzyni
  lid.position.set(0, 0.6, -0.4);
  const lidBox = makeBox(1.25, 0.25, 0.85, 0x6d4320);
  lidBox.position.set(0, 0.125, 0.4);
  lid.add(lidBox);
  chest.add(lid);
  chest.position.set(x, 0, z);
  world.group.add(chest);
  world.obstacles.push({ x, z, half: 0.6 });
  world.chests.push({ x, z, lid, opened: false, reward });
}

// Szuka zamknietej skrzyni, przy ktorej stoi bohater
export function findNearChest() {
  for (const chest of game.current.chests) {
    if (!chest.opened && Math.hypot(player.position.x - chest.x, player.position.z - chest.z) < 2.8) {
      return chest;
    }
  }
  return null;
}

export function openChest() {
  const chest = findNearChest();
  if (!chest) return;
  chest.opened = true;
  chest.lid.rotation.x = -1.9;      // wieko sie otwiera
  game.shieldTimer = SHIELD_TIME;   // tarcza: potwory nie moga atakowac
  game.superJumps = SUPER_JUMPS;    // i dwa super skoki
  showPower();
  const reward = SWORDS[chest.reward];
  const newJumpPower = reward && reward.jump && reward.jump > game.jumpDamage;
  if (newJumpPower) game.jumpDamage = reward.jump; // moc ciosu w podskoku zostaje na zawsze
  if (reward && reward.level > game.swordLevel) {
    // Nowy, lepszy miecz
    game.hasSword = true;
    game.swordLevel = reward.level;
    game.swordDamage = reward.damage;
    equipSword(reward);
    showMessage(reward.jump
      ? 'Masz ' + reward.name + '! W podskoku zabiera ' + reward.jump + ' serc, a z ziemi ' + reward.damage + '.'
      : 'Masz ' + reward.name + '! Zabiera potworom ' + reward.damage + (reward.damage < 5 ? ' serca.' : ' serc.'));
  } else if (newJumpPower) {
    showMessage('Moc miecza dżungli! Cios w podskoku zabiera ' + reward.jump + ' serc.');
  } else {
    showMessage('Masz już lepszy miecz. Dostajesz tarczę na 10 sekund!');
  }
}
