'use client';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { addDays, today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { useRatings } from '@/lib/hooks';
import { useRecords } from '@/lib/store';
import { currentRound, gameId, standings } from '@/lib/tournament';
import type { PublicClub } from '@/lib/types';
import { useSession } from './session';
import { uses } from '@/lib/kinds';
import { isLink, publicEventOf } from '@/lib/signup';

type Shown = Pick<PublicClub, 'name' | 'currency' | 'events' | 'ranking' | 'tournaments' | 'ranked'>;
/** Field by field, so that the order the server keeps them in makes no difference. */
const same = (p: Shown) => JSON.stringify([p.name, p.currency, p.ranked ?? true,
  p.events.map(e => [e.title, e.kind, e.date, e.time, e.place, e.fee]), p.ranking.map(r => [r.name, r.rating, r.games]), JSON.stringify(p.tournaments ?? [])]);

/**
 * Strangers may not read the club's records, so what the public page shows is a copy: coming events
 * marked as public, and the ranking of members who agreed to be named. Nothing else ever goes in it.
 * While somebody who can edit has the app open, it follows every change.
 */
export function Publisher() {
  const { org, canEdit } = useSession();
  const [players, events, games, tours] = [useRecords('players'), useRecords('events'), useRecords('games'), useRecords('tournaments')];
  const { table } = useRatings();
  const [page, setPage] = useState<PublicClub | null>(null);
  const refused = useRef('');
  useEffect(() => {
    if (!canEdit) return;
    return onSnapshot(doc(db, 'publicClubs', org.id), s => setPage((s.data() as PublicClub) ?? null), () => undefined);
  }, [org.id, canEdit]);
  const ready = players.ready && events.ready && games.ready && tours.ready;
  const day = today();
  /** Public events of the last four weeks with pairings: the round being played, and the standings. Only names of those who agreed. */
  const shownTournaments = () => {
    const find = (id: string) => games.byId.get(id);
    const name = (id: string | null) => { const p = players.byId.get(id ?? ''); return p?.listed && !p.guest ? p.name : null; };
    return tours.list.map(x => ({ x, e: events.byId.get(x.id) })).filter(({ x, e }) => e?.open && e.date >= addDays(day, -28) && x.pairings.length)
      .sort((a, b) => b.e!.date.localeCompare(a.e!.date)).slice(0, 5).map(({ x, e }) => {
        const round = currentRound(x, find);
        const r = x.pairings[round - 1];
        const mark = (w: string, b: string) => { const g = find(gameId(x.id, round, { w, b })); return !g ? '' : g.forfeit ? (g.result === '1-0' ? '+ – −' : g.result === '0-1' ? '− – +' : '− – −') : g.result === '1/2' ? '½ – ½' : g.result.replace('-', ' – '); };
        return {
          title: e!.title, date: e!.date, round, rounds: x.rounds,
          pairs: [...r.pairs.map(p => ({ white: name(p.w), black: name(p.b), bye: false, result: mark(p.w, p.b) })),
            ...(r.bye && x.system === 'swiss' ? [{ white: name(r.bye), black: null, bye: true, result: '' }] : [])],
          table: standings(x, find).slice(0, 100).map(s => ({ place: s.place, name: name(s.id), points: s.points })),
        };
      });
  };

  useEffect(() => {
    if (!page?.enabled || !ready || !canEdit) return;
    const ranked = uses(org, 'games');
    const next: Shown = {
      name: org.name, currency: org.currency, ranked,
      events: events.list.filter(e => e.open && e.date >= day).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)).slice(0, 50)
        .map(({ title, kind, date, time, place, fee }) => ({ title, kind, date, time, place, fee })),
      ranking: !ranked ? [] : players.list.filter(p => p.listed && p.active).map(p => ({ name: p.name, rating: table.get(p.id)!.rating, games: table.get(p.id)!.games }))
        .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)).slice(0, 300),
      tournaments: ranked ? shownTournaments() : [],
    };
    const text = same(next);
    if (text === same(page) || text === refused.current) return;
    // A moment's wait: for the rest of what is being typed in, and for news from other devices.
    const timer = setTimeout(() => {
      if (navigator.onLine) updateDoc(doc(db, 'publicClubs', org.id), { ...next }).catch(() => { refused.current = text; });
    }, 3000);
    return () => clearTimeout(timer);
  }, [page, ready, canEdit, org, org.id, org.name, org.currency, events.list, players.list, table, day, games.byId, tours.list, events.byId, players.byId]);

  // The sign-up pages of events (lib/signup.ts): how many places are left, and closed once the day is past.
  const sent = useRef(new Map<string, string>()); // link → what its page holds, as far as this device knows
  useEffect(() => {
    if (!canEdit || !events.ready) return;
    const linked = events.list.filter(e => isLink(e.link) && e.date >= addDays(day, -7));
    const timer = setTimeout(() => {
      for (const e of linked) {
        const link = e.link!;
        const want = publicEventOf(org, e, day);
        const text = flat(want);
        if (sent.current.get(link) === text || !navigator.onLine) continue;
        const ref = doc(db, 'publicEvents', link);
        void (async () => {
          if (!sent.current.has(link)) {
            const s = await getDoc(ref).catch(() => null);
            sent.current.set(link, s?.exists() ? flat(s.data()) : '');
            if (sent.current.get(link) === text) return;
          }
          sent.current.set(link, text); // also when refused: it would only be refused again
          await setDoc(ref, want).catch(() => undefined);
        })();
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [canEdit, events.ready, events.list, org, day]);
  return null;
}
/** Key by key in order, so that the order the server keeps them in makes no difference. */
const flat = (o: object) => JSON.stringify(o, Object.keys(o).sort());
