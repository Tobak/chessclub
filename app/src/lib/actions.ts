import { chargeId, periodOf } from './finance';
import { addDays, today } from './dates';
import { t } from './i18n';
import { Changes, report } from './store';
import type { Charge, Entry, Member, Org, Plan, Player } from './types';

export const by = (me: Member) => ({ byId: me.id, byName: me.name, void: false });

/** Charges a plan's fee for the period that today is in. One batch takes at most 500 writes. */
export function billPlan(org: Org, me: Member, plan: Plan, who: Player[]): void {
  const day = today();
  const period = periodOf(plan.every, day);
  for (let i = 0; i < who.length; i += 400) {
    const c = new Changes();
    for (const p of who.slice(i, i + 400)) {
      c.create('charges', { playerId: p.id, text: `${plan.name} ${period}`, cents: plan.cents, date: day, due: addDays(day, org.dueDays), planId: plan.id, period, ...by(me) }, chargeId(p.id, plan.id, period));
    }
    c.save();
  }
}
export const cancelCharge = (c: Charge, me: Member, reason: string) =>
  new Changes().update('charges', c.id, { void: true, voidReason: reason, voidBy: me.name, voidById: me.id }).save();
export const cancelEntry = (m: Entry, me: Member, reason: string) =>
  new Changes().update('money', m.id, { void: true, voidReason: reason, voidBy: me.name, voidById: me.id }).save();

/** Wipes who they were. The money and the games stay, as the books and the other players' ratings need them. */
export function erasePerson(p: Player): void {
  report(new Changes().update('players', p.id, {
    name: t('Former member'), email: '', phone: '', birthYear: null, guardian: '', notes: '', listed: false, active: false, planId: null,
  }).commit());
}
