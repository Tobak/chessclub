import { pointsOf } from './tournament';
import type { Game, Player } from './types';

/*
 * Elo, worked out from every game each time it is needed. So a result entered wrong can be
 * corrected at any time, and everything after it follows.
 */
export interface Standing { rating: number; games: number; won: number; drawn: number; lost: number }
export interface Change { white: number; black: number }
export const START = 1200;
const NEW_GAMES = 30; // until then a rating moves faster

export const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
const when = (g: Game) => (g.createdAt ? g.createdAt.seconds + g.createdAt.nanoseconds / 1e9 : Infinity);
export const inOrder = (a: Game, b: Game) => a.date.localeCompare(b.date) || (when(a) === when(b) ? 0 : when(a) - when(b)) || a.id.localeCompare(b.id);

export function ratings(players: Player[], games: Game[]): { table: Map<string, Standing>; changes: Map<string, Change> } {
  const exact = new Map(players.map(p => [p.id, { rating: p.startRating || START, games: 0, won: 0, drawn: 0, lost: 0 }]));
  const changes = new Map<string, Change>();
  for (const g of [...games].sort(inOrder)) {
    const [w, b] = [exact.get(g.whiteId), exact.get(g.blackId)];
    if (!g.rated || g.forfeit || !w || !b) continue;
    const [score] = pointsOf(g.result);
    const off = score - expected(w.rating, b.rating);
    const k = (s: Standing) => (s.games < NEW_GAMES ? 40 : 20);
    const change = { white: k(w) * off, black: -k(b) * off };
    w.rating += change.white; b.rating += change.black;
    w.games++; b.games++;
    if (score === 1) { w.won++; b.lost++; } else if (score === 0) { w.lost++; b.won++; } else { w.drawn++; b.drawn++; }
    changes.set(g.id, { white: Math.round(change.white), black: Math.round(change.black) });
  }
  return { table: new Map([...exact].map(([id, s]) => [id, { ...s, rating: Math.round(s.rating) }])), changes };
}

/** Points in one event, the most first. Level on points, whoever beat the stronger field is ahead (Sonneborn-Berger). */
export function eventTable(games: Game[]): { id: string; points: number; games: number; sb: number }[] {
  const rows = new Map<string, { id: string; points: number; games: number; sb: number }>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { id, points: 0, games: 0, sb: 0 }).get(id)!;
  for (const g of games) {
    const [w, b, [p, q]] = [row(g.whiteId), row(g.blackId), pointsOf(g.result)];
    w.points += p; b.points += q; w.games++; b.games++;
  }
  for (const g of games) {
    const [w, b, [p, q]] = [row(g.whiteId), row(g.blackId), pointsOf(g.result)];
    w.sb += p * b.points; b.sb += q * w.points;
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || b.sb - a.sb || a.id.localeCompare(b.id));
}
