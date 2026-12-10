// Kraina Bossa: skaly, lawa i boss. Wchodzi sie tu przez czarny domek w dzungli (trzeba miec klucz).
import * as THREE from 'three';
import { pick, rand } from '../helpers.js';
import { findSpot } from '../ground.js';
import { addRock } from '../props.js';
import { addMonster } from '../monsters/monsters.js';

export default {
  name: 'boss',
  title: 'Kraina Bossa',
  sky: 0x2b0a00, ground: 0x3b1408, sign: 0xff3d00,
  monsters: {},           // zwyklych potworow tu nie ma, jest tylko boss
  monstersReturn: false,  // pokonany boss juz nie wraca
  clearedMessage: 'Boss pokonany! Brawo!',
  turretsExpire: false,   // tutaj wiezyczki nie znikaja same

  build(world) {
    // Skaly i swiecace jeziorka lawy (lawa tylko wyglada, nie parzy)
    for (let i = 0; i < 25; i++) {
      const spot = findSpot(world, 8, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
    for (let i = 0; i < 30; i++) {
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(rand(2, 6), 0.06, rand(2, 6)),
        new THREE.MeshBasicMaterial({ color: pick([0xff5a00, 0xff8f00, 0xffd200]) })
      );
      pool.position.set(rand(-55, 55), 0.03, rand(-55, 55));
      world.group.add(pool);
    }
    addMonster(world, 'boss', 0, 30);
  },
};
