'use client';
import { Download, Printer } from 'lucide-react';
import { Bars } from '@/components/bits';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { monthName, today } from '@/lib/dates';
import { funds, summary } from '@/lib/finance';
import { useAccounts } from '@/lib/hooks';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { say, t, useLang } from '@/lib/i18n';

export default function Reports() {
  useLang();
  const { org } = useSession();
  const { list, ready } = useRecords('money');
  const owed = [...useAccounts().values()].reduce((n, a) => n + Math.max(0, a.owed), 0);
  const { get, go } = useQuery();
  const thisYear = today().slice(0, 4);
  const year = /^\d{4}$/.test(get('year')) ? get('year') : thisYear;
  const years = [...new Set([thisYear, year, ...list.map(m => m.date.slice(0, 4))])].sort().reverse();
  const y = summary(list, year);
  const f = funds(list);
  const sum = (c: number) => money(c, org.currency);
  const plain = (c: number) => (c / 100).toFixed(2);
  const months = Array.from({ length: 12 }, (_, i) => ({ i, ...summary(list, `${year}-${String(i + 1).padStart(2, '0')}`) }));
  const bars = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, label: say(k), value: v, text: sum(v) }));
  const save = () => download(`report-${year}.csv`, toCsv([
    [t('Income'), year], ...bars(y.into).map(b => [b.label, plain(b.value)]), [t('Together'), plain(y.income)], [''],
    [t('Expenses'), year], ...bars(y.out).map(b => [b.label, plain(b.value)]), [t('Together'), plain(y.expenses)], [''],
    [t('Left over'), plain(y.income - y.expenses)],
  ]), 'text/csv');
  if (!ready) return <p className="muted">{t('Loading…')}</p>;
  return (
    <>
      <div className="head">
        <h1>{t('Year {year}', { year })}</h1>
        <select aria-label={t('Year')} value={year} onChange={e => go({ year: e.target.value })}>{years.map(x => <option key={x}>{x}</option>)}</select>
        <button type="button" className="btn" onClick={() => print()}><Printer size={16} aria-hidden />{t('Print')}</button>
        <button type="button" className="btn" onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
      </div>
      <dl className="figures num">
        <div><dt>{t('Income')}</dt><dd>{sum(y.income)}</dd></div>
        <div><dt>{t('Expenses')}</dt><dd>{sum(y.expenses)}</dd></div>
        <div><dt>{t('Left over')}</dt><dd className={y.income < y.expenses ? 'bad' : ''}>{sum(y.income - y.expenses)}</dd></div>
      </dl>
      <div className="stack">
        <div className="halves">
          <Panel title={t('Income')}><div className="body"><Bars data={bars(y.into)} empty={t('No income this year.')} /></div></Panel>
          <Panel title={t('Expenses')}><div className="body"><Bars data={bars(y.out)} empty={t('No expenses this year.')} /></div></Panel>
        </div>
        <Panel title={t('By month')}><div className="scroll"><table>
          <thead><tr><th>{t('Month')}</th><th className="right">{t('Income')}</th><th className="right">{t('Expenses')}</th><th className="right">{t('Left over')}</th></tr></thead>
          <tbody>{months.map(m => (
            <tr key={m.i}><td>{monthName(m.i)}</td><td className="right num">{sum(m.income)}</td><td className="right num">{sum(m.expenses)}</td>
              <td className={`right num ${m.income < m.expenses ? 'bad' : ''}`}>{sum(m.income - m.expenses)}</td></tr>
          ))}</tbody>
        </table></div></Panel>
        <Panel title={t('Where the club stands now')}><div className="body stack">
          <dl className="facts num">
            <dt>{t('In cash')}</dt><dd>{sum(f.cash)}</dd><dt>{t('In the bank')}</dt><dd>{sum(f.bank)}</dd>
            <dt>{t('Members owe')}</dt><dd>{sum(owed)}</dd><dt>{t('To pay back to members')}</dt><dd>{sum(f.toRefund)}</dd>
          </dl>
          <p className="small muted">{t('An expense counts on its date, also when a member paid it and is still to be paid back. Opening balances and transfers are neither income nor expenses.')}</p>
        </div></Panel>
      </div>
    </>
  );
}
