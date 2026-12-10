// Potwory: jak powstaja, jak chodza i jak atakuja. Rodzaje potworow sa w types.js.
import * as THREE from 'three';
import { game } from '../state.js';
import { emit } from '../events.js';
import { makeGlowBox } from '../helpers.js';
import { isInWater, pushOutOfObstacles, WATER_DEPTH } from '../ground.js';
import { canBeHurt, hitPlayer } from '../health.js';
import { player } from '../hero.js';
import { findTurretNear, poundTurret } from '../turrets.js';
import { showMonsterHearts } from './damage.js';
import { MONSTER_TYPES, standardBody } from './types.js';

const GUARD_WAKE = 14; // z jak daleka potwor, ktory czegos pilnuje, Cie zauwazy

// Robi potwora podanego rodzaju (np. 'normal', 'big', 'boss')
export function makeMonster(typeName = 'normal') {
  const type = MONSTER_TYPES[typeName];
  if (!type) throw new Error('Nie ma takiego potwora: ' + typeName);
  const m = new THREE.Group();
  const parts = type.body ? type.body(m, type) : standardBody(m, type);
  if (type.dress) type.dress(m, parts);

  const data = m.userData;
  data.type = type;
  data.parts = parts;
  data.maxHp = type.hearts;
  data.hp = type.hearts;
  data.hitTimer = 0;
  data.dying = false;
  data.flying = false;
  data.dryTimer = 0;
  data.attackTimer = type.attack ? type.attack.wait : 0;
  data.walkTime = Math.random() * 10;

  // Serca potwora: czerwone klocki nad glowa albo jeden dlugi pasek
  data.hpBlocks = [];
  if (type.hpBar) {
    data.hpBar = makeGlowBox(2.4, 0.18, 0.18, 0xff2d55);
    data.hpBar.position.y = 3.05;
    m.add(data.hpBar);
  } else {
    const hpMaterial = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
    for (let i = 0; i < type.hearts; i++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), hpMaterial);
      block.position.set((i - (type.hearts - 1) / 2) * 0.28, type.hpHeight ?? 2.75, 0);
      m.add(block);
      data.hpBlocks.push(block);
    }
  }
  m.scale.setScalar(type.size);
  return m;
}

// Robi potwora i wstawia go do swiata w podanym miejscu
export function addMonster(world, typeName, x, z) {
  const monster = makeMonster(typeName);
  monster.position.set(x, 0, z);
  world.group.add(monster);
  world.monsters.push(monster);
  return monster;
}

export function updateMonsters(dt) {
  const world = game.current;

  // Pokonane potwory kurcza sie i znikaja
  for (const monster of world.monsters) {
    if (!monster.userData.dying) continue;
    const size = monster.scale.x - dt * 4 * monster.userData.type.size;
    if (size <= 0.05) {
      world.group.remove(monster);
      monster.userData.gone = true;
    } else {
      monster.scale.setScalar(size);
      monster.rotation.y += dt * 15;
    }
  }
  const monstersBefore = world.monsters.length;
  world.monsters = world.monsters.filter(m => !m.userData.gone);
  if (world.monsters.length === 0 && monstersBefore > 0) emit('worldCleared', world);

  for (const monster of world.monsters) {
    const data = monster.userData;
    const type = data.type;
    if (data.dying) continue;

    // Po ciosie potwor na chwile robi sie wiekszy
    if (data.hitTimer > 0) {
      data.hitTimer -= dt;
      monster.scale.setScalar(type.size * (data.hitTimer > 0 ? 1.2 : 1));
    } else if (monster.scale.x < type.size) {
      // Nowy potwor wyrasta z ziemi albo z respawnu
      monster.scale.setScalar(Math.min(type.size, monster.scale.x + dt * 2));
    }

    const toX = player.position.x - monster.position.x;
    const toZ = player.position.z - monster.position.z;
    const dist = Math.hypot(toX, toZ);

    // Potwor zlapal bohatera (mozna go przeskoczyc!)
    const reach = 0.9 + 0.5 * type.size; // wielki potwor siega dalej
    const heightGap = Math.abs(player.position.y - monster.position.y);
    if (dist < reach && heightGap < 2.2 * type.size && canBeHurt()) {
      hitPlayer(type.damage);
      // Potwor odskakuje do tylu
      const away = dist > 0.001 ? 4 / dist : 0;
      monster.position.x -= toX * away;
      monster.position.z -= toZ * away;
      if (!data.flying) pushOutOfObstacles(monster.position, 0.5);
      continue;
    }

    // Potwor, ktory czegos pilnuje, stoi w miejscu, dopoki nie podejdziesz blisko
    if (data.guard && !data.awake) {
      if (dist >= GUARD_WAKE) continue;
      data.awake = true;
    }

    // W wodzie potwor sie zanurza i jest wolniejszy
    const inWater = isInWater(monster.position);
    // Potwor z morza na ladzie wysycha: traci 1 serce co kilka sekund
    if (type.dryTime) {
      if (inWater) {
        data.dryTimer = 0;
      } else {
        data.dryTimer += dt;
        if (data.dryTimer >= type.dryTime) {
          data.dryTimer = 0;
          data.hp -= 1;
          showMonsterHearts(monster);
          data.hitTimer = 0.15;
          if (data.hp <= 0) {
            data.dying = true; // wyschnal i znika
            continue;
          }
        }
      }
    }

    // Potwor z mikstura wypija ja, kiedy Cie zobaczy, i zaczyna latac
    if (type.flies && !data.flying && dist < type.flies.wakeRange) data.flying = true;
    const flying = data.flying;
    if (flying) {
      // Leci na wysokosci bohatera (ale nie nizej niz troche nad ziemia)
      const targetY = Math.max(1.2, player.position.y) + Math.sin(data.walkTime * 0.5) * 0.2;
      monster.position.y += THREE.MathUtils.clamp(targetY - monster.position.y, -4 * dt, 4 * dt);
    } else {
      monster.position.y = inWater ? WATER_DEPTH * type.size : 0;
    }
    const speed = flying ? type.flies.speed : inWater ? type.speed * 0.6 : type.speed;

    // Dokad idzie potwor: do bohatera albo do wiezyczki, jesli jest blizej
    let goX = toX;
    let goZ = toZ;
    let goDist = dist;
    let stopDist = reach - 0.2;
    let pounding = false;
    const turret = flying ? null : findTurretNear(monster.position, Math.min(dist, 10));

    // Atak z daleka (bomby, naboje)
    if (type.attack && !(turret && type.attack.pausedByTurret)) {
      data.attackTimer -= dt;
      if (dist < type.attack.range && data.attackTimer <= 0) {
        data.attackTimer = type.attack.wait;
        type.attack.fire(monster);
      }
    }
    if (type.keepDistance && !turret) stopDist = type.keepDistance; // trzyma sie z daleka

    if (turret) {
      goX = turret.x - monster.position.x;
      goZ = turret.z - monster.position.z;
      goDist = Math.hypot(goX, goZ);
      stopDist = reach + 0.3;
      if (goDist <= stopDist + 0.4) {
        pounding = true; // wali w wiezyczke
        poundTurret(turret, type.kind === 'big', dt);
      }
    }

    const parts = data.parts;
    let swing = 0;
    if (goDist > stopDist) {
      monster.position.x += (goX / goDist) * speed * dt;
      monster.position.z += (goZ / goDist) * speed * dt;
      if (!flying) pushOutOfObstacles(monster.position, 0.5); // latajacy przelatuje nad wszystkim
      data.walkTime += dt * 8;
      swing = Math.sin(data.walkTime) * 0.6;
    } else if (pounding) {
      data.walkTime += dt * 14;
      swing = Math.sin(data.walkTime) * 1.5; // macha rekami, kiedy wali
    }
    monster.rotation.y = Math.atan2(goX, goZ);
    parts.legL.rotation.x = flying ? 0.5 : pounding ? 0 : swing;
    parts.legR.rotation.x = flying ? 0.5 : pounding ? 0 : -swing;
    // Rece wyciagniete do przodu, jak u potwora
    parts.armL.rotation.x = -1.3 - swing * 0.3;
    parts.armR.rotation.x = -1.3 + swing * 0.3;
  }
}
