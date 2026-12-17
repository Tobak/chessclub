'use client';
import { Printer } from 'lucide-react';
import { useSession } from '@/components/session';
import { longDate } from '@/lib/dates';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { say, t, useLang } from '@/lib/i18n';

export default function Receipt() {
  useLang();
  const { org } = useSession();
  const id = useQuery().get('id');
  const { byId, ready } = useRecords('money');
  const players = useRecords('players').byId;
  const m = byId.get(id);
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
          <dt>{t('Reference')}</dt><dd className="num">{m.id}</dd>
        </dl>
        <p style={{ marginTop: '2.5rem' }}>{t('Signature')}: ______________________</p>
      </div>
    </>
  );
}
