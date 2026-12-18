import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { percent, rates, sessionOf } from '@/lib/attendance';
import { byGrade, currentGrades, rankName } from '@/lib/grades';
import { iconOf, KIND_IDS, KINDS, kindOf, MODULES, modulesOf, ranksOf, startOf, uses, withCurrent } from '@/lib/kinds';
import type { Attendance, Grade } from '@/lib/types';

const grade = (playerId: string, rank: string, date: string, seconds?: number): Grade =>
  ({ id: `${playerId}${rank}`, playerId, rank, date, note: '', createdAt: seconds === undefined ? null : ({ seconds } as Grade['createdAt']) });

test('a club made before there were kinds is a chess club with games', () => {
  expect(kindOf({})).toBe('chess');
  expect(modulesOf({})).toEqual(['games']);
  expect(uses({ kind: 'martial' }, 'grades')).toBe(true);
  expect(uses({ kind: 'martial', modules: ['attendance'] }, 'grades')).toBe(false);
  expect(kindOf({ kind: 'nonsense' as never })).toBe('chess');
});
test('every kind starts with fees, and its groups get ids', () => {
  for (const k of Object.keys(KINDS) as (keyof typeof KINDS)[]) expect(startOf(k).plans.length).toBeGreaterThan(0);
  expect(startOf('band').groups!.map(g => g.id)).toEqual(['g0', 'g1']);
  expect(ranksOf({}).length).toBe(10);
  expect(withCurrent(['Board'], 'Costume')).toEqual(['Board', 'Costume']);
  expect(withCurrent(['Board'], 'Board')).toEqual(['Board']);
});
test('the grade a member holds is the last one they passed', () => {
  const now = currentGrades([grade('a', 'r1', '2026-01-10', 5), grade('a', 'r2', '2026-06-01', 3), grade('b', 'r0', '2026-02-01', 1),
    grade('b', 'r3', '2026-02-01', 9), grade('c', 'r1', '2026-03-01', 4), grade('c', 'r2', '2026-03-01')]);
  expect(now.get('a')!.rank).toBe('r2'); // a later date, though written earlier
  expect(now.get('b')!.rank).toBe('r3'); // the same day: the one written last
  expect(now.get('c')!.rank).toBe('r2'); // not on the server yet: written just now
  const ranks = ranksOf({});
  expect(byGrade([{ id: 'a', name: 'A' }, { id: 'z', name: 'Z' }, { id: 'b', name: 'B' }], now, ranks).map(p => p.id)).toEqual(['b', 'a', 'z']);
  expect(rankName(ranks, 'r1')).toBe(ranks[1].name);
});
test('attendance counts the last sessions, and only those since a member joined', () => {
  const s = (date: string, present: string[]): Attendance => ({ id: `g_${date}`, groupId: 'g', date, present, note: '' });
  const list = [s('2026-01-01', ['a']), s('2026-01-08', ['a', 'b']), s('2026-01-15', ['b']), s('2026-01-22', ['a', 'b']), { ...s('2026-01-08', ['a']), id: 'h', groupId: 'h' }];
  const { sessions, of } = rates(list, 'g', new Map([['a', '2025-01-01'], ['b', '2026-01-08']]), '2026-01-31', 3);
  expect(sessions.map(x => x.date)).toEqual(['2026-01-22', '2026-01-15', '2026-01-08']);
  expect(of.get('a')).toEqual({ came: 2, of: 3 });
  expect(of.get('b')).toEqual({ came: 3, of: 3 });
  expect(percent(of.get('a'))).toBe(67);
  expect(percent({ came: 0, of: 0 })).toBeNull();
  expect(sessionOf(list, 'h', '2026-01-08')!.id).toBe('h');
});

test('the admin panel knows the same kinds and modules, and every kind has its icon', () => {
  const admin = JSON.parse(readFileSync('../admin/kinds.json', 'utf8'));
  expect(admin.kinds).toEqual(Object.fromEntries(KIND_IDS.map(k => [k, { name: KINDS[k].name, modules: KINDS[k].modules }])));
  expect(admin.modules).toEqual(Object.fromEntries(Object.entries(MODULES).map(([m, x]) => [m, x.name])));
  for (const k of KIND_IDS) expect(existsSync(`public${iconOf({ kind: k })}`), k).toBe(true);
  expect(iconOf({})).toBe('/icon.svg');
});
