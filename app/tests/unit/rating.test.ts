import { expect, test } from 'vitest';
import { eventTable, ratings } from '@/lib/rating';
import type { Game, Player, Result } from '@/lib/types';

const players = ['a', 'b', 'c'].map(id => ({ id, startRating: 1200 }) as Player);
let n = 0;
const game = (whiteId: string, blackId: string, result: Result, more: Partial<Game> = {}) =>
  ({ id: `g${String(n++).padStart(3, '0')}`, whiteId, blackId, result, date: '2026-01-01', rated: true, eventId: null, ...more }) as Game;

test('equals: the winner takes what the loser gives, a draw changes nothing', () => {
  const { table, changes } = ratings(players, [game('a', 'b', '1-0')]);
  expect(['a', 'b', 'c'].map(id => table.get(id)!.rating)).toEqual([1220, 1180, 1200]);
  expect([...changes.values()]).toEqual([{ white: 20, black: -20 }]);
  expect(ratings(players, [game('a', 'b', '1/2')]).table.get('a')!.rating).toBe(1200);
});
test('games count in the order they were played, not entered', () => {
  const [first, second] = [game('a', 'b', '1-0', { date: '2026-01-01' }), game('b', 'c', '1-0', { date: '2026-01-02' })];
  expect(ratings(players, [second, first]).table).toEqual(ratings(players, [first, second]).table);
});
test('unrated games and unknown players leave ratings alone', () => {
  const { table } = ratings(players, [game('a', 'b', '1-0', { rated: false }), game('a', 'zzz', '1-0')]);
  expect(table.get('a')).toEqual({ rating: 1200, games: 0, won: 0, drawn: 0, lost: 0 });
});
test('after 30 games a rating moves half as fast', () => {
  const draws = Array.from({ length: 30 }, () => game('a', 'b', '1/2'));
  expect(ratings(players, [...draws, game('a', 'b', '1-0')]).table.get('a')!.rating).toBe(1210);
});
test('an event table, with Sonneborn-Berger between equals', () => {
  // a beat b (1.5 points) and drew with c (1 point): 1.5 + 0.5 = 2. b beat c and drew with c: 1 + 0.5 = 1.5.
  const t = eventTable([game('a', 'b', '1-0'), game('b', 'c', '1-0'), game('c', 'a', '1/2'), game('c', 'b', '1/2')]);
  expect(t).toEqual([{ id: 'a', points: 1.5, games: 2, sb: 2 }, { id: 'b', points: 1.5, games: 3, sb: 1.5 }, { id: 'c', points: 1, games: 3, sb: 1.5 }]);
});
