import { pairDutch } from './engine';
import type { Entrant, Game, Pair, Result, Round, Sit, Tournament } from './types';

/*
 * A tournament keeps who plays whom; each result is a game of its own, under an id that follows
 * from the pair. So two people can enter results at two boards at once, the ratings see the games
 * like any other, and a pair without a game is one still being played.
 */
export const gameId = (eventId: string, round: number, p: Pair) => `${eventId}_${round}_${p.w}_${p.b}`;
export type Find = (id: string) => Game | undefined;

/** What White and Black get, in points. */
export const pointsOf = (r: Result): [number, number] => (r === '1-0' ? [1, 0] : r === '0-1' ? [0, 1] : r === '1/2' ? [0.5, 0.5] : [0, 0]);

/** Best first: the order the starting numbers are given in. */
export const seeded = (players: Entrant[]) => [...players].sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));

export const roundDone = (t: Tournament, round: number, find: Find) => t.pairings[round - 1].pairs.every(p => find(gameId(t.id, round, p)));
/** The round being played: the first with a result missing, or else the last. 0 before the start. */
export function currentRound(t: Tournament, find: Find): number {
  const i = t.pairings.findIndex((_, i) => !roundDone(t, i + 1, find));
  return i < 0 ? t.pairings.length : i + 1;
}
export const finished = (t: Tournament, find: Find) => t.pairings.length >= t.rounds && t.pairings.length > 0 && currentRound(t, find) === t.pairings.length && roundDone(t, t.pairings.length, find);

// ── Standings ────────────────────────────────────────────────────────────
interface Turn { kind: 'game' | 'forfeit' | 'bye' | 'half' | 'none' | 'open'; opponent: string | null; white: boolean; score: number }

/** What a player did in each round that has been paired. */
export function turns(t: Tournament, id: string, find: Find): Turn[] {
  return t.pairings.map((r, i) => {
    const none: Turn = { kind: 'none', opponent: null, white: false, score: 0 };
    // In a round robin whoever has no opponent only waits; in a Swiss the bye is worth a win.
    if (r.bye === id) return t.system === 'swiss' ? { ...none, kind: 'bye', score: 1 } : none;
    const sit = r.sit.find(s => s.id === id);
    if (sit) return sit.half ? { ...none, kind: 'half', score: 0.5 } : none;
    const p = r.pairs.find(p => p.w === id || p.b === id);
    if (!p) return none;
    const white = p.w === id;
    const g = find(gameId(t.id, i + 1, p));
    return { kind: !g ? 'open' : g.forfeit ? 'forfeit' : 'game', opponent: white ? p.b : p.w, white, score: g ? pointsOf(g.result)[white ? 0 : 1] : 0 };
  });
}

export interface Row { id: string; place: number; points: number; breaks: number[]; played: number; won: number }
/**
 * Swiss: Buchholz without the worst opponent, Buchholz, Sonneborn-Berger. A round not played counts as if against
 * somebody with the player's own points, as FIDE's dummy opponent does. Round robin: Sonneborn-Berger, then wins.
 * Who is level on everything shares the place.
 */
export function standings(t: Tournament, find: Find): Row[] {
  const all = new Map(t.players.map(p => [p.id, turns(t, p.id, find)]));
  const points = new Map([...all].map(([id, list]) => [id, list.reduce((n, x) => n + x.score, 0)]));
  const swiss = t.system === 'swiss';
  const rows = t.players.map(({ id }) => {
    const own = points.get(id)!;
    let sb = 0;
    const met: number[] = [];
    for (const x of all.get(id)!) {
      if (x.kind === 'open' || (!swiss && !x.opponent)) continue;
      const theirs = x.opponent && (x.kind === 'game' || !swiss) ? points.get(x.opponent) ?? 0 : own;
      met.push(theirs);
      sb += x.score * theirs;
    }
    const buchholz = met.reduce((a, b) => a + b, 0);
    const won = all.get(id)!.filter(x => x.opponent && x.score === 1).length;
    return { id, place: 0, points: own, breaks: swiss ? [buchholz - (met.length ? Math.min(...met) : 0), buchholz, sb] : [sb, won], played: all.get(id)!.filter(x => x.kind === 'game').length, won };
  });
  const level = (a: Row, b: Row) => b.points - a.points || a.breaks.reduce((d, x, i) => d || b.breaks[i] - x, 0);
  const seed = new Map(seeded(t.players).map((p, i) => [p.id, i]));
  rows.sort((a, b) => level(a, b) || seed.get(a.id)! - seed.get(b.id)!);
  rows.forEach((r, i) => { r.place = i > 0 && level(rows[i - 1], r) === 0 ? rows[i - 1].place : i + 1; });
  return rows;
}

// ── Pairing ──────────────────────────────────────────────────────────────
/** The tournament so far, as the engine reads it. Columns are fixed: TRF counts characters. */
export function toTrf(t: Tournament, sit: Sit[], find: Find): string {
  const order = seeded(t.players);
  const number = new Map(order.map((p, i) => [p.id, i + 1]));
  const away = new Map(sit.map(s => [s.id, s.half]));
  const four = (n: number) => String(n).padStart(4);
  const lines = order.map((p, i) => {
    const past = turns(t, p.id, find);
    const total = past.reduce((n, x) => n + x.score, 0);
    const cells = past.map(x => {
      if (!x.opponent) return `0000 - ${x.kind === 'bye' ? 'U' : x.kind === 'half' ? 'H' : 'Z'}`;
      const result = x.kind === 'forfeit' ? (x.score === 1 ? '+' : '-') : x.score === 1 ? '1' : x.score === 0 ? '0' : '=';
      return `${four(number.get(x.opponent)!)} ${x.white ? 'w' : 'b'} ${result}`;
    });
    if (away.has(p.id)) cells.push(`0000 - ${away.get(p.id) ? 'H' : 'Z'}`); // not in the round to come
    const head = `001 ${four(i + 1)}      ${`Player ${i + 1}`.padEnd(33)} ${four(Math.min(9999, Math.round(p.rating)))}`;
    return `${head.padEnd(80)}${total.toFixed(1).padStart(4)} ${four(i + 1)}${cells.map(c => `  ${c}`).join('')}`;
  });
  return `012 Tournament\nXXR ${t.rounds}\nXXC white1\n${lines.join('\n')}\n`;
}

/** The next round of a Swiss. `sit`: who does not play in it. Those who withdrew never do. */
export async function nextRound(t: Tournament, sit: Sit[], find: Find): Promise<Round> {
  const gone = new Set(t.players.filter(p => p.out).map(p => p.id));
  const away = [...sit.filter(s => !gone.has(s.id)), ...[...gone].map(id => ({ id, half: false }))];
  const order = seeded(t.players);
  const points = new Map(t.players.map(p => [p.id, turns(t, p.id, find).reduce((n, x) => n + x.score, 0)]));
  const found = await pairDutch(toTrf(t, away, find));
  const pairs = found.filter(([, b]) => b).map(([w, b]) => ({ w: order[w - 1].id, b: order[b - 1].id, at: Math.min(w, b) }));
  // The first boards are for whoever leads.
  const [top, both] = [(p: Pair) => Math.max(points.get(p.w)!, points.get(p.b)!), (p: Pair) => points.get(p.w)! + points.get(p.b)!];
  pairs.sort((x, y) => top(y) - top(x) || both(y) - both(x) || x.at - y.at);
  const bye = found.find(([, b]) => !b);
  return { pairs: pairs.map(({ w, b }) => ({ w, b })), bye: bye ? order[bye[0] - 1].id : null, sit: away };
}

/** Everybody against everybody, by FIDE's Berger tables; the second time round with the colours changed over. */
export function berger(ids: string[], twice: boolean): Round[] {
  const n = ids.length + (ids.length % 2); // with an odd number, whoever draws the last place waits
  const id = (i: number): string | undefined => ids[i - 1];
  const rounds: Round[] = Array.from({ length: n - 1 }, () => ({ pairs: [], bye: null, sit: [] }));
  for (let i = 1; i < n; i++) for (let j = i + 1; j <= n; j++) {
    const r = rounds[((j === n ? 2 * i : i + j) - 2) % (n - 1)];
    const lowerWhite = j === n ? i <= n / 2 : (i + j) % 2 === 1;
    const [w, b] = lowerWhite ? [id(i), id(j)] : [id(j), id(i)];
    if (w && b) r.pairs.push({ w, b }); else r.bye = (w ?? b)!;
  }
  return twice ? [...rounds, ...rounds.map(r => ({ ...r, pairs: r.pairs.map(p => ({ w: p.b, b: p.w })) }))] : rounds;
}
export const roundsFor = (system: Tournament['system'], players: number) => {
  const all = Math.max(1, players - 1 + (players % 2));
  return system === 'swiss' ? Math.min(Math.max(3, Math.ceil(Math.log2(Math.max(2, players)))), Math.max(1, players - 1)) : system === 'robin' ? all : all * 2;
};
/** Drawing lots. */
export function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** What is wrong with a round changed by hand: somebody twice, or nobody at a board. And pairs that have met before. */
export function checkRound(t: Tournament, round: number, r: Round, find: Find): { wrong: boolean; again: Pair[] } {
  const before = t.pairings[round - 1];
  const who = (x: Round) => [...x.pairs.flatMap(p => [p.w, p.b]), ...(x.bye ? [x.bye] : [])].sort().join();
  const met = new Set(t.pairings.slice(0, round - 1).flatMap((x, i) => x.pairs.filter(p => !find(gameId(t.id, i + 1, p))?.forfeit).map(p => [p.w, p.b].sort().join())));
  return { wrong: who(before) !== who(r), again: r.pairs.filter(p => met.has([p.w, p.b].sort().join())) };
}
