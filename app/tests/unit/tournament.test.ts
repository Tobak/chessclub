import { beforeAll, describe, expect, test } from 'vitest';
import { NoPairing, useFactory } from '@/lib/engine';
import { berger, checkRound, currentRound, finished, gameId, nextRound, roundsFor, standings, turns } from '@/lib/tournament';
import type { Game, Result, Sit, Tournament } from '@/lib/types';

beforeAll(() => useFactory(async () => (await import('../../public/engine/bbp.mjs' as string)).default()));

/** The same "random" numbers in every run. */
function dice(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}
const make = (n: number, rounds: number, system: Tournament['system'] = 'swiss'): Tournament => ({
  id: 'ev', system, rounds, rated: true, pairings: [], players: Array.from({ length: n }, (_, i) => ({ id: `p${String(i + 1).padStart(3, '0')}`, rating: 2000 - i * 7, out: false })),
});
class Book {
  games = new Map<string, Game>();
  find = (id: string) => this.games.get(id);
  put(t: Tournament, round: number, i: number, result: Result, forfeit = false) {
    const p = t.pairings[round - 1].pairs[i];
    const id = gameId(t.id, round, p);
    this.games.set(id, { id, whiteId: p.w, blackId: p.b, result, date: '2026-01-01', eventId: t.id, rated: !forfeit, forfeit, round });
  }
}

describe('Swiss', () => {
  test('first round: top half against bottom half, colours in turn', async () => {
    const r = await nextRound(make(8, 5), [], () => undefined);
    expect(r.pairs.map(p => [p.w, p.b].sort().map(x => Number(x.slice(1))))).toEqual([[1, 5], [2, 6], [3, 7], [4, 8]]);
    expect(r.pairs.map(p => p.w < p.b)).toEqual([true, false, true, false]);
    expect(r.bye).toBeNull();
  });
  test('an odd number: the lowest gets the bye, worth a point', async () => {
    const t = make(7, 4);
    t.pairings.push(await nextRound(t, [], () => undefined));
    expect(t.pairings[0].bye).toBe('p007');
    expect(turns(t, 'p007', () => undefined)[0].score).toBe(1);
  });

  // Whole tournaments with upsets, forfeits, absences, withdrawals and late arrivals.
  test.each([[6, 3], [9, 5], [14, 6], [23, 7], [40, 7], [61, 9], [120, 9]])('%i players, %i rounds keep to the rules', async (n, rounds) => {
    const roll = dice(n);
    const t = make(n, rounds);
    const book = new Book();
    for (let round = 1; round <= rounds; round++) {
      const sit: Sit[] = n < 9 ? [] : t.players.filter(p => !p.out && roll() < 0.05).map(p => ({ id: p.id, half: roll() < 0.5 }));
      if (n >= 14 && round === 3) t.players[4].out = true;
      if (n >= 14 && round === 2) t.players.push({ id: 'late', rating: 1777, out: false });
      const r = await nextRound(t, sit, book.find);
      t.pairings.push(r);
      const there = [...r.pairs.flatMap(p => [p.w, p.b]), ...(r.bye ? [r.bye] : []), ...r.sit.map(s => s.id)];
      expect(new Set(there).size).toBe(there.length); // nobody twice
      expect(there.length).toBe(t.players.length); // nobody forgotten
      r.pairs.forEach((_, i) => {
        const x = roll();
        const forfeit = roll() < 0.04;
        book.put(t, round, i, forfeit ? (x < 0.4 ? '1-0' : x < 0.8 ? '0-1' : '0-0') : x < 0.42 ? '1-0' : x < 0.62 ? '1/2' : '0-1', forfeit);
      });
    }
    for (const p of t.players) {
      const list = turns(t, p.id, book.find);
      const played = list.filter(x => x.kind === 'game');
      expect(new Set(played.map(x => x.opponent)).size).toBe(played.length); // never the same opponent again
      expect(list.filter(x => x.kind === 'bye').length).toBeLessThanOrEqual(1);
      // Colours: no more than two apart, nor three the same in a row. FIDE lets go of this only for leaders in the last round.
      const colours = played.slice(0, list.at(-1)!.kind === 'game' ? -1 : undefined).map(x => (x.white ? 'w' : 'b')).join('');
      expect(colours).not.toMatch(/www|bbb/);
      expect(Math.abs([...colours].reduce((d, c) => d + (c === 'w' ? 1 : -1), 0))).toBeLessThanOrEqual(2);
    }
    expect(finished(t, book.find)).toBe(true);
    const table = standings(t, book.find);
    const given = t.pairings.reduce((sum, r, i) => sum + (r.bye ? 1 : 0) + r.sit.filter(s => s.half).length / 2
      + r.pairs.filter(p => book.find(gameId('ev', i + 1, p))!.result !== '0-0').length, 0);
    expect(table.reduce((sum, r) => sum + r.points, 0)).toBe(given); // no point lost or made up
  }, 60000);

  test('says so when everybody has met everybody', async () => {
    const t = make(4, 5);
    const book = new Book();
    for (let round = 1; round <= 3; round++) {
      t.pairings.push(await nextRound(t, [], book.find));
      [0, 1].forEach(i => book.put(t, round, i, '1/2'));
    }
    await expect(nextRound(t, [], book.find)).rejects.toBeInstanceOf(NoPairing);
  });
  test('a missing result keeps the round open', async () => {
    const t = make(4, 3);
    const book = new Book();
    t.pairings.push(await nextRound(t, [], book.find));
    book.put(t, 1, 0, '1-0');
    expect([currentRound(t, book.find), finished(t, book.find)]).toEqual([1, false]);
  });
});

describe('round robin', () => {
  test('the Berger table for eight', () => {
    const rounds = berger(['1', '2', '3', '4', '5', '6', '7', '8'], false).map(r => r.pairs.map(p => `${p.w}-${p.b}`).sort().join(' '));
    expect(rounds.slice(0, 3)).toEqual(['1-8 2-7 3-6 4-5', '1-2 6-4 7-3 8-5', '2-8 3-1 4-7 5-6']);
  });
  test.each([[4, false], [5, false], [10, false], [7, true], [12, true]])('%i players, twice: %s', (n, twice) => {
    const ids = Array.from({ length: n }, (_, i) => `x${i}`);
    const rounds = berger(ids, twice);
    expect(rounds.length).toBe(roundsFor(twice ? 'double' : 'robin', n));
    for (const r of rounds) expect(new Set([...r.pairs.flatMap(p => [p.w, p.b]), ...(r.bye ? [r.bye] : [])]).size).toBe(n);
    const games = rounds.flatMap(r => r.pairs.map(p => `${p.w}-${p.b}`));
    expect(new Set(games).size).toBe(games.length);
    expect(games.length).toBe(((n * (n - 1)) / 2) * (twice ? 2 : 1));
  });
  test('level on points: the one who beat the stronger is ahead', () => {
    const t = make(4, 3, 'robin');
    t.pairings = berger(t.players.map(p => p.id), false);
    const book = new Book();
    const won: Record<string, string> = { 'p001p002': 'p001', 'p001p003': 'p003', 'p001p004': 'p001', 'p002p003': 'p002', 'p002p004': 'p002', 'p003p004': 'p004' };
    t.pairings.forEach((r, k) => r.pairs.forEach((p, i) => book.put(t, k + 1, i, won[[p.w, p.b].sort().join('')] === p.w ? '1-0' : '0-1')));
    // p001 and p002 have 2 each: p001 beat p002 (2) and p004 (1), p002 beat p003 (1) and p004 (1).
    expect(standings(t, book.find).map(r => [r.id, r.place, r.points, r.breaks[0]])).toEqual([['p001', 1, 2, 3], ['p002', 2, 2, 2], ['p003', 3, 1, 2], ['p004', 4, 1, 1]]);
  });
});

test('a round changed by hand: everybody once, and a warning for those who met', async () => {
  const t = make(4, 3);
  const book = new Book();
  t.pairings.push(await nextRound(t, [], book.find));
  [0, 1].forEach(i => book.put(t, 1, i, '1-0'));
  t.pairings.push(await nextRound(t, [], book.find));
  const first = t.pairings[0].pairs;
  expect(checkRound(t, 2, { ...t.pairings[1], pairs: first }, book.find)).toEqual({ wrong: false, again: first });
  expect(checkRound(t, 2, { ...t.pairings[1], pairs: [first[0], { w: first[0].w, b: first[1].b }] }, book.find).wrong).toBe(true);
});
