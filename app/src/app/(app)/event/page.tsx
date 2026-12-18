'use client';
import { HandCoins, Pencil, Plus, QrCode, Swords, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PlayerLink } from '@/components/bits';
import { ChargeDialog, EventDialog, GameDialog } from '@/components/forms';
import { GameTable } from '@/components/games';
import { TournamentDialog, TournamentView } from '@/components/tournament';
import { PeopleDialog } from '@/components/modules';
import { dropLinkOf, LinkDialog, Requests } from '@/components/signup';
import { uses } from '@/lib/kinds';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { fullDate } from '@/lib/dates';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { eventTable, inOrder } from '@/lib/rating';
import { useRecords } from '@/lib/store';
import type { Game } from '@/lib/types';
import { say, t, tn, useLang } from '@/lib/i18n';

export default function EventPage() {
  useLang();
  const { org, canEdit } = useSession();
  const id = useQuery().get('id');
  const router = useRouter();
  const { byId, ready } = useRecords('events');
  const games = useRecords('games').list.filter(g => g.eventId === id).sort((a, b) => inOrder(b, a));
  const [open, setOpen] = useState<'edit' | 'charge' | 'game' | 'tour' | 'people' | 'link' | Game | null>(null);
  const e = byId.get(id);
  const tour = useRecords('tournaments').byId.get(id ?? '');
  if (!e) return <p className="muted">{ready ? t('This event is not here any more.') : t('Loading…')}</p>;
  const table = eventTable(games);
  const close = () => setOpen(null);
  const [plays, signups] = [uses(org, 'games'), uses(org, 'signups')];
  const people = (e.people ?? []).filter(id => id);
  const places = e.places ?? 0;
  const payers = signups && people.length ? people : tour ? tour.players.map(p => p.id) : table.map(r => r.id);
  return (
    <>
      <div className="head">
        <h1>{e.title}</h1>
        {canEdit && <>
          <button type="button" className="btn" onClick={() => setOpen('edit')}><Pencil size={16} aria-hidden />{t('Edit')}</button>
          <button type="button" className="btn" onClick={() => setOpen('charge')}><HandCoins size={16} aria-hidden />{t('Charge entry fee')}</button>
          {signups && <button type="button" className="btn" onClick={() => setOpen('link')}><QrCode size={16} aria-hidden />{t('Sign-up link')}</button>}
          {signups && <button type="button" className={`btn ${plays ? '' : 'primary'}`} onClick={() => setOpen('people')}><UserPlus size={16} aria-hidden />{t('Sign-ups')}</button>}
          {plays && !tour && <button type="button" className={`btn ${e.kind === 'Tournament' ? 'primary' : ''}`} onClick={() => setOpen('tour')}><Swords size={16} aria-hidden />{t('Pairings')}</button>}
          {plays && !tour && <button type="button" className={`btn ${e.kind === 'Tournament' ? '' : 'primary'}`} onClick={() => setOpen('game')}><Plus size={16} aria-hidden />{t('Result')}</button>}</>}
      </div>
      <p className="muted meta" style={{ marginBottom: '1rem' }}>{[say(e.kind), fullDate(e.date), e.time, e.place, e.fee > 0 && money(e.fee, org.currency), e.open ? t('on the public page') : t('not on the public page')].filter(Boolean).join(', ')}</p>
      {e.notes && <p className="pre" style={{ marginBottom: '1rem' }}>{e.notes}</p>}
      {signups && canEdit && <Requests event={e} />}
      {signups && <div style={{ marginBottom: '1rem' }}><Panel title={t('Who is coming')} action={<span className={`small ${places && people.length > places ? 'bad' : 'muted'}`}>{places ? t('{n} of {all} places taken', { n: people.length, all: places }) : tn(people.length, 'One person', '{n} people')}</span>}>
        {people.length ? <ul className="list">{people.map(id => <li key={id}><div className="grow"><PlayerLink id={id} /></div></li>)}</ul>
          : <p className="empty">{t('Nobody has signed up yet.')}</p>}
      </Panel></div>}
      {!plays ? null : tour ? <TournamentView event={e} tour={tour} /> : <div className="cols">
        <Panel title={t('Games')}><GameTable list={games} onOpen={setOpen} /></Panel>
        <Panel title={t('Table')}>{table.length ? <table>
          <thead><tr><th>{t('Member')}</th><th className="right">{t('Points')}</th><th className="right">{t('Games')}</th><th className="right" title={t('Sonneborn-Berger: decides between equal points')}>SB</th></tr></thead>
          <tbody>{table.map(r => <tr key={r.id}><td><PlayerLink id={r.id} /></td><td className="right num"><strong>{r.points}</strong></td><td className="right num">{r.games}</td><td className="right num">{r.sb}</td></tr>)}</tbody>
        </table> : <p className="empty">{t('It fills in as results are entered.')}</p>}</Panel>
      </div>}
      {plays && tour && tour.players.length > 0 && games.some(g => !g.round) && <Panel title={t('Other games at this event')}><GameTable list={games.filter(g => !g.round)} onOpen={setOpen} /></Panel>}
      {open === 'edit' && <EventDialog event={e} onClose={close} onDeleted={() => { dropLinkOf(e); router.push('/events'); }} />}
      {open === 'charge' && <ChargeDialog start={{ text: e.title, cents: e.fee, who: payers }} onClose={close} />}
      {open === 'people' && <PeopleDialog event={e} onClose={close} />}
      {open === 'link' && <LinkDialog event={e} onClose={close} />}
      {open === 'tour' && <TournamentDialog event={e} onClose={close} />}
      {open === 'game' && <GameDialog eventId={e.id} onClose={close} />}
      {open !== null && typeof open === 'object' && <GameDialog game={open} onClose={close} />}
    </>
  );
}
