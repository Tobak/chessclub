'use client';
import { Download, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PlayerLink, Standing } from '@/components/bits';
import { ChargeDialog, EntryDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { confirm, Panel, toast, useMore } from '@/components/ui';
import { billPlan } from '@/lib/actions';
import { download, toCsv } from '@/lib/csv';
import { longDate, today } from '@/lib/dates';
import { periodOf, toBill } from '@/lib/finance';
import { useAccounts } from '@/lib/hooks';
import { money } from '@/lib/money';
import { useRecords } from '@/lib/store';
import { FEES, type Plan, type Player } from '@/lib/types';
import { t, tn, useLang } from '@/lib/i18n';

export default function Fees() {
  useLang();
  const { org, me, canEdit, isOwner } = useSession();
  const players = useRecords('players');
  const charges = useRecords('charges');
  const ledger = useRecords('money');
  const ready = ledger.ready && players.ready && charges.ready;
  const all = useAccounts();
  const [charging, setCharging] = useState(false);
  const [paying, setPaying] = useState<Player | null>(null);
  const day = today();
  const sum = (n: number) => money(n, org.currency);
  const list = players.list.map(p => ({ p, a: all.get(p.id)! })).filter(x => x.a.owed > 0)
    .sort((x, y) => y.a.overdue - x.a.overdue || y.a.owed - x.a.owed || x.p.name.localeCompare(y.p.name));
  const { n, more } = useMore(list.length, '');
  const bill = async (plan: Plan, who: Player[]) => {
    if (!await confirm({
      title: t('Charge “{plan}” for {period}?', { plan: plan.name, period: periodOf(plan.every, day) }), yes: t('Charge {n}', { n: who.length }),
      text: tn(who.length, 'One member will owe {sum} more: {names}.', '{n} members will owe {sum} more each: {names}.', { sum: sum(plan.cents), names: who.map(p => p.name).join(', ') }),
    })) return;
    billPlan(org, me, plan, who);
    toast(tn(who.length, 'One member charged', '{n} members charged'));
  };
  const save = () => download(`fees-${day}.csv`, toCsv([
    [t('Member'), t('Phone'), t('Email'), t('Earliest due date'), t('Overdue'), t('Owes')],
    ...list.map(({ p, a }) => [p.name, p.phone, p.email, a.since, (a.overdue / 100).toFixed(2), (a.owed / 100).toFixed(2)]),
  ]), 'text/csv');
  if (!ready) return <p className="muted">{t('Loading…')}</p>;
  return (
    <>
      <div className="head">
        <h1>{t('Fees')}</h1>
        <button type="button" className="btn" disabled={!list.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <button type="button" className="btn primary" onClick={() => setCharging(true)}><Plus size={16} aria-hidden />{t('Charge members')}</button>}
      </div>
      <dl className="figures num">
        <div><dt>{t('Members owe')}</dt><dd>{sum(list.reduce((s, x) => s + x.a.owed, 0))}</dd></div>
        <div><dt>{t('Of that, overdue')}</dt><dd className={list.some(x => x.a.overdue > 0) ? 'bad' : ''}>{sum(list.reduce((s, x) => s + x.a.overdue, 0))}</dd></div>
      </dl>
      <div className="feecols">
        <Panel title={t('Who owes fees')}>
          <div className="scroll">{list.length ? <table>
            <thead><tr><th>{t('Member')}</th><th>{t('Earliest due date')}</th><th>{t('Status')}</th><th className="right">{t('Owes')}</th>{canEdit && <th />}</tr></thead>
            <tbody>{list.slice(0, n).map(({ p, a }) => (
              <tr key={p.id}>
                <td><PlayerLink id={p.id} /></td><td className={a.overdue > 0 ? 'bad' : ''}>{a.since && longDate(a.since)}</td><td><Standing a={a} /></td>
                <td className="right num"><strong>{sum(a.owed)}</strong></td>
                {canEdit && <td className="right"><button type="button" className="btn" title={t('Record a payment')} onClick={() => setPaying(p)}><Plus size={16} aria-hidden />{t('Payment')}</button></td>}
              </tr>
            ))}</tbody>
          </table> : <p className="empty">{t('Nobody owes anything.')}</p>}</div>
          {more}
        </Panel>
        <Panel title={t('Regular fees')} action={isOwner && <Link href="/settings" className="small">{t('Change')}</Link>}>
          {org.plans.length ? <ul className="list">{org.plans.map(plan => {
            const who = toBill(plan, players.list, charges.byId, day);
            const members = players.list.filter(p => p.active && p.planId === plan.id).length;
            const period = periodOf(plan.every, day);
            return (
              <li key={plan.id}>
                <div className="grow"><strong>{plan.name}</strong><div className="small muted">{sum(plan.cents)} {plan.every === 'month' ? t('a month') : plan.every === 'quarter' ? t('a quarter') : t('a year')}, {tn(members, 'one member', '{n} members')}</div></div>
                {who.length > 0 && canEdit ? <button type="button" className="btn primary" disabled={plan.cents <= 0} onClick={() => void bill(plan, who)}>{t('Charge {n} for {period}', { n: who.length, period })}</button>
                  : members > 0 && who.length === 0 && <span className="tag green">{t('{period} charged', { period })}</span>}
              </li>
            );
          })}</ul> : <p className="empty">{t('No regular fees. Add them in Settings.')}</p>}
        </Panel>
      </div>
      {charging && <ChargeDialog onClose={() => setCharging(false)} />}
      {paying && <EntryDialog kind="in" start={{ playerId: paying.id, category: FEES, cents: all.get(paying.id)?.owed ?? 0 }} onClose={() => setPaying(null)} />}
    </>
  );
}
