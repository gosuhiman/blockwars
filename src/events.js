// Wydarzenia: jeden plik mowi "cos sie stalo", a inne pliki moga na to zareagowac.
// Dzieki temu np. nagrody za potwory nie musza byc wpisane w kod potworow.
//
// Wydarzenia w grze:
//   'monsterDefeated' (monster) - bohater albo wiezyczka pokonali potwora
//   'worldCleared'    (world)   - w swiecie nie zostal zaden potwor
//   'heroDefeated'    ()        - bohater stracil wszystkie serca
const listeners = {};

export function on(name, listener) {
  (listeners[name] ??= []).push(listener);
}

export function emit(name, data) {
  for (const listener of listeners[name] ?? []) listener(data);
}
