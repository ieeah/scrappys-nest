/**
 * Cronologia di navigazione del dettaglio oggetto (varianti, blueprint, ingredienti).
 * Funzioni pure: la cronologia non scende mai sotto 1 elemento (l'oggetto iniziale).
 */

/** Aggiunge `next` in cima alla cronologia. */
export const pushHistory = <T>(history: readonly T[], next: T): T[] => [...history, next];

/** Rimuove l'ultimo elemento; con un solo elemento restituisce la stessa cronologia. */
export const popHistory = <T>(history: readonly T[]): readonly T[] =>
  history.length > 1 ? history.slice(0, -1) : history;
