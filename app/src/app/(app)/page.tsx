'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PlayerLink, Standing } from '@/components/bits';
import { EntryDialog, GameDialog, PlayerDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { dayName, longDate, relative, today } from '@/lib/dates';
import { funds, summary, toBill } from '@/lib/finance';
import { useAccounts } from '@/lib/hooks';
import { money } from '@/lib/money';
import { useRecords } from '@/lib/store';
import { t, tn, useLang } from '@/lib/i18n';
import { uses } from '@/lib/kinds';

export default function Overview() {
  useLang();
  const { org, canEdit } = useSession();
  const players = useRecords('players');
  const charges = useRecords('charges');
  const ledger = useRecords('money');
  const events = useRecords('events').list;
  const all = useAccounts();
  const [open, setOpen] = useState<'member' | 'in' | 'out' | 'game' | null>(null);
  const day = today();
  const close = () => setOpen(null);
  const dialogs = <>
    {open === 'member' && <PlayerDialog onClose={close} />}
    {(open === 'in' || open === 'out') && <EntryDialog kind={open} onClose={close} />}
    {open === 'game' && <GameDialog onClose={close} />}
  </>;
  if (!players.ready || !ledger.ready || !charges.ready) return <p className="muted">{t('Loading…')}</p>;
  if (!players.list.length && !ledger.list.length) {
    return (
      <>
        <div className="head"><h1>{t('Start with your members')}</h1></div>
        <div className="panel"><div className="body stack">
          <p>{t('Once they are here, this page shows who owes fees, what money the club has and what is coming up.')}</p>
          <p>{t('Set the fees in Settings first, then add members. In the ledger, enter what the club has now as “Opening balance”.')}</p>
          {canEdit && <div className="row"><button type="button" className="btn primary" onClick={() => setOpen('member')}>{t('Add a member')}</button><Link className="btn" href="/settings">{t('Settings')}</Link></div>}
        </div></div>
        {dialogs}
      </>
    );
  }
  const f = funds(ledger.list);
  const month = summary(ledger.list, day.slice(0, 7));
  const owing = players.list.map(p => ({ p, a: all.get(p.id)! })).filter(x => x.a.owed > 0).sort((x, y) => y.a.overdue - x.a.overdue || y.a.owed - x.a.owed);
  const owed = owing.reduce((n, x) => n + x.a.owed, 0);
  const unbilled = org.plans.reduce((n, plan) => n + toBill(plan, players.list, charges.byId, day).length, 0);
  const coming = events.filter(e => e.date >= day).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)).slice(0, 6);
  const refunds = ledger.list.filter(m => !m.void && m.paidBy && !m.refundedOn);
  const sum = (n: number) => money(n, org.currency);
  return (
    <>
      <div className="head">
        <h1>{dayName(day)} {longDate(day)}</h1>
        {canEdit && <>
          {uses(org, 'attendance') && <Link className="btn" href="/attendance">{t('Take the register')}</Link>}
          {uses(org, 'games') && <button type="button" className="btn" onClick={() => setOpen('game')}><Plus size={16} aria-hidden />{t('Result')}</button>}
          <button type="button" className="btn" onClick={() => setOpen('out')}><Plus size={16} aria-hidden />{t('Expense')}</button>
          <button type="button" className="btn primary" onClick={() => setOpen('in')}><Plus size={16} aria-hidden />{t('Payment')}</button></>}
      </div>
      {unbilled > 0 && canEdit && <p className="note" style={{ marginBottom: '1rem' }}>{tn(unbilled, 'One member has not been charged the current fee.', '{n} members have not been charged the current fee.')} <Link href="/fees">{t('Go to Fees')}</Link></p>}
      <dl className="figures num">
        <div><dt>{t('The club has')}</dt><dd className={f.cash + f.bank < 0 ? 'bad' : ''}>{sum(f.cash + f.bank)}</dd></div>
        <div><dt>{t('In cash')}</dt><dd>{sum(f.cash)}</dd></div>
        <div><dt>{t('In the bank')}</dt><dd>{sum(f.bank)}</dd></div>
        <div><dt>{t('Members owe')}</dt><dd>{sum(owed)}</dd></div>
        <div><dt>{t('Income less expenses, this month')}</dt><dd className={month.income < month.expenses ? 'bad' : ''}>{sum(month.income - month.expenses)}</dd></div>
      </dl>
      <div className="cols">
        <Panel title={t('Who owes fees')} action={<Link href="/fees" className="small">{t('All fees')}</Link>}>
          {owing.length ? <ul className="list">{owing.slice(0, 10).map(({ p, a }) => <li key={p.id}><div className="grow"><PlayerLink id={p.id} /></div><Standing a={a} /></li>)}</ul>
            : <p className="empty">{t('Nobody owes anything.')}</p>}
          {owing.length > 10 && <p className="empty small"><Link href="/fees">{t('See all {n}', { n: owing.length })}</Link></p>}
        </Panel>
        <div className="stack">
          <Panel title={t('Coming up')} action={<Link href="/events" className="small">{t('All events')}</Link>}>
            {coming.length ? <ul className="list">{coming.map(e => (
              <li key={e.id}><div className="grow"><Link href={`/event?id=${e.id}`} prefetch={false}>{e.title}</Link><div className="small muted">{[e.time, e.place, uses(org, 'signups') && e.people?.length && (e.places ? t('{n} of {all} places taken', { n: e.people.length, all: e.places }) : tn(e.people.length, 'One person', '{n} people'))].filter(Boolean).join(', ')}</div></div>
                <span className="small muted">{relative(e.date)}</span></li>
            ))}</ul> : <p className="empty">{t('No events planned.')}</p>}
          </Panel>
          {refunds.length > 0 && <Panel title={t('Members to pay back')} action={<Link href="/money?show=refund" className="small">{t('Ledger')}</Link>}>
            <ul className="list">{refunds.map(m => <li key={m.id}><div className="grow"><PlayerLink id={m.paidBy} /><div className="small muted">{m.text || m.party}</div></div><span className="num">{sum(m.cents)}</span></li>)}</ul>
          </Panel>}
        </div>
      </div>
      {dialogs}
    </>
  );
}
