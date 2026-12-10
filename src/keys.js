// Ktore klawisze sa teraz wcisniete. Zapisuje to input.js, a czyta bohater.
export const keys = new Set();
export const fast = { key: null }; // klawisz, ktory wlaczyl szybki ruch (dwa szybkie klikniecia)

export function releaseAllKeys() {
  keys.clear();
  fast.key = null;
}
