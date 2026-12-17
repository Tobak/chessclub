'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EventDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { LongList, Panel } from '@/components/ui';
import { dayName, longDate, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { useRecords } from '@/lib/store';
import type { ClubEvent } from '@/lib/types';
import { say, t, tn, useLang } from '@/lib/i18n';

const order = (a: ClubEvent, b: ClubEvent) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);

export default function Events() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('events');
  const games = useRecords('games').list;
  const [adding, setAdding] = useState(false);
  const day = today();
  const row = (e: ClubEvent) => {
    const n = games.filter(g => g.eventId === e.id).length;
    return (
      <li key={e.id}>
        <div className="grow"><Link href={`/event?id=${e.id}`} prefetch={false}>{e.title}</Link>
          <div className="small muted">{[`${dayName(e.date)} ${longDate(e.date)}`, e.time, e.place, e.fee > 0 && money(e.fee, org.currency), n > 0 && tn(n, 'one game', '{n} games')].filter(Boolean).join(', ')}</div></div>
        <span className="tag">{say(e.kind)}</span>
      </li>
    );
  };
  const coming = list.filter(e => e.date >= day).sort(order);
  const past = list.filter(e => e.date < day).sort((a, b) => order(b, a));
  return (
    <>
      <div className="head"><h1>{t('Events')}</h1>{canEdit && <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t('New event')}</button>}</div>
      {!ready ? <p className="muted">{t('Loading…')}</p> : <div className="halves">
        <Panel title={t('Coming up')}>{coming.length ? <LongList items={coming}>{row}</LongList> : <p className="empty">{t('No events planned.')}</p>}</Panel>
        <Panel title={t('Past events')}>{past.length ? <LongList items={past}>{row}</LongList> : <p className="empty">{t('None yet.')}</p>}</Panel>
      </div>}
      {adding && <EventDialog onClose={() => setAdding(false)} />}
    </>
  );
}
