// Rodzaje potworow. Zeby dodac nowego potwora, dopisz go do MONSTER_TYPES na dole pliku.
//
// Co mozna wpisac w rodzaj potwora:
//   kind         - do nagrod: 'small', 'big', 'magic' albo 'bomber'
//   hearts       - ile ma serc
//   damage       - ile serc zabiera, kiedy zlapie bohatera
//   speed        - jak szybko chodzi
//   size         - ile razy jest wiekszy od zwyklego potwora
//   color        - kolor ciala
//   dress        - funkcja, ktora dokleja ubranie albo rzeczy (rogi, butelke, bombe)
//   body         - funkcja, ktora buduje zupelnie inne cialo (tak jest zrobiony boss)
//   hpBar        - true = zamiast klockow z sercami ma jeden dlugi pasek
//   hpHeight     - jak wysoko nad ziemia wisza jego serca
//   flies        - lata, kiedy zobaczy bohatera: { speed, wakeRange }
//   dryTime      - na ladzie traci 1 serce co tyle sekund (potwor z morza)
//   drops        - co zostawia po pokonaniu ('potion')
//   keepDistance - nie podchodzi blizej niz tyle
//   attack       - atak z daleka: { range, wait, fire, pausedByTurret }
import * as THREE from 'three';
import { makeBox, makeGlowBox, makeLimb } from '../helpers.js';
import { HIT_DAMAGE } from '../health.js';
import { makeBomb, throwBomb, shootBullet } from '../projectiles.js';

const MONSTER_BLACK = 0x111111;

// Zwykle cialo potwora: tulow, glowa, czerwone oczy, rece i nogi
export function standardBody(m, type) {
  const body = makeBox(0.8, 0.9, 0.45, type.color);
  body.position.y = 1.25;
  m.add(body);

  const head = makeBox(0.6, 0.55, 0.55, type.color);
  head.position.y = 2.0;
  m.add(head);

  // Swiecace czerwone oczy
  for (const x of [-0.15, 0.15]) {
    const eye = makeGlowBox(0.14, 0.1, 0.04, 0xff0000);
    eye.position.set(x, 2.05, 0.29);
    m.add(eye);
  }

  const parts = {
    armL: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, -0.52, 1.7),
    armR: makeLimb(0.22, 1.0, 0.22, MONSTER_BLACK, 0.52, 1.7),
    legL: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, -0.2, 0.8),
    legR: makeLimb(0.3, 0.8, 0.3, MONSTER_BLACK, 0.2, 0.8),
  };
  m.add(parts.armL, parts.armR, parts.legL, parts.legR);
  return parts;
}

// Robi miecz: ostrze, jelec i raczke
function makeSword() {
  const group = new THREE.Group();
  const swordBlade = makeBox(0.1, 0.06, 1.3, 0xe0e6ee);
  swordBlade.position.z = 0.8;
  const swordGuard = makeBox(0.45, 0.1, 0.1, 0xffd500);
  swordGuard.position.z = 0.15;
  const swordHandle = makeBox(0.1, 0.1, 0.25, 0x5d4037);
  group.add(swordBlade, swordGuard, swordHandle);
  return group;
}

// Wielki potwor ma rogi i trzyma miecz w prawej rece
function dressBig(m, parts) {
  for (const x of [-0.25, 0.25]) {
    const horn = makeBox(0.12, 0.45, 0.12, 0xdddddd);
    horn.position.set(x, 2.45, 0);
    m.add(horn);
  }
  const monsterSword = makeSword();
  monsterSword.position.set(0, -0.95, 0.05);
  parts.armR.add(monsterSword);
}

// Potwor z mikstura trzyma zielona buteleczke w lewej rece
function dressMagic(m, parts) {
  const bottle = new THREE.Group();
  const glass = makeBox(0.28, 0.36, 0.28, 0x00e676);
  const neck = makeBox(0.12, 0.16, 0.12, 0xb9f6ca);
  neck.position.y = 0.26;
  const cork = makeBox(0.14, 0.08, 0.14, 0x8d6e63);
  cork.position.y = 0.38;
  bottle.add(glass, neck, cork);
  bottle.position.set(0, -1.0, 0.2);
  bottle.rotation.x = 1.3; // zeby stala prosto, kiedy reka jest wyciagnieta
  parts.armL.add(bottle);
}

// Podarte zielone ubranie: koszulka z postrzepionym dolem, jeden rekaw i strzepy spodni
const RAGGED_CLOTHES_COLOR = 0x2e9d32;
function dressRagged(m, parts) {
  const shirt = makeBox(0.88, 0.45, 0.53, RAGGED_CLOTHES_COLOR);
  shirt.position.y = 1.5;
  m.add(shirt);
  const stripLengths = [0.4, 0.15, 0.5, 0.1, 0.3]; // kazdy strzep ma inna dlugosc
  stripLengths.forEach((length, i) => {
    const strip = makeBox(0.16, length, 0.53, RAGGED_CLOTHES_COLOR);
    strip.position.set(-0.36 + i * 0.18, 1.28 - length / 2, 0);
    m.add(strip);
  });
  const sleeve = makeBox(0.3, 0.35, 0.3, RAGGED_CLOTHES_COLOR);
  sleeve.position.y = -0.2;
  parts.armL.add(sleeve);
  const pantsL = makeBox(0.36, 0.45, 0.36, RAGGED_CLOTHES_COLOR);
  pantsL.position.y = -0.25;
  parts.legL.add(pantsL);
  const pantsR = makeBox(0.36, 0.2, 0.36, RAGGED_CLOTHES_COLOR);
  pantsR.position.y = -0.12;
  parts.legR.add(pantsR);
}

// Caly w pomaranczowym ubraniu: kombinezon, kaptur, rekawy i spodnie. W prawej rece trzyma bombe.
const BOMBER_CLOTHES_COLOR = 0xff8c00;
function dressBomber(m, parts) {
  const suit = makeBox(0.88, 0.98, 0.53, BOMBER_CLOTHES_COLOR);
  suit.position.y = 1.25;
  m.add(suit);
  const hood = makeBox(0.68, 0.63, 0.5, BOMBER_CLOTHES_COLOR); // twarz z oczami zostaje odkryta
  hood.position.set(0, 2.0, -0.06);
  m.add(hood);
  for (const arm of [parts.armL, parts.armR]) {
    const sleeve = makeBox(0.3, 0.8, 0.3, BOMBER_CLOTHES_COLOR);
    sleeve.position.y = -0.4;
    arm.add(sleeve);
  }
  for (const leg of [parts.legL, parts.legR]) {
    const pants = makeBox(0.36, 0.7, 0.36, BOMBER_CLOTHES_COLOR);
    pants.position.y = -0.35;
    leg.add(pants);
  }
  const handBomb = makeBomb();
  handBomb.position.set(0, -1.05, 0.1);
  parts.armR.add(handBomb);
}

// Cialo bossa: wielki potwor z lawy
function lavaBody(m) {
  const rock = 0x3b1408;  // ciemna skala
  const lava = 0xff5a00;  // lawa
  const hot = 0xffd200;   // najgoretsza lawa
  // Swiecacy klocek (swieci nawet w ciemnosci)
  const glow = (w, h, d, color, x, y, z, parent = m) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    box.position.set(x, y, z);
    parent.add(box);
    return box;
  };
  const body = makeBox(0.9, 1.0, 0.55, rock);
  body.position.y = 1.25;
  m.add(body);
  const head = makeBox(0.65, 0.6, 0.6, rock);
  head.position.y = 2.05;
  m.add(head);
  // Pekniecia, przez ktore widac lawe
  glow(0.32, 0.32, 0.04, hot, 0, 1.35, 0.28);
  glow(0.7, 0.07, 0.04, lava, 0, 1.05, 0.28);
  glow(0.07, 0.5, 0.04, lava, -0.3, 1.35, 0.28);
  glow(0.07, 0.4, 0.04, lava, 0.3, 1.45, 0.28);
  glow(0.6, 0.07, 0.04, lava, 0, 1.4, -0.28);
  glow(0.07, 0.6, 0.04, lava, 0.15, 1.2, -0.28);
  // Oczy i paszcza
  glow(0.16, 0.12, 0.04, hot, -0.16, 2.12, 0.31);
  glow(0.16, 0.12, 0.04, hot, 0.16, 2.12, 0.31);
  glow(0.36, 0.1, 0.04, lava, 0, 1.9, 0.31);
  // Plomienie na glowie
  glow(0.16, 0.35, 0.16, lava, -0.2, 2.5, 0);
  glow(0.18, 0.5, 0.18, hot, 0, 2.58, 0);
  glow(0.16, 0.3, 0.16, lava, 0.2, 2.48, 0);

  const parts = {
    armL: makeLimb(0.28, 1.0, 0.28, 0x8b1a00, -0.62, 1.7),
    armR: makeLimb(0.28, 1.0, 0.28, 0x8b1a00, 0.62, 1.7),
    legL: makeLimb(0.34, 0.8, 0.34, 0x8b1a00, -0.22, 0.8),
    legR: makeLimb(0.34, 0.8, 0.34, 0x8b1a00, 0.22, 0.8),
  };
  m.add(parts.armL, parts.armR, parts.legL, parts.legR);
  glow(0.34, 0.3, 0.34, lava, 0, -0.95, 0, parts.armL); // piesci z lawy
  glow(0.34, 0.3, 0.34, lava, 0, -0.95, 0, parts.armR);
  return parts;
}

export const MONSTER_TYPES = {
  // Zwykly czarny potwor
  normal: { kind: 'small', hearts: 5, damage: HIT_DAMAGE, speed: 2.5, size: 1, color: MONSTER_BLACK },
  // Wielki niebieski potwor z mieczem: wolniejszy, ale siega dalej
  big: { kind: 'big', hearts: 10, damage: 8, speed: 2, size: 1.7, color: 0x1565c0, hpHeight: 3.1, dress: dressBig },
  // Fioletowy potwor z mikstura: wypija ja, kiedy Cie zobaczy, i zaczyna latac
  magic: {
    kind: 'magic', hearts: 5, damage: HIT_DAMAGE, speed: 2.5, size: 1, color: 0x8e24aa, dress: dressMagic,
    flies: { speed: 3.5, wakeRange: 22 }, drops: 'potion',
  },
  // Niebieski potwor z morza w podartym ubraniu: na ladzie wysycha
  ragged: {
    kind: 'small', hearts: 5, damage: HIT_DAMAGE, speed: 2.5, size: 1, color: 0x1e88e5, dress: dressRagged,
    dryTime: 2,
  },
  // Potwor w pomaranczowym ubraniu: trzyma sie z daleka i co 3 sekundy rzuca bombe
  bomber: {
    kind: 'bomber', hearts: 5, damage: HIT_DAMAGE, speed: 2.5, size: 1, color: MONSTER_BLACK, dress: dressBomber,
    keepDistance: 6, attack: { range: 12, wait: 3, fire: throwBomb, pausedByTurret: true },
  },
  // Boss z lawy: co 2 sekundy strzela nabojem
  boss: {
    kind: 'big', hearts: 200, damage: 19, speed: 2, size: 3, body: lavaBody, hpBar: true,
    attack: { range: 30, wait: 2, fire: shootBullet },
  },
};
for (const [name, type] of Object.entries(MONSTER_TYPES)) type.name = name;
