// Wiezyczki: stawiasz je klawiszem P (zwykla) albo O (lepsza) i same strzelaja w potwory.
import * as THREE from 'three';
import { game } from './state.js';
import { makeBox } from './helpers.js';
import { player } from './hero.js';
import { showPower, showMessage } from './hud.js';
import { damageMonster } from './monsters/damage.js';

const TURRET_DAMAGE = 2;        // ile serc zabiera strzal wiezyczki
const BETTER_TURRET_DAMAGE = 5; // ile serc zabiera strzal lepszej wiezyczki (nagroda za lowy)
const TURRET_LIFE = 120;        // po tylu sekundach zwykla wiezyczka znika (2 minuty)
const BETTER_TURRET_LIFE = 300; // po tylu sekundach lepsza wiezyczka znika (5 minut)
const BETTER_TURRET_WAIT = 120; // tyle sekund czekasz potem na postawienie nastepnej (2 minuty)
const TURRET_RANGE = 14;        // jak daleko strzela
const TURRET_RELOAD = 1;        // co ile sekund strzela
const TURRET_BIG_TIME = 20;     // tyle sekund 1 duzy potwor niszczy wiezyczke
const TURRET_SMALL_COUNT = 10;  // tyle malych potworow...
const TURRET_SMALL_TIME = 30;   // ...niszczy wiezyczke w tyle sekund

// Stawia wiezyczke przed bohaterem. P = zwykla, O = lepsza.
export function placeTurret(better = false) {
  if ((better ? game.betterTurretsReady : game.turretsReady) <= 0) return;
  if (better && game.betterTurretWait > 0) {
    showMessage('Następną lepszą wieżyczkę postawisz za ' + Math.ceil(game.betterTurretWait) + ' sekund.');
    return;
  }
  const world = game.current;
  const x = player.position.x + Math.sin(player.rotation.y) * 2;
  const z = player.position.z + Math.cos(player.rotation.y) * 2;
  if (better) game.betterTurretsReady -= 1;
  else game.turretsReady -= 1;
  showPower();

  const mesh = new THREE.Group();
  const base = makeBox(1, 1.1, 1, better ? 0xffc107 : 0x607d8b); // lepsza jest zlota
  base.position.y = 0.55;
  mesh.add(base);
  const head = new THREE.Group(); // glowa obraca sie w strone potwora
  head.position.y = 1.45;
  const dome = makeBox(0.8, 0.6, 0.8, 0x37474f);
  const barrel = better ? makeBox(0.32, 0.32, 1.3, 0x212121) : makeBox(0.2, 0.2, 1.1, 0x212121); // i ma grubsza lufe
  barrel.position.z = 0.7;
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: better ? 0xff1744 : 0x00e5ff }));
  light.position.y = 0.4;
  head.add(dome, barrel, light);
  mesh.add(head);
  // Pasek zycia wiezyczki
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: 0x00e676 }));
  bar.position.y = 2.4;
  mesh.add(bar);
  // Promien strzalu (widac go tylko przez chwile)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1), new THREE.MeshBasicMaterial({ color: 0xffea00 }));
  beam.visible = false;
  world.group.add(beam);

  mesh.position.set(x, 0, z);
  world.group.add(mesh);
  const obstacle = { x, z, half: 0.5 };
  world.obstacles.push(obstacle);
  world.turrets.push({
    x, z, mesh, head, bar, beam, obstacle, hp: 1, reload: 0.5, beamTimer: 0,
    better, damage: better ? BETTER_TURRET_DAMAGE : TURRET_DAMAGE,
    life: better ? BETTER_TURRET_LIFE : TURRET_LIFE,
  });
  showMessage(better ? 'Lepsza wieżyczka stoi! Jej strzał zabiera 5 serc.' : 'Wieżyczka stoi i strzela w potwory!');
}

// Szuka wiezyczki blisko podanego miejsca
export function findTurretNear(position, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const turret of game.current.turrets) {
    const dist = Math.hypot(turret.x - position.x, turret.z - position.z);
    if (dist < bestDist) {
      best = turret;
      bestDist = dist;
    }
  }
  return best;
}

// Potwor wali w wiezyczke. Duzy potwor niszczy ja w 20 sekund, 10 malych w 30 sekund.
export function poundTurret(turret, big, dt) {
  turret.hp -= dt / (big ? TURRET_BIG_TIME : TURRET_SMALL_COUNT * TURRET_SMALL_TIME);
}

// Odlicza czas do postawienia nastepnej lepszej wiezyczki
export function updateTurretWait(dt) {
  if (game.betterTurretWait <= 0) return;
  game.betterTurretWait -= dt;
  if (game.betterTurretWait <= 0) showPower();
}

export function updateTurrets(dt) {
  const world = game.current;
  for (const turret of world.turrets) {
    // Promien znika po chwili
    if (turret.beamTimer > 0) {
      turret.beamTimer -= dt;
      if (turret.beamTimer <= 0) turret.beam.visible = false;
    }
    turret.bar.scale.x = Math.max(0.02, turret.hp);

    // Wiezyczka znika sama: zwykla po 2 minutach, lepsza po 5. Sa swiaty (kraina bossa), gdzie czas wiezyczek stoi.
    if (world.info.turretsExpire !== false) turret.life -= dt;
    const tooOld = turret.life <= 0;
    if (tooOld && turret.better) {
      // Na nastepna lepsza wiezyczke trzeba poczekac 2 minuty
      game.betterTurretWait = BETTER_TURRET_WAIT;
      showPower();
    }

    // Zniszczona wiezyczka znika
    if (turret.hp <= 0 || tooOld) {
      world.group.remove(turret.mesh);
      world.group.remove(turret.beam);
      world.obstacles.splice(world.obstacles.indexOf(turret.obstacle), 1);
      turret.gone = true;
      showMessage(!tooOld ? 'Potwory zniszczyły wieżyczkę!'
        : turret.better ? 'Lepsza wieżyczka zniknęła. Następną postawisz za 2 minuty.' : 'Wieżyczka zniknęła po 2 minutach.');
      continue;
    }

    // Szuka najblizszego potwora
    let target = null;
    let targetDist = TURRET_RANGE;
    for (const monster of world.monsters) {
      if (monster.userData.dying) continue;
      const dist = Math.hypot(monster.position.x - turret.x, monster.position.z - turret.z);
      if (dist < targetDist) {
        target = monster;
        targetDist = dist;
      }
    }
    turret.reload -= dt;
    if (!target) continue;
    turret.head.rotation.y = Math.atan2(target.position.x - turret.x, target.position.z - turret.z);
    if (turret.reload > 0) continue;

    // Strzal!
    turret.reload = TURRET_RELOAD;
    const aimY = target.position.y + 1.2 * target.userData.type.size;
    turret.beam.position.set((turret.x + target.position.x) / 2, (1.45 + aimY) / 2, (turret.z + target.position.z) / 2);
    turret.beam.lookAt(target.position.x, aimY, target.position.z);
    turret.beam.scale.z = Math.hypot(targetDist, aimY - 1.45);
    turret.beam.visible = true;
    turret.beamTimer = 0.12;
    damageMonster(target, turret.damage, turret.x, turret.z, 0.6);
  }
  world.turrets = world.turrets.filter(turret => !turret.gone);
}
