// Wioska: tu zaczyna sie gra. W domkach wybierasz, do jakiego swiata sie teleportowac.
import { findSpot } from '../ground.js';
import { addHouse } from '../props.js';

export default {
  name: 'wioska',
  title: 'Wioska',
  sky: 0x87ceeb, ground: 0x4caf50, sign: 0xffffff,
  monsters: { normal: 5, big: 3, magic: 2, bomber: 1 },
  returnHouse: false, // z wioski nie trzeba wracac do wioski

  build(world) {
    for (let i = 0; i < 15; i++) {
      const spot = findSpot(world, 8, 6);
      if (spot) addHouse(world, spot.x, spot.z); // w srodku wybierasz swiat
    }
  },
};
