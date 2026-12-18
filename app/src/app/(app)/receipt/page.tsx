'use client';
import { Printer } from 'lucide-react';
import { useMemo } from 'react';
import { useSession } from '@/components/session';
import { longDate } from '@/lib/dates';
import { receiptNumbers } from '@/lib/finance';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { say, t, useLang } from '@/lib/i18n';

export default function Receipt() {
  useLang();
  const { org } = useSession();
  const id = useQuery().get('id');
  const { list, byId, ready, pending } = useRecords('money');
  const players = useRecords('players').byId;
  const m = byId.get(id);
  const no = useMemo(() => receiptNumbers(list, pending), [list, pending]).get(id ?? '');
  if (!m || m.void || m.kind !== 'in') return <p className="muted">{ready ? t('There is no receipt for this.') : t('Loading…')}</p>;
  return (
    <>
      <div className="head"><h1>{t('Receipt')}</h1><button type="button" className="btn primary" onClick={() => print()}><Printer size={16} aria-hidden />{t('Print')}</button></div>
      <div className="panel receipt stack">
        <h2>{org.name}</h2>
        {org.details && <p className="pre small">{org.details}</p>}
        <dl className="facts">
          <dt>{t('Received from')}</dt><dd>{players.get(m.playerId ?? '')?.name ?? m.party}</dd>
          <dt>{t('Amount')}</dt><dd className="num"><strong>{money(m.cents, org.currency)}</strong></dd>
          <dt>{t('Date')}</dt><dd>{longDate(m.date)}</dd>
          <dt>{t('What for')}</dt><dd>{m.text || say(m.category)}</dd>
          <dt>{t('Cash or bank')}</dt><dd>{m.purse === 'cash' ? t('Cash') : t('Bank')}</dd>
          <dt>{t('Receipt no.')}</dt><dd className="num">{no ?? <span className="muted">{t('Given once it is saved to the server')}</span>}</dd>
        </dl>
        <p style={{ marginTop: '2.5rem' }}>{t('Signature')}: ______________________</p>
        <p className="small muted">{t('Proof of payment to the club. Not a tax document.')}</p>
      </div>
    </>
  );
}
