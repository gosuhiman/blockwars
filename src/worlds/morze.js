// Morze: wyspy z palmami i woda, po ktorej sie plywa. Na jednej wysepce stoi skrzynia.
import { rand } from '../helpers.js';
import { findSpot } from '../ground.js';
import { addIsland, addRock } from '../props.js';
import { addChest } from '../chests.js';

export default {
  name: 'morze',
  title: 'Morze', emoji: '🌊', travelKey: 'KeyD',
  sky: 0xa8e6ff, ground: 0x1e88e5, sign: 0x2196f3,
  water: true, // poza wyspami jest woda
  // Potwory w podartym ubraniu (ragged) zyja tylko w morzu
  monsters: { normal: 2, big: 3, magic: 2, ragged: 3, bomber: 1 },

  build(world) {
    addIsland(world, 0, -3, 11); // wyspa startowa z domkiem
    for (let i = 0; i < 9; i++) {
      const radius = rand(4, 8);
      const spot = findSpot(world, 22, radius + 3, 10);
      if (!spot) continue;
      addIsland(world, spot.x, spot.z, radius);
      if (world.chests.length === 0) {
        // Na jednej wysepce stoi skrzynia z szarym mieczem z klejnotami
        addChest(world, spot.x, spot.z + radius * 0.8, 'gem');
      }
    }
    for (let i = 0; i < 12; i++) {
      const spot = findSpot(world, 14, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
  },
};
