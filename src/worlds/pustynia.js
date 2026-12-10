// Pustynia: kaktusy, ktore kluja, skaly i piramidy ze zlotym mieczem.
import { rand } from '../helpers.js';
import { findSpot } from '../ground.js';
import { addCactus, addPyramid, addRock } from '../props.js';

export default {
  name: 'pustynia',
  title: 'Pustynia', emoji: '🏜️', travelKey: 'KeyA',
  sky: 0xffe0a3, ground: 0xe8c872, sign: 0xffc107,
  monsters: { normal: 5, big: 3, magic: 2, bomber: 1 },

  build(world) {
    for (let i = 0; i < 5; i++) {
      const size = rand(7, 12);
      const spot = findSpot(world, 16, size / 2 + 4, 10);
      if (spot) addPyramid(world, spot.x, spot.z, size);
    }
    for (let i = 0; i < 30; i++) {
      const spot = findSpot(world, 5, 2);
      if (spot) addCactus(world, spot.x, spot.z);
    }
    for (let i = 0; i < 18; i++) {
      const spot = findSpot(world, 5, 2);
      if (spot) addRock(world, spot.x, spot.z);
    }
  },
};
