import { FEES, OPENING, REFUND, type Charge, type Entry, type Every, type Plan, type Player } from './types';

/*
 * Two lists hold all the money. `charges` is what members were asked to pay; `money` is the ledger,
 * what really came in and went out. A payment is not tied to one charge: it covers the oldest first,
 * so parts, late payments and paying ahead need nothing special. Neither list is ever edited:
 * a mistake is cancelled, with a reason, and written again.
 */
export interface Account {
  charged: number;
  paid: number;
  owed: number; // below zero: paid ahead
  overdue: number;
  since: string | null; // the earliest day something unpaid was due
  left: Map<string, number>; // per charge, what is still to pay
}
const NOTHING: Account = { charged: 0, paid: 0, owed: 0, overdue: 0, since: null, left: new Map() };

/** What a ledger line adds to a member's payments. */
const toward = (m: Entry) => (m.void || !m.playerId ? 0 : m.kind === 'in' && m.category === FEES ? m.cents : m.kind === 'out' && m.category === REFUND ? -m.cents : 0);

export function account(playerId: string, charges: Charge[], money: Entry[], day: string): Account {
  const mine = charges.filter(c => c.playerId === playerId && !c.void)
    .sort((a, b) => a.due.localeCompare(b.due) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const paid = money.reduce((sum, m) => sum + (m.playerId === playerId ? toward(m) : 0), 0);
  const a: Account = { ...NOTHING, paid, left: new Map() };
  let pot = paid;
  for (const c of mine) {
    const part = Math.max(0, Math.min(pot, c.cents));
    pot -= part;
    const left = c.cents - part;
    a.charged += c.cents;
    a.left.set(c.id, left);
    if (left > 0) {
      a.since ??= c.due;
      if (c.due < day) a.overdue += left;
    }
  }
  a.owed = a.charged - paid;
  return a;
}
export function accounts(players: Player[], charges: Charge[], money: Entry[], day: string): Map<string, Account> {
  const byPlayer = <T extends { playerId: string | null }>(list: T[]) => Map.groupBy(list, x => x.playerId);
  const [c, m] = [byPlayer(charges), byPlayer(money)];
  return new Map(players.map(p => [p.id, account(p.id, c.get(p.id) ?? [], m.get(p.id) ?? [], day)]));
}

/** What is in the cash box and in the bank. Something a member paid for only counts once they are paid back. */
export function funds(money: Entry[]): { cash: number; bank: number; toRefund: number } {
  const f = { cash: 0, bank: 0, toRefund: 0 };
  for (const m of money) {
    if (m.void) continue;
    if (m.kind === 'in') f[m.purse] += m.cents;
    else if (m.kind === 'move') { f[m.purse] -= m.cents; f[m.purse === 'cash' ? 'bank' : 'cash'] += m.cents; }
    else if (m.paidBy && !m.refundedOn) f.toRefund += m.cents;
    else f[m.purse] -= m.cents;
  }
  return f;
}

/** Income and expenses whose date starts with `when` (a year or a month). Money moved, or there from before, is neither. */
export function summary(money: Entry[], when: string) {
  const [into, out] = [new Map<string, number>(), new Map<string, number>()];
  for (const m of money) {
    if (m.void || m.kind === 'move' || m.category === OPENING || !m.date.startsWith(when)) continue;
    // A fee given back is less income, not an expense.
    if (m.kind === 'out' && m.category === REFUND) into.set(FEES, (into.get(FEES) ?? 0) - m.cents);
    else { const to = m.kind === 'in' ? into : out; to.set(m.category, (to.get(m.category) ?? 0) + m.cents); }
  }
  const sum = (x: Map<string, number>) => [...x.values()].reduce((a, b) => a + b, 0);
  return { into, out, income: sum(into), expenses: sum(out) };
}

export function periodOf(every: Every, day: string): string {
  const [year, month] = day.split('-');
  return every === 'year' ? year : every === 'month' ? `${year}-${month}` : `${year}-Q${Math.ceil(Number(month) / 3)}`;
}
/** One charge for each member, plan and period: the id itself stops two people from charging the same fee twice. */
export const chargeId = (playerId: string, planId: string, period: string) => `${playerId}_${planId}_${period}`;

/** Who has not been charged for the period that `day` is in. A cancelled charge was cancelled on purpose: it is not made again. */
export function toBill(plan: Plan, players: Player[], charged: { has: (id: string) => boolean }, day: string): Player[] {
  const period = periodOf(plan.every, day);
  return players.filter(p => p.active && p.planId === plan.id && p.joined <= day && !charged.has(chargeId(p.id, plan.id, period)));
}

/**
 * Receipt numbers, 1, 2, 3…, in the order the server saved the money that came in. Nothing is stored:
 * money is never deleted, only cancelled, and a cancelled payment keeps its number, so every device
 * counts the same and a number never changes once given. What the server has not stamped yet
 * (`pending`) gets none: offline, this device cannot know what others wrote in the meantime.
 */
export function receiptNumbers(entries: Entry[], pending: ReadonlySet<string> = new Set()): Map<string, number> {
  const stamp = (e: Entry) => (e.createdAt ? e.createdAt.seconds * 1e9 + e.createdAt.nanoseconds : Infinity);
  const ins = entries.filter(e => e.kind === 'in' && !pending.has(e.id) && e.createdAt)
    .sort((a, b) => stamp(a) - stamp(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return new Map(ins.map((e, i) => [e.id, i + 1]));
}
