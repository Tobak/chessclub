'use client';
import { ArrowLeftRight, Download, Plus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { EntryTable } from '@/components/bits';
import { EntryDialog, EntryView } from '@/components/forms';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { today } from '@/lib/dates';
import { funds } from '@/lib/finance';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { matches } from '@/lib/text';
import { EXPENSES, INCOME, type Entry } from '@/lib/types';
import { say, t, useLang } from '@/lib/i18n';

export default function Ledger() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('money');
  const players = useRecords('players').byId;
  const { get, go } = useQuery();
  const [typed, setTyped] = useState('');
  const q = useDeferredValue(typed);
  const [open, setOpen] = useState<Entry['kind'] | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [year, show, category] = [get('year'), get('show'), get('category')];
  const name = (id: string | null) => (id ? players.get(id)?.name ?? t('Deleted member') : '');
  const years = [...new Set([today().slice(0, 4), ...list.map(m => m.date.slice(0, 4))])].sort().reverse();
  const shown = list.filter(m => (!year || m.date.startsWith(year)) && (!category || m.category === category)
    && (!show || (show === 'refund' ? !m.void && !!m.paidBy && !m.refundedOn : show === 'void' ? m.void : m.kind === show))
    && (!q || matches(q, say(m.category), m.text, m.party, m.ref, name(m.playerId), name(m.paidBy))))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  const { n, more } = useMore(shown.length, [q, year, show, category].join('|'));
  const f = funds(list);
  const sum = (c: number) => money(c, org.currency);
  const save = () => download(`ledger-${year || today()}.csv`, toCsv([
    [t('Date'), t('Kind'), t('Category'), t('Amount'), t('Cash or bank'), t('Member'), t('From whom or to whom'), t('What for'), t('Receipt or transfer number'), t('Paid by'), t('Paid back on'), t('Entered by'), t('Cancelled')],
    ...shown.map(m => [m.date, m.kind === 'in' ? t('Income') : m.kind === 'out' ? t('Expense') : t('Transfer'), say(m.category), ((m.kind === 'out' ? -m.cents : m.cents) / 100).toFixed(2),
      m.kind === 'move' ? (m.purse === 'cash' ? t('Cash to bank') : t('Bank to cash')) : m.purse === 'cash' ? t('Cash') : t('Bank'),
      name(m.playerId), m.party, m.text, m.ref, name(m.paidBy), m.refundedOn, m.byName, m.void ? m.voidReason : '']),
  ]), 'text/csv');
  return (
    <>
      <div className="head">
        <h1>{t('Ledger')}</h1>
        <button type="button" className="btn" disabled={!shown.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <>
          <button type="button" className="btn" onClick={() => setOpen('move')}><ArrowLeftRight size={16} aria-hidden />{t('Move money')}</button>
          <button type="button" className="btn" onClick={() => setOpen('out')}><Plus size={16} aria-hidden />{t('Expense')}</button>
          <button type="button" className="btn primary" onClick={() => setOpen('in')}><Plus size={16} aria-hidden />{t('Income')}</button></>}
      </div>
      <dl className="figures num">
        <div><dt>{t('In cash')}</dt><dd className={f.cash < 0 ? 'bad' : ''}>{sum(f.cash)}</dd></div>
        <div><dt>{t('In the bank')}</dt><dd className={f.bank < 0 ? 'bad' : ''}>{sum(f.bank)}</dd></div>
        <div><dt>{t('Together')}</dt><dd>{sum(f.cash + f.bank)}</dd></div>
        {f.toRefund > 0 && <div><dt>{t('To pay back to members')}</dt><dd>{sum(f.toRefund)}</dd></div>}
      </dl>
      <div className="filters">
        <input type="search" placeholder={t('Member, shop, receipt')} aria-label={t('Search the ledger')} value={typed} onChange={e => setTyped(e.target.value)} />
        <select aria-label={t('Year')} value={year} onChange={e => go({ year: e.target.value })}><option value="">{t('Every year')}</option>{years.map(y => <option key={y}>{y}</option>)}</select>
        <select aria-label={t('Kind')} value={show} onChange={e => go({ show: e.target.value })}>
          <option value="">{t('Everything')}</option><option value="in">{t('Income')}</option><option value="out">{t('Expenses')}</option><option value="move">{t('Transfers')}</option>
          <option value="refund">{t('To pay back to members')}</option><option value="void">{t('Cancelled')}</option></select>
        <select aria-label={t('Category')} value={category} onChange={e => go({ category: e.target.value })}>
          <option value="">{t('Any category')}</option>{[...INCOME, ...EXPENSES].map(c => <option key={c} value={c}>{t(c)}</option>)}</select>
        <span className="muted small">{t('{n} of {all}', { n: shown.length, all: list.length })}</span>
      </div>
      <div className="panel scroll">
        {shown.length ? <EntryTable list={shown.slice(0, n)} onOpen={setEntry} />
          : <p className="empty">{!ready ? t('Loading…') : list.length ? t('Nothing matches. Try fewer filters.') : t('The ledger is empty. Start with what the club has now: Income, category “Opening balance”, once for cash and once for the bank.')}</p>}
        {more}
      </div>
      {open && <EntryDialog kind={open} onClose={() => setOpen(null)} />}
      {entry && <EntryView entry={entry} onClose={() => setEntry(null)} />}
    </>
  );
}
