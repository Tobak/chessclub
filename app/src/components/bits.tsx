'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { longDate } from '@/lib/dates';
import type { Account } from '@/lib/finance';
import { money } from '@/lib/money';
import { useRecords } from '@/lib/store';
import type { Entry } from '@/lib/types';
import { useSession } from './session';
import { say, t } from '@/lib/i18n';

export function PlayerLink({ id }: { id: string | null }) {
  const p = useRecords('players').byId.get(id ?? '');
  return p ? <Link href={`/member?id=${p.id}`} prefetch={false}>{p.name}</Link> : <span className="muted">{id ? t('Deleted member') : ''}</span>;
}

/** Where a member stands with the club, in words. */
export function Standing({ a }: { a?: Account }) {
  const { org } = useSession();
  if (!a || a.owed === 0) return <span className="tag green">{t('Paid up')}</span>;
  if (a.owed < 0) return <span className="tag green">{t('{sum} ahead', { sum: money(-a.owed, org.currency) })}</span>;
  return a.overdue > 0 ? <span className="tag red">{t('{sum} overdue', { sum: money(a.overdue, org.currency) })}</span>
    : <span className="tag gold">{t('Owes {sum}', { sum: money(a.owed, org.currency) })}</span>;
}

/** The club's ledger, or part of it. */
export function EntryTable({ list, onOpen }: { list: Entry[]; onOpen: (m: Entry) => void }) {
  const { org } = useSession();
  const players = useRecords('players').byId;
  return (
    <table>
      <thead><tr><th>{t('Date')}</th><th>{t('Category')}</th><th>{t('Details')}</th><th>{t('Cash or bank')}</th><th className="right">{t('Amount')}</th></tr></thead>
      <tbody>{list.map(m => (
        <tr key={m.id} className={m.void ? 'gone' : ''}>
          <td className="num">{longDate(m.date)}</td>
          <td><button type="button" className="link" onClick={() => onOpen(m)}>{say(m.category)}</button></td>
          <td>{[players.get(m.playerId ?? '')?.name, m.party, m.text].filter(Boolean).join(', ')}
            {m.void && <span className="tag grey" style={{ marginLeft: '.4rem' }}>{t('Cancelled')}</span>}
            {!m.void && m.paidBy && !m.refundedOn && <span className="tag gold" style={{ marginLeft: '.4rem' }}>{t('To pay back: {name}', { name: players.get(m.paidBy)?.name ?? t('Deleted member') })}</span>}</td>
          <td>{m.kind === 'move' ? (m.purse === 'cash' ? t('Cash to bank') : t('Bank to cash')) : m.paidBy && !m.refundedOn ? '' : m.purse === 'cash' ? t('Cash') : t('Bank')}</td>
          <td className={`right num ${m.kind === 'in' && !m.void ? 'good' : ''}`}>{m.kind === 'in' ? '+' : m.kind === 'out' ? '−' : ''}{money(m.cents, org.currency)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export interface Bar { key: string; label: string; value: number; text: string }
/** One measure, one colour, its figure written at the end of every bar. */
export function Bars({ data, empty }: { data: Bar[]; empty: string }) {
  const max = Math.max(...data.map(d => d.value), 0);
  if (max === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="bars">
      {data.map(d => (
        <li className="bar" key={d.key} title={`${d.label}: ${d.text}`}>
          <span>{d.label}</span>
          <span className="track"><i aria-hidden style={{ '--v': Math.max(0, d.value) / max } as CSSProperties} /><span className="num small">{d.text}</span></span>
        </li>
      ))}
    </ul>
  );
}
