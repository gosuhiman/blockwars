// Stan gry: wszystko, co zmienia sie podczas grania, jest w jednym miejscu.
// Inne pliki czytaja i zmieniaja te liczby przez "game".
export const MAX_HEARTS = 20; // ile serc na poczatku

export const game = {
  // Swiaty
  current: null,   // swiat, w ktorym teraz jestesmy
  worlds: {},      // swiaty, ktore juz zbudowalismy
  menuOpen: false, // czy jestesmy w domku i wybieramy swiat

  // Serca i ochrona
  hearts: MAX_HEARTS,
  safeTimer: 0,       // ile sekund po zlapaniu nic Ci nie grozi
  shieldTimer: 0,     // ile sekund jeszcze dziala tarcza
  calmTimer: 0,       // ile sekund nikt Cie nie zaatakowal
  untouchable: false, // true = zaden potwor nie moze Cie bic (klawisz I)

  // Skakanie i latanie
  velocityY: 0,
  onGround: true,
  flyTimer: 0,     // ile sekund jeszcze latasz
  superJumps: 0,   // ile super skokow zostalo
  doubleHit: false, // czy nastepny cios zabiera 2 razy wiecej

  // Rzeczy bohatera
  hasKey: false,   // czy masz klucz do bossa
  potions: 0,      // ile mikstur masz
  hasSword: false,
  swordLevel: 0,   // im wyzszy poziom, tym lepszy miecz
  swordDamage: 0,  // ile serc zabiera Twoj miecz
  jumpDamage: 0,   // ile serc zabiera cios w podskoku (miecz dzungli)

  // Wiezyczki
  turretsReady: 0,       // ile wiezyczek mozesz postawic
  betterTurretsReady: 0, // ile lepszych wiezyczek mozesz postawic
  betterTurretWait: 0,   // ile sekund trzeba poczekac na nastepna lepsza wiezyczke
};
