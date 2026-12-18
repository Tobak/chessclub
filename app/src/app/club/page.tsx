'use client';
import { doc, getDoc } from 'firebase/firestore';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { LangSwitch } from '@/components/lang';
import { Panel } from '@/components/ui';
import { dayName, longDate, today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { money } from '@/lib/money';
import type { PublicClub } from '@/lib/types';
import { say, t, useLang } from '@/lib/i18n';

/** What members and visitors see, without signing in. It reads one document and nothing else. */
export default function ClubPage() {
  useLang();
  return <Suspense><Club /></Suspense>;
}
function Club() {
  const id = useSearchParams().get('id') ?? '';
  const [club, setClub] = useState<PublicClub | null | undefined>();
  useEffect(() => {
    if (!/^\w{10,40}$/.test(id)) { setClub(null); return; }
    getDoc(doc(db, 'publicClubs', id)).then(s => setClub((s.data() as PublicClub) ?? null), () => setClub(null));
  }, [id]);
  if (club === undefined) return <p className="public muted">{t('Loading…')}</p>;
  if (!club?.enabled) return <p className="public">{t('This page is not available.')}</p>;
  const events = club.events.filter(e => e.date >= today());
  return (
    <div className="public">
      <div className="head"><h1>{club.name}</h1><LangSwitch /></div>
      {club.intro && <p className="pre" style={{ marginBottom: '1.25rem' }}>{club.intro}</p>}
      <div className={club.ranked === false ? '' : 'halves'}>
        <Panel title={t('Coming up')}>{events.length ? <ul className="list">{events.map((e, i) => (
          <li key={i}><div className="grow"><strong>{e.title}</strong>
            <div className="small muted">{[`${dayName(e.date)} ${longDate(e.date)}`, e.time, e.place, e.fee > 0 && t('entry {sum}', { sum: money(e.fee, club.currency) })].filter(Boolean).join(', ')}</div></div>
            <span className="tag">{say(e.kind)}</span></li>
        ))}</ul> : <p className="empty">{t('No events planned.')}</p>}</Panel>
        {club.ranked !== false && <Panel title={t('Ranking')}>{club.ranking.length ? <table>
          <thead><tr><th>#</th><th>{t('Member')}</th><th className="right">{t('Rating')}</th><th className="right">{t('Games')}</th></tr></thead>
          <tbody>{club.ranking.map((r, i) => <tr key={i}><td className="num muted">{i + 1}</td><td>{r.name}</td><td className="right num"><strong>{r.rating}</strong></td><td className="right num">{r.games}</td></tr>)}</tbody>
        </table> : <p className="empty">{t('Nobody is listed yet.')}</p>}</Panel>}
      </div>
      {(club.tournaments ?? []).map((x, i) => {
        const who = (n: string | null) => n ?? <span className="muted">{t('Name not shown')}</span>;
        const half = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`);
        return <section key={i} className="halves" style={{ marginTop: '1rem' }}>
          <Panel title={`${x.title}: ${t('Round {n} of {all}', { n: x.round, all: x.rounds })}`}><table>
            <thead><tr><th className="right" title={t('Board')}>#</th><th>{t('White')}</th><th className="center">{t('Result')}</th><th>{t('Black')}</th></tr></thead>
            <tbody>{x.pairs.map((p, j) => <tr key={j}>{p.bye ? <><td /><td>{who(p.white)}</td><td colSpan={2} className="muted">{t('Bye')}</td></>
              : <><td className="right num muted">{j + 1}</td><td>{who(p.white)}</td><td className="center num">{p.result || '…'}</td><td>{who(p.black)}</td></>}</tr>)}</tbody>
          </table></Panel>
          <Panel title={`${x.title}: ${t('Standings')}`}><table>
            <thead><tr><th className="right">#</th><th>{t('Player')}</th><th className="right">{t('Points')}</th></tr></thead>
            <tbody>{x.table.map((r, j) => <tr key={j}><td className="right num muted">{r.place}</td><td>{who(r.name)}</td><td className="right num"><strong>{half(r.points)}</strong></td></tr>)}</tbody>
          </table></Panel>
        </section>;
      })}
    </div>
  );
}
