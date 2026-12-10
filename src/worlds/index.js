// Lista wszystkich swiatow. Zeby dodac nowy swiat: zrob plik obok (np. kopie pustynia.js)
// i dopisz go tutaj. Jesli ma "travelKey", sam pojawi sie w menu w domku.
//
// Co mozna wpisac w swiat:
//   name, title, emoji    - nazwa w kodzie, nazwa na ekranie i obrazek w menu
//   travelKey             - klawisz w domku, ktory tu przenosi (np. 'KeyA')
//   sky, ground, sign     - kolory nieba, ziemi i tabliczki na domku
//   monsters              - ile jakich potworow tu zyje, np. { normal: 5, big: 3 }
//   build(world)          - funkcja, ktora stawia rzeczy na mapie
//   water: true           - poza wyspami jest woda
//   returnHouse: false    - bez domku powrotnego do wioski
//   monstersReturn: false - pokonane potwory juz nie wracaja
//   turretsExpire: false  - wiezyczki nie znikaja same
//   arrivalMessage()      - napis po wejsciu do swiata
import wioska from './wioska.js';
import pustynia from './pustynia.js';
import morze from './morze.js';
import dzungla from './dzungla.js';
import swiatynia from './swiatynia.js';
import boss from './boss.js';

export const START_WORLD = 'wioska';

export const WORLDS = {};
for (const info of [wioska, pustynia, morze, dzungla, swiatynia, boss]) WORLDS[info.name] = info;
