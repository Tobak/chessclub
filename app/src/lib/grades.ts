import type { Grade, Rank } from './types';

const stamp = (g: Grade) => g.createdAt?.seconds ?? Infinity; // not yet on the server: written just now
const later = (a: Grade, b: Grade) => a.date > b.date || (a.date === b.date && stamp(a) > stamp(b));

/** Each member's grade now: the last one they passed, by date, then by when it was written. */
export function currentGrades(grades: Grade[]): Map<string, Grade> {
  const now = new Map<string, Grade>();
  for (const g of grades) {
    const was = now.get(g.playerId);
    if (!was || later(g, was)) now.set(g.playerId, g);
  }
  return now;
}
/** Highest first, then by name. Those without a grade last. */
export function byGrade<T extends { id: string; name: string }>(people: T[], now: Map<string, Grade>, ranks: Rank[]): T[] {
  const at = (id: string) => ranks.findIndex(r => r.id === now.get(id)?.rank);
  return [...people].sort((a, b) => at(b.id) - at(a.id) || a.name.localeCompare(b.name));
}
export const rankName = (ranks: Rank[], id?: string | null) => ranks.find(r => r.id === id)?.name ?? '';
