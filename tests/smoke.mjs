// Smoke test for the game rules. Runs the game in Node without a browser:
//   node tests/smoke.mjs
//
// How it works: the browser pieces (window, document, WebGL renderer) are replaced
// with small stubs, the bare 'three' import is pointed at tests/three-stub.mjs, and the
// game's own modules are imported directly. Time is simulated by calling update(dt),
// so the test is fast and deterministic. It checks rules and numbers, NOT how the game looks.
import module from 'node:module';
import { pathToFileURL } from 'node:url';

// ---------- Browser stubs ----------
const handlers = {};
const elements = {};
globalThis.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: (name, fn) => (handlers[name] ??= []).push(fn),
};
globalThis.document = {
  body: { appendChild() {} },
  getElementById: id => (elements[id] ??= { style: {}, textContent: '' }),
};

// ---------- Load the game ----------
// In the browser the import map in index.html resolves 'three'. Here a resolve hook does it.
const threeStub = new URL('./three-stub.mjs', import.meta.url).href;
if (module.registerHooks) {
  module.registerHooks({
    resolve: (specifier, context, next) =>
      specifier === 'three' ? { url: threeStub, shortCircuit: true } : next(specifier, context),
  });
} else {
  module.register('data:text/javascript,' + encodeURIComponent(
    `export async function resolve(specifier, context, next) {
      return specifier === 'three' ? { url: ${JSON.stringify(threeStub)}, shortCircuit: true } : next(specifier, context);
    }`));
}
const src = name => import(new URL('../src/' + name, import.meta.url).href);
const { update } = await src('main.js');
const { game } = await src('state.js');
const { goToWorld, updateRespawn } = await src('world.js');
const { makeMonster, updateMonsters } = await src('monsters/monsters.js');
const { damageMonster } = await src('monsters/damage.js');
const { updateSpawners } = await src('spawners.js');
const { hitPlayer } = await src('health.js');
const { player } = await src('hero.js');
const { keys } = await src('keys.js');
const { guideArrows } = await src('guide.js');
const { WORLDS } = await src('worlds/index.js');
// "g" gathers what the checks below need in one place.
const g = {
  goToWorld, update, updateSpawners, makeMonster, damageMonster, hitPlayer, player, keys, guideArrows,
  // Monsters come back through updateRespawn, which the game loop runs right after updateMonsters.
  updateMonsters: dt => { updateMonsters(dt); updateRespawn(dt); },
  get current() { return game.current; }, get hearts() { return game.hearts; }, get menuOpen() { return game.menuOpen; },
  get shieldTimer() { return game.shieldTimer; }, get flyTimer() { return game.flyTimer; }, get potions() { return game.potions; },
  get hasKey() { return game.hasKey; },
  get swordDamage() { return game.swordDamage; }, get jumpDamage() { return game.jumpDamage; },
};

// ---------- Helpers ----------
let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed += 1;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === '' ? '' : '  -> ' + detail));
}
const step = seconds => { for (let i = 0; i < Math.round(seconds / 0.05); i++) g.update(0.05); };
const press = code => {
  handlers.keydown.forEach(fn => fn({ code, repeat: false, preventDefault() {} }));
  handlers.keyup.forEach(fn => fn({ code }));
};
const click = button => handlers.mousedown.forEach(fn => fn({ button }));
const turretsReady = () => Number((elements.power.textContent.match(/Wieżyczki: (\d+)/) || [0, 0])[1]);
const betterReady = () => Number((elements.power.textContent.match(/Lepsze wieżyczki: (\d+)/) || [0, 0])[1]);
// Places better turrets until only `keep` are left in the pocket, then destroys every placed turret.
const useUpBetterTurrets = keep => {
  while (betterReady() > keep) press('KeyO');
  for (const t of g.current.turrets) t.hp = 0;
  step(0.1);
};
// Empties the current world of everything that could disturb a measurement.
const quiet = () => { g.current.monsters.length = 0; g.current.pickups.length = 0; g.current.respawnTimer = 0; };
const add = (monster, x, z) => {
  g.current.group.add(monster);
  g.current.monsters.push(monster);
  monster.position.set(x, 0, z);
  return monster;
};
const beside = (monster, distance) => monster.position.set(g.player.position.x + distance, 0, g.player.position.z);
const kill = type => g.damageMonster(g.makeMonster(type), 99, 0, 0, 0);
const isType = name => m => m.userData.type.name === name;

// ---------- After pressing I no monster can hit the hero ----------
check('at the start monsters can hit the hero', !/nie mogą Cię bić/.test(elements.power.textContent));
press('KeyI');
const touching = add(g.makeMonster('big'), g.player.position.x + 1, g.player.position.z);
step(1);
check('after I no monster can hit the hero', g.hearts === 20 && /nie mogą Cię bić/.test(elements.power.textContent), String(g.hearts));
g.current.group.remove(touching);
g.current.monsters.splice(g.current.monsters.indexOf(touching), 1);
press('KeyI'); // every check below needs monsters that can hit
check('pressing I again lets monsters hit', !/nie mogą Cię bić/.test(elements.power.textContent));

// ---------- Worlds and monster limits ----------
for (const [name, total] of [['wioska', 11], ['pustynia', 11], ['morze', 11], ['dzungla', 11], ['swiatynia', 9]]) {
  g.goToWorld(name);
  const monsters = g.current.monsters.filter(m => !m.userData.guard); // the jungle camp is checked below
  const big = monsters.filter(isType('big')).length;
  const flying = monsters.filter(isType('magic')).length;
  const ragged = monsters.filter(isType('ragged')).length;
  check(`${name}: ${total} monsters, 3 big, 2 with potion`, monsters.length === total && big === 3 && flying === 2,
    `total ${monsters.length}, big ${big}, potion ${flying}`);
  check(`${name}: sea monsters only in the sea`, ragged === (name === 'morze' ? 3 : 0), `ragged ${ragged}`);
  check(`${name}: 1 bomb monster`, monsters.filter(isType('bomber')).length === 1);
  check(`${name}: 15 heart pickups`, g.current.pickups.length === 15);
}

// ---------- Jungle camp: guards stand still until the hero comes close ----------
g.goToWorld('dzungla');
const guards = g.current.monsters.filter(m => m.userData.guard);
const campCount = test => guards.filter(test).length;
check('camp: 20 big, 30 bomb, 40 flying and 50 normal monsters',
  campCount(isType('big')) === 20 && campCount(isType('bomber')) === 30
  && campCount(isType('magic')) === 40 && campCount(isType('normal')) === 50 && guards.length === 140, `total ${guards.length}`);
const guardSpots = guards.map(m => m.position.x + ',' + m.position.z).join(';');
step(1);
check('camp monsters stand still while the hero is far away',
  guardSpots === guards.map(m => m.position.x + ',' + m.position.z).join(';') && guards.every(m => !m.userData.awake));
check('the key lies in the middle of the camp', g.current.key && !g.current.key.taken
  && guards.every(m => Math.hypot(m.position.x - g.current.key.x, m.position.z - g.current.key.z) > 1.5));
g.player.position.set(guards[0].position.x - 10, 0, guards[0].position.z);
step(0.1);
check('a camp monster wakes up when the hero comes close', guards[0].userData.awake === true);
g.player.position.set(0, 0, 0);

// Houses stand in random places. Clear the ground around (40, 40) in the village, where the checks
// below put the hero and monsters, so that a house can never push them apart.
g.goToWorld('wioska');
g.current.obstacles = g.current.obstacles.filter(o => Math.hypot(o.x - 40, o.z - 40) > 20);

// ---------- House menu and teleports ----------
const menuHtml = elements.destinations.innerHTML;
check('the house menu lists every world that has a travel key',
  Object.values(WORLDS).filter(w => w.travelKey).every(w => menuHtml.includes(w.title)) && !menuHtml.includes(WORLDS.boss.title), menuHtml);
for (const [code, world] of [['KeyA', 'pustynia'], ['KeyD', 'morze'], ['KeyF', 'dzungla'], ['KeyG', 'swiatynia']]) {
  g.goToWorld('wioska');
  quiet();
  const door = g.current.doors[0];
  g.player.position.set(door.x, 0, door.z + 3);
  step(0.1);
  press('KeyT');
  const opened = g.menuOpen;
  press(code);
  check(`house menu: ${code} teleports to ${world}`, opened && !g.menuOpen && g.current.name === world, g.current.name);
}
quiet();
g.player.position.set(0, 0, -5); // next to the return house
step(0.1);
press('KeyT');
check('return house: T goes back to the village', g.current.name === 'wioska', g.current.name);

// ---------- Hearts ----------
quiet();
g.player.position.set(40, 0, 40);
step(2.1); // arrival protection ends
let before = g.hearts;
let monster = add(g.makeMonster('normal'), 41, 40);
step(0.05);
check('normal monster takes 2 hearts', g.hearts === before - 2, `${before} -> ${g.hearts}`);
quiet();
before = g.hearts;
step(5.1);
check('5 calm seconds give 2 hearts back', g.hearts === before + 2, `${before} -> ${g.hearts}`);
before = g.hearts;
monster = add(g.makeMonster('big'), 41.5, 40);
step(0.05);
check('big monster takes 8 hearts', g.hearts === before - 8, `${before} -> ${g.hearts}`);
quiet();

// ---------- Punching ----------
step(2); // hit protection ends
g.hitPlayer(5); // also gives 1.5 s of protection for the fight below
before = g.hearts;
monster = add(g.makeMonster('normal'), 0, 0);
const hpSeen = [];
for (let i = 0; i < 3; i++) {
  beside(monster, 2);
  click(2);
  hpSeen.push(monster.userData.hp);
  step(0.4);
}
check('fist takes 2 hearts per punch', hpSeen.join(',') === '3,1,0', hpSeen.join(','));
check('defeating a monster gives 3 hearts', g.hearts === before + 3, `${before} -> ${g.hearts}`);
quiet();

// ---------- Desert: cactus and pyramid chest ----------
g.goToWorld('pustynia');
quiet();
step(2.1);
const cactus = g.current.cacti[0];
g.player.position.set(cactus.x - 0.85, 0, cactus.z);
before = g.hearts;
step(0.05);
check('cactus takes 5 hearts', g.hearts === before - 5, `${before} -> ${g.hearts}`);

const openChest = (chest, dx, dz) => {
  g.player.position.set(chest.x + dx, 0, chest.z + dz);
  step(0.05);
  click(0);
};
check('every pyramid has a chest', g.current.chests.length === g.current.pyramids.length && g.current.chests.length > 0);
openChest(g.current.chests[0], 0, 1.6);
check('pyramid chest: gold sword, 4 hearts', g.swordDamage === 4, String(g.swordDamage));
check('a chest gives a 10 s shield', g.shieldTimer > 9.5, String(g.shieldTimer));

// ---------- Better swords, no downgrade ----------
g.goToWorld('swiatynia');
quiet();
openChest(g.current.chests[0], 1.5, 0);
check('temple chest: diamond sword, 5 hearts', g.swordDamage === 5, String(g.swordDamage));
g.goToWorld('morze');
quiet();
check('the sea has exactly one chest', g.current.chests.length === 1);
openChest(g.current.chests[0], 0, 1.5);
check('island chest: gem sword, 6 hearts', g.swordDamage === 6, String(g.swordDamage));
g.goToWorld('pustynia');
quiet();
openChest(g.current.chests[1], 0, 1.6);
check('a worse sword never replaces a better one', g.swordDamage === 6, String(g.swordDamage));
g.goToWorld('dzungla');
quiet();
openChest(g.current.chests[0], 0, 1.6);
check('jungle chest: jump power 10, ground damage kept', g.jumpDamage === 10 && g.swordDamage === 6,
  `jump ${g.jumpDamage}, ground ${g.swordDamage}`);
// The chest also gave super jumps: a super jump doubles the next hit, and a hit in the air uses the jump power.
monster = add(g.makeMonster('big'), 0, 0);
g.keys.add('Space');
step(0.1);
g.keys.delete('Space');
beside(monster, 2.2);
click(2);
check('hit in the air after a super jump defeats a big monster (10 x 2)', monster.userData.dying === true,
  `hp ${monster.userData.hp}`);
quiet();

// ---------- Swimming and sea monsters ----------
g.goToWorld('morze');
quiet();
const islands = g.current.islands;
const isWater = (x, z) => islands.every(i => Math.hypot(x - i.x, z - i.z) > i.radius + 1);
let water = null;
for (let x = -55; x <= 55 && !water; x += 3) for (let z = -55; z <= 55 && !water; z += 3) if (isWater(x, z)) water = { x, z };
g.player.position.set(water.x, 0, water.z);
step(1);
check('in water the hero sinks to swimming depth', Math.abs(g.player.position.y + 0.9) < 0.01, String(g.player.position.y));
const island = islands[0];
g.player.position.set(island.x - 3, 0, island.z);
monster = add(g.makeMonster('ragged'), island.x + 3, island.z);
step(2.2);
check('sea monster on land loses 1 heart per 2 s', monster.userData.hp === 4, String(monster.userData.hp));
quiet();

// ---------- Quest shield, turrets ----------
g.goToWorld('wioska');
quiet();
g.player.position.set(40, 0, 40);
const turretsBefore = turretsReady();
kill('big');
check('1 big monster gives 2 turrets', turretsReady() === turretsBefore + 2, `${turretsBefore} -> ${turretsReady()}`);
for (let i = 0; i < 5; i++) kill('big');
for (let i = 0; i < 20; i++) kill('normal');
check('5 big + 20 small monsters give a 60 s shield', g.shieldTimer > 59, String(g.shieldTimer));

const betterBefore = betterReady(); // the kills above also won better turrets
press('KeyP');
check('P places an ordinary turret', g.current.turrets.length === 1 && betterReady() === betterBefore && betterBefore > 0);
const turret = g.current.turrets[0];
monster = add(g.makeMonster('normal'), turret.x + 8, turret.z);
g.player.position.set(-40, 0, -40);
step(0.6);
check('turret shot takes 2 hearts', monster.userData.hp === 3, String(monster.userData.hp));
quiet();
add(g.makeMonster('big'), turret.x + 1.5, turret.z);
turret.hp = 1;
let seconds = 0;
while (turret.hp > 0 && seconds < 60) { g.updateMonsters(0.05); seconds += 0.05; }
check('1 big monster destroys a turret in 20 s', Math.abs(seconds - 20) < 0.5, seconds.toFixed(1));
quiet();
turret.hp = 1;
for (let i = 0; i < 10; i++) add(g.makeMonster('normal'), turret.x + Math.cos(i) * 1.6, turret.z + Math.sin(i) * 1.6);
seconds = 0;
while (turret.hp > 0 && seconds < 60) { g.updateMonsters(0.05); seconds += 0.05; }
check('10 small monsters destroy a turret in 30 s', Math.abs(seconds - 30) < 0.5, seconds.toFixed(1));
quiet();
step(0.1);
check('a destroyed turret is removed', g.current.turrets.length === 0);

// ---------- Potion and flying ----------
const potionsBefore = g.potions;
kill('magic');
check('potion monster drops a potion', g.potions === potionsBefore + 1);
g.player.position.set(40, 0, 40);
press('KeyY');
check('Y drinks the potion: 10 s of flight', g.potions === potionsBefore && g.flyTimer === 10, String(g.flyTimer));
g.keys.add('Space');
step(1);
g.keys.delete('Space');
check('holding Space while flying goes up', g.player.position.y > 5, String(g.player.position.y));
step(10);
check('after the potion ends the hero is back on the ground', g.flyTimer <= 0 && g.player.position.y === 0,
  `fly ${g.flyTimer}, y ${g.player.position.y}`);

// ---------- Bomb monster ----------
g.goToWorld('wioska');
quiet();
g.player.position.set(40, 0, 40);
step(61); // the quest shield from the earlier checks ends
monster = add(g.makeMonster('bomber'), 48, 40);
before = g.hearts;
step(3.2);
check('bomb monster throws a bomb after 3 s', g.current.bombs.length === 1, String(g.current.bombs.length));
check('bomb monster keeps its distance', Math.abs(monster.position.x - 46) < 0.3, String(monster.position.x));
step(1.3);
check('bomb takes 3 hearts', g.hearts === before - 3, `${before} -> ${g.hearts}`);
quiet();
step(3);
g.player.position.set(40, 0, 40);
monster = add(g.makeMonster('bomber'), 48, 40);
step(3.2);
g.player.position.set(30, 0, 40); // run away from the bomb
before = g.hearts;
step(1.3);
check('a bomb misses a hero who ran away', g.hearts >= before, `${before} -> ${g.hearts}`);
quiet();

// ---------- Temple portals ----------
g.goToWorld('swiatynia');
g.current.monsters.length = 0;
g.current.spawners.length = 1; // watch one portal
for (let i = 0; i < 60 / 0.05; i++) g.updateSpawners(0.05);
let small = g.current.monsters.filter(isType('normal')).length;
let big = g.current.monsters.filter(isType('big')).length;
check('portal: a monster every 20 s and a big one every minute', small === 3 && big === 1, `small ${small}, big ${big}`);
for (let i = 0; i < 600 / 0.05; i++) g.updateSpawners(0.05);
check('portals stop at the limit of 10 monsters', g.current.monsters.length === 10, String(g.current.monsters.length));

// ---------- Monsters come back to an emptied world ----------
g.goToWorld('pustynia');
quiet();
monster = add(g.makeMonster('normal'), 30, 30);
g.damageMonster(monster, 99, 0, 0, 0);
for (let i = 0; i < 20; i++) g.updateMonsters(0.05);
check('after the last monster the world is empty for a while', g.current.monsters.length === 0);
for (let i = 0; i < 10 / 0.05; i++) g.updateMonsters(0.05);
check('10 s later all 11 monsters are back', g.current.monsters.length === 11, String(g.current.monsters.length));
const nearest = Math.min(...g.current.monsters.map(m => Math.hypot(m.position.x - g.player.position.x, m.position.z - g.player.position.z)));
check('new monsters appear away from the hero', nearest > 8, nearest.toFixed(1));

// ---------- Defeat: back to where the hero was 3 minutes ago ----------
g.goToWorld('wioska');
quiet();
g.player.position.set(20, 0, 20);
step(3);
const spot = g.player.position.clone();
g.goToWorld('pustynia');
quiet();
step(178.5);
g.hitPlayer(5);
g.hitPlayer(99);
check('a defeated hero goes back to the world from 3 minutes ago', g.current.name === 'wioska', g.current.name);
check('and to the same place', Math.hypot(g.player.position.x - spot.x, g.player.position.z - spot.z) < 0.01,
  `${g.player.position.x}, ${g.player.position.z}`);
check('and has full hearts again', g.hearts === 20, String(g.hearts));
step(1);
check('the game goes on after a defeat', g.player.position.y >= 0 && g.hearts === 20);

// ---------- Hunt: enough monsters of one kind give a reward ----------
const huntCount = name => Number(elements.hunt.textContent.match(new RegExp(name + ' (\\d+)/'))[1]);
g.goToWorld('wioska');
quiet();
g.player.position.set(40, 0, 40);
before = betterReady();
kill('big');
kill('big'); // at most 2 big monsters are needed, whatever was counted before
check('hunt: 2 big monsters give a better turret', betterReady() === before + 1, elements.power.textContent);
useUpBetterTurrets(1);
press('KeyO');
const betterTurret = g.current.turrets[0];
check('O places the better turret', g.current.turrets.length === 1 && betterReady() === 0);
monster = add(g.makeMonster('big'), betterTurret.x + 8, betterTurret.z);
g.player.position.set(-40, 0, -40);
step(0.6);
check('better turret shot takes 5 hearts', monster.userData.hp === 5, String(monster.userData.hp));
quiet();
step(298);
check('a better turret is still there just before 5 minutes', g.current.turrets.length === 1);
step(2);
check('a better turret disappears after 5 minutes', g.current.turrets.length === 0);
kill('big');
kill('big');
press('KeyO');
check('the next better turret cannot be placed straight away', g.current.turrets.length === 0 && betterReady() === 1);
step(118);
press('KeyO');
check('still not after 118 s', g.current.turrets.length === 0);
step(2.5);
press('KeyO');
check('the next better turret can be placed after 2 minutes', g.current.turrets.length === 1 && betterReady() === 0);
before = huntCount('bombowe');
kill('bomber');
check('hunt: a bomb monster is counted on its own', huntCount('bombowe') === (before + 1) % 20, elements.hunt.textContent);
before = huntCount('magiczne');
kill('magic');
check('hunt: a magic monster is counted on its own', huntCount('magiczne') === (before + 1) % 20, elements.hunt.textContent);
before = huntCount('małe');
kill('normal');
check('hunt: a small monster is counted on its own', huntCount('małe') === (before + 1) % 40, elements.hunt.textContent);

// ---------- Key, barred house and the boss ----------
g.goToWorld('dzungla');
quiet();
step(61); // any shield from the checks above ends
const barred = g.current.doors.find(d => d.locked);
g.player.position.set(barred.x, 0, barred.z + 3);
step(0.1);
press('KeyT');
check('the barred house stays closed without the key', g.current.name === 'dzungla' && g.hasKey === false);
const towards = target => g.guideArrows.every(a => a.visible
  && Math.hypot(a.position.x - target.x, a.position.z - target.z) < Math.hypot(g.player.position.x - target.x, g.player.position.z - target.z));
check('floor arrows point from the hero to the key', towards(g.current.key));
g.player.position.set(g.current.key.x, 0, g.current.key.z);
step(0.1);
check('walking onto the key picks it up', g.hasKey === true && g.current.key.taken === true);
check('with the key the floor arrows point to the barred house', towards(barred));
g.player.position.set(barred.x, 0, barred.z + 3);
step(0.1);
press('KeyT');
check('with the key the barred house leads to the boss', g.current.name === 'boss', g.current.name);
step(0.1);
check('no floor arrows outside the jungle', g.guideArrows.every(a => !a.visible));
const boss = g.current.monsters[0];
check('the boss world has only the boss: 200 hearts, 19 damage',
  g.current.monsters.length === 1 && boss.userData.hp === 200 && boss.userData.type.damage === 19);
beside(boss, 55);
step(2.1); // arrival protection ends, the boss is still too far to shoot
check('the boss does not shoot from far away', g.current.bullets.length === 0);
beside(boss, 15);
boss.userData.attackTimer = 0.1;
before = g.hearts;
step(2);
check('a boss bullet takes 5 hearts', before === 20 && g.hearts === 15, `${before} -> ${g.hearts}`);
beside(boss, 55);
boss.userData.attackTimer = 99;
step(16); // hearts come back
before = g.hearts;
beside(boss, 2);
step(0.05);
check('the boss takes 19 hearts when he catches the hero', before === 20 && g.hearts === 1, `${before} -> ${g.hearts}`);
beside(boss, 55);
g.damageMonster(boss, 150, 0, 0, 0);
check('the boss survives 150 damage', boss.userData.hp === 50 && !boss.userData.dying);
g.damageMonster(boss, 50, 0, 0, 0);
step(15);
check('a defeated boss does not come back', g.current.monsters.length === 0);

// ---------- Turrets vanish after 2 minutes, but not in the boss world ----------
g.goToWorld('wioska');
quiet();
for (const t of g.current.turrets) t.hp = 0;
step(0.1);
kill('big'); // gives ordinary turrets
g.player.position.set(40, 0, 40);
press('KeyP');
step(118);
check('an ordinary turret is still there after 118 s', g.current.turrets.length === 1);
step(2.5);
check('an ordinary turret disappears after 2 minutes', g.current.turrets.length === 0);
g.goToWorld('boss');
kill('big');
press('KeyP');
step(400);
check('in the boss world turrets do not disappear', g.current.turrets.length === 1);

console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
