import { describe, expect, test } from 'vitest';
import { account, chargeId, funds, periodOf, receiptNumbers, summary, toBill } from '@/lib/finance';
import { toCents } from '@/lib/money';
import type { Charge, Entry, Plan, Player } from '@/lib/types';
import { Timestamp } from 'firebase/firestore';

const who = { byId: 'u', byName: 'U', void: false };
const charge = (id: string, cents: number, due: string, more: Partial<Charge> = {}): Charge =>
  ({ id, playerId: 'p', text: id, cents, date: due, due, planId: null, period: null, ...who, ...more });
let n = 0;
const entry = (kind: Entry['kind'], cents: number, more: Partial<Entry> = {}): Entry => ({
  id: `m${n++}`, kind, cents, date: '2026-03-10', category: kind === 'in' ? 'Member fees' : 'Rent', text: '', party: '', ref: '', purse: 'cash',
  playerId: null, paidBy: null, refundedOn: null, ...who, ...more,
});
const pays = (cents: number, more: Partial<Entry> = {}) => entry('in', cents, { playerId: 'p', ...more });

describe('what a member owes', () => {
  const charges = [charge('feb', 1500, '2026-02-15'), charge('jan', 1500, '2026-01-15'), charge('apr', 1500, '2026-04-15')];
  test('a payment covers the oldest charge first, in part if need be', () => {
    const a = account('p', charges, [pays(2000)], '2026-03-01');
    expect([a.owed, a.overdue, a.since]).toEqual([2500, 1000, '2026-02-15']);
    expect(Object.fromEntries(a.left)).toEqual({ jan: 0, feb: 1000, apr: 1500 });
  });
  test('paying too much is kept for the next charge', () => {
    expect(account('p', charges.slice(0, 2), [pays(5000)], '2026-03-01').owed).toBe(-2000);
    expect(account('p', charges, [pays(5000)], '2026-03-01').left.get('apr')).toBe(0);
  });
  test('what is cancelled does not count', () => {
    const a = account('p', [charge('a', 1000, '2026-01-01'), charge('b', 700, '2026-01-01', { void: true })], [pays(400), pays(600, { void: true })], '2026-03-01');
    expect(a.owed).toBe(600);
  });
  test('a donation pays no fee, and a refund undoes a payment', () => {
    const list = [pays(1500), pays(900, { category: 'Donation' }), entry('out', 500, { category: 'Refund to member', playerId: 'p' })];
    expect(account('p', [charge('a', 1500, '2026-01-01')], list, '2026-03-01').owed).toBe(500);
  });
  test('due today is not overdue yet', () => {
    expect(account('p', [charge('a', 100, '2026-03-01')], [], '2026-03-01').overdue).toBe(0);
  });
});

describe('what the club has', () => {
  test('cash, bank and moves between them', () => {
    const f = funds([entry('in', 10000), entry('in', 5000, { purse: 'bank' }), entry('out', 2500), entry('move', 3000), entry('move', 1000, { purse: 'bank' }), entry('out', 9999, { void: true })]);
    expect(f).toEqual({ cash: 5500, bank: 7000, toRefund: 0 });
  });
  test('a member who paid is owed until paid back, and only then does money leave', () => {
    expect(funds([entry('in', 5000), entry('out', 2000, { paidBy: 'p' })])).toEqual({ cash: 5000, bank: 0, toRefund: 2000 });
    expect(funds([entry('in', 5000), entry('out', 2000, { paidBy: 'p', refundedOn: '2026-03-11' })])).toEqual({ cash: 3000, bank: 0, toRefund: 0 });
  });
  test('the year leaves out opening balances and moves, and takes refunds off the fees', () => {
    const y = summary([
      entry('in', 4000), entry('in', 90000, { category: 'Opening balance' }), entry('move', 700), entry('out', 1000),
      entry('out', 500, { category: 'Refund to member' }), entry('out', 800, { date: '2025-12-31' }),
    ], '2026');
    expect([y.income, y.expenses]).toEqual([3500, 1000]);
  });
  test('typed amounts become exact cents', () => {
    expect([toCents('19.99'), toCents('0,29'), toCents('1.15'), toCents('')]).toEqual([1999, 29, 115, 0]);
  });
});

describe('regular fees', () => {
  const plan: Plan = { id: 'adult', name: 'Adults', cents: 1500, every: 'quarter' };
  const player = (id: string, more: Partial<Player> = {}) => ({ id, active: true, planId: 'adult', joined: '2026-01-01', ...more }) as Player;
  test('periods', () => {
    expect([periodOf('month', '2026-12-17'), periodOf('quarter', '2026-12-17'), periodOf('quarter', '2026-04-01'), periodOf('year', '2026-12-17')])
      .toEqual(['2026-12', '2026-Q4', '2026-Q2', '2026']);
  });
  test('charged once for each period, and only those who pay this fee', () => {
    const list = [player('a'), player('b'), player('gone', { active: false }), player('other', { planId: 'junior' }), player('later', { joined: '2026-06-01' })];
    const charged = new Set([chargeId('a', 'adult', '2026-Q1')]);
    expect(toBill(plan, list, charged, '2026-02-03').map(p => p.id)).toEqual(['b']);
    expect(toBill(plan, list, charged, '2026-04-03').map(p => p.id)).toEqual(['a', 'b']);
  });
});

describe('receipt numbers', () => {
  const at = (s: number) => new Timestamp(s, 0);
  const a = entry('in', 100, { id: 'zz', createdAt: at(20) });
  const b = entry('in', 100, { id: 'aa', createdAt: at(10) });
  const cancelled = entry('in', 100, { id: 'cc', createdAt: at(15), void: true });
  const out = entry('out', 100, { id: 'oo', createdAt: at(12) });
  const tie = entry('in', 100, { id: 'ab', createdAt: at(20) });
  test('go in the order the server saved the money that came in, cancelled payments included', () => {
    const n = receiptNumbers([a, b, cancelled, out, tie]);
    expect([n.get('aa'), n.get('cc'), n.get('ab'), n.get('zz'), n.get('oo')]).toEqual([1, 2, 3, 4, undefined]);
  });
  test('wait for the server before giving a number', () => {
    const n = receiptNumbers([a, b, entry('in', 100, { id: 'new', createdAt: at(5) })], new Set(['new']));
    expect([n.get('aa'), n.get('zz'), n.get('new')]).toEqual([1, 2, undefined]);
  });
});
