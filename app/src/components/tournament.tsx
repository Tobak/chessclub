'use client';
import { Pencil, Plus, Printer, Shuffle, Trash2, Undo2, UserMinus, UserPlus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { today } from '@/lib/dates';
import { NoPairing } from '@/lib/engine';
import { useRatings } from '@/lib/hooks';
import { START } from '@/lib/rating';
import { Changes, remove, update, useRecords } from '@/lib/store';
import { matches } from '@/lib/text';
import { berger, checkRound, currentRound, finished, gameId, nextRound, roundDone, roundsFor, seeded, shuffled, standings, turns, type Find } from '@/lib/tournament';
import type { ClubEvent, Entrant, Game, Pair, Result, Round, System, Tournament } from '@/lib/types';
import { PlayerLink } from './bits';
import { MARKS, type Mark, markOf } from './forms';
import { useSession } from './session';
import { confirm, Field, Modal, Panel, toast } from './ui';
import { t, tn } from '@/lib/i18n';

function useFind(): Find {
  const games = useRecords('games').byId;
  return useCallback((id: string) => games.get(id), [games]);
}
const SYSTEMS: [System, Parameters<typeof t>[0]][] = [['swiss', 'Swiss'], ['robin', 'Round robin'], ['double', 'Double round robin']];
const half = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`);

// ── Running it ───────────────────────────────────────────────────────────
export function TournamentView({ event, tour }: { event: ClubEvent; tour: Tournament }) {
  const { canEdit } = useSession();
  const find = useFind();
  const players = useRecords('players').byId;
  const [shown, setShown] = useState<number | null>(null);
  const [open, setOpen] = useState<'pair' | 'change' | 'add' | null>(null);
  const table = useMemo(() => standings(tour, find), [tour, find]);
  const current = currentRound(tour, find);
  const last = tour.pairings.length;
  const round = Math.min(shown ?? current, last);
  const r = tour.pairings[round - 1] as Round | undefined;
  const swiss = tour.system === 'swiss';
  const done = finished(tour, find);
  const canPair = canEdit && swiss && last < tour.rounds && (last === 0 || roundDone(tour, last, find));
  const started = (n: number) => tour.pairings[n - 1]?.pairs.some(p => find(gameId(tour.id, n, p)));
  const before = (id: string) => turns(tour, id, find).slice(0, round - 1).reduce((n, x) => n + x.score, 0);
  const name = (id: string) => players.get(id)?.name ?? t('Deleted member');

  const setResult = (p: Pair, mark: Mark) => {
    const id = gameId(tour.id, round, p);
    const old = find(id);
    if (!mark) { if (old) remove('games', id); return; }
    const forfeit = mark.startsWith('f');
    const result: Result = mark === 'f1' ? '1-0' : mark === 'f2' ? '0-1' : mark === 'f0' ? '0-0' : (mark as Result);
    // Entered on the night as a rule; a tournament set up ahead of time still gets its own date.
    const date = old?.date ?? (today() > event.date ? today() : event.date);
    const c = new Changes();
    c.create('games', { whiteId: p.w, blackId: p.b, result, date, eventId: event.id, rated: tour.rated && !forfeit, forfeit, round }, id);
    c.save();
  };
  const undo = async () => {
    if (!await confirm({ title: t('Take back round {n}?', { n: last }), text: t('Its pairings are forgotten. You can pair it again.'), yes: t('Take back') })) return;
    update('tournaments', tour.id, { pairings: tour.pairings.slice(0, -1) });
    setShown(null);
  };
  const end = async () => {
    if (tour.pairings.some((_, i) => started(i + 1))) return toast(t('There are results in it. Delete them first.'), 'bad');
    if (!await confirm({ title: t('Remove the pairings of {name}?', { name: event.title }), text: t('The event stays.'), yes: t('Remove'), danger: true })) return;
    remove('tournaments', tour.id);
  };
  const withdraw = async (e: Entrant) => {
    if (!e.out && !await confirm({ title: t('Withdraw {name}?', { name: name(e.id) }), text: t('They are not paired in the rounds still to come. What they played stays.'), yes: t('Withdraw') })) return;
    update('tournaments', tour.id, { players: tour.players.map(p => (p.id === e.id ? { ...p, out: !p.out } : p)) });
  };
  /** Prints one of the two: the pairings of the round shown, for the boards, or the standings. */
  const printOut = (what: 'pairs' | 'table') => {
    const root = document.documentElement;
    root.dataset.print = what;
    addEventListener('afterprint', () => delete root.dataset.print, { once: true });
    window.print();
  };
  const missing = r ? r.pairs.length - r.pairs.filter(p => find(gameId(tour.id, round, p))).length : 0;

  return (
    <div className="tour">
      <div className="head">
        <h2>{t(swiss ? 'Swiss, {n} rounds' : tour.system === 'robin' ? 'Round robin, {n} rounds' : 'Double round robin, {n} rounds', { n: tour.rounds })}</h2>
        {last > 0 && <button type="button" className="btn" onClick={() => printOut('pairs')}><Printer size={16} aria-hidden />{t('Print pairings')}</button>}
        {last > 0 && <button type="button" className="btn" onClick={() => printOut('table')}><Printer size={16} aria-hidden />{t('Print standings')}</button>}
        {canEdit && swiss && !done && <button type="button" className="btn" onClick={() => setOpen('add')}><UserPlus size={16} aria-hidden />{t('Add a player')}</button>}
        {canPair && <button type="button" className="btn primary" onClick={() => setOpen('pair')}><Shuffle size={16} aria-hidden />{t('Pair round {n}', { n: last + 1 })}</button>}
      </div>
      {last > 0 && <div className="btns rounds" role="group" aria-label={t('Round')}>{tour.pairings.map((_, i) =>
        <button type="button" key={i} className={`btn ${round === i + 1 ? 'on' : ''}`} aria-pressed={round === i + 1} onClick={() => setShown(i + 1)}>{t('Round {n}', { n: i + 1 })}</button>)}</div>}
      <div className="halves">
        <Panel className="pairs" title={r ? t('Round {n} of {all}', { n: round, all: tour.rounds }) : t('Pairings')} action={canEdit && r && !started(round) && <span className="tools">
          <button type="button" className="link small" onClick={() => setOpen('change')}><Pencil size={14} aria-hidden /> {t('Change')}</button>
          {swiss && round === last && <button type="button" className="link small" onClick={() => void undo()}><Undo2 size={14} aria-hidden /> {t('Take back')}</button>}</span>}>
          {!r ? <p className="empty">{swiss ? tn(tour.players.length, 'One player so far.', '{n} players. Pair the first round when everybody is here.') : t('No rounds.')}</p> : <>
            <div className="scroll"><table className="boards">
              <thead><tr><th className="right" title={t('Board')}>#</th><th>{t('White')}</th><th className="center">{t('Result')}</th><th>{t('Black')}</th></tr></thead>
              <tbody>{r.pairs.map((p, i) => {
                const g = find(gameId(tour.id, round, p));
                return <tr key={`${p.w}${p.b}`}>
                  <td className="right num muted">{i + 1}</td>
                  <td><PlayerLink id={p.w} /> <span className="small muted num">({half(before(p.w))})</span></td>
                  <td className="center">{canEdit
                    ? <select className={`mark ${g ? 'set' : ''}`} aria-label={t('Result on board {n}', { n: i + 1 })} value={markOf(g)} onChange={e => setResult(p, e.target.value as Mark)}>
                      {MARKS.map(([m, text]) => <option key={m} value={m}>{m ? text : '…'}</option>)}</select>
                    : <span className="num">{g ? MARKS.find(m => m[0] === markOf(g))![1] : '…'}</span>}</td>
                  <td><PlayerLink id={p.b} /> <span className="small muted num">({half(before(p.b))})</span></td>
                </tr>;
              })}</tbody>
            </table></div>
            <div className="small muted aside">
              {r.bye && <p>{swiss ? t('Bye, a point without playing: {name}', { name: name(r.bye) }) : t('Not playing this round: {name}', { name: name(r.bye) })}</p>}
              {r.sit.filter(s => !tour.players.find(p => p.id === s.id)?.out).map(s => <p key={s.id}>{t(s.half ? 'Away, half a point: {name}' : 'Away: {name}', { name: name(s.id) })}</p>)}
              {canEdit && <p className="noprint">{missing ? tn(missing, 'One result to enter.', '{n} results to enter.') : done ? t('Every result is in. The tournament is over.') : round === last && swiss ? t('Every result is in. You can pair the next round.') : ''}
                {' '}{t('+ – − is a win by forfeit: it does not count for the rating, and the two may be paired again.')}</p>}
            </div></>}
        </Panel>
        <Panel className="table" title={done ? t('Final standings') : t('Standings')}>
          <div className="scroll"><table>
            <thead><tr><th className="right">#</th><th>{t('Member')}</th><th className="right">{t('Points')}</th>
              {(swiss ? [['Bh-1', 'Buchholz without the lowest: the points of the opponents, leaving out the weakest'], ['Bh', 'Buchholz: the points of all the opponents'], ['SB', 'Sonneborn-Berger: the points of the opponents beaten, and half of those drawn']] as const
                : [['SB', 'Sonneborn-Berger: the points of the opponents beaten, and half of those drawn'], ['W', 'Games won']] as const)
                .map(([h, title]) => <th key={h} className="right" title={t(title)}><abbr>{h}</abbr></th>)}
              {canEdit && swiss && !done && <th className="noprint" />}</tr></thead>
            <tbody>{table.map(row => {
              const e = tour.players.find(p => p.id === row.id)!;
              return <tr key={row.id} className={e.out ? 'gone' : ''}>
                <td className="right num muted">{row.place}</td>
                <td><PlayerLink id={row.id} />{e.out && <span className="tag grey" style={{ marginLeft: '.4rem' }}>{t('Withdrew')}</span>}</td>
                <td className="right num"><strong>{half(row.points)}</strong></td>
                {row.breaks.map((b, i) => <td key={i} className="right num">{half(b)}</td>)}
                {canEdit && swiss && !done && <td className="right noprint"><button type="button" className="icon" aria-label={e.out ? t('Bring back') : t('Withdraw')} title={e.out ? t('Bring back') : t('Withdraw')} onClick={() => void withdraw(e)}>{e.out ? <UserPlus size={16} /> : <UserMinus size={16} />}</button></td>}
              </tr>;
            })}</tbody>
          </table></div>
          <p className="small muted aside">{t('Equal on everything, equal place.')} {tour.rated ? t('The games count for the club rating.') : t('The games do not count for the club rating.')}</p>
        </Panel>
      </div>
      {canEdit && <p className="noprint"><button type="button" className="link small bad" onClick={() => void end()}><Trash2 size={14} aria-hidden /> {t('Remove the pairings')}</button></p>}
      {open === 'pair' && <PairDialog tour={tour} find={find} onClose={() => { setOpen(null); setShown(null); }} />}
      {open === 'change' && r && <ChangeDialog tour={tour} round={round} find={find} onClose={() => setOpen(null)} />}
      {open === 'add' && <AddDialog tour={tour} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** The next Swiss round: who is away, then the engine. */
function PairDialog({ tour, find, onClose }: { tour: Tournament; find: Find; onClose: () => void }) {
  const n = tour.pairings.length + 1;
  const here = seeded(tour.players).filter(p => !p.out);
  const [away, setAway] = useState<Record<string, '' | 'zero' | 'half'>>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const sit = Object.entries(away).filter(([, v]) => v).map(([id, v]) => ({ id, half: v === 'half' }));
    if (here.length - sit.length < 2) return toast(t('At least two have to play.'), 'bad');
    setBusy(true);
    try {
      const r = await nextRound(tour, sit, find);
      update('tournaments', tour.id, { pairings: [...tour.pairings, r] });
      toast(t('Round {n} is paired', { n }));
      onClose();
    } catch (e) {
      console.error(e);
      toast(e instanceof NoPairing ? t('No pairing keeps to the rules: too many of them have met already.') : t('The pairing did not work. Check the connection and try again.'), 'bad');
      setBusy(false);
    }
  };
  return (
    <Modal title={t('Pair round {n}', { n })} onClose={onClose} onSubmit={() => void save()} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={busy}>{busy ? t('Pairing…') : t('Pair')}</button></>}>
      <p className="small muted">{t('By the FIDE Dutch system: nobody meets the same opponent twice, colours take turns, and players meet others on their points.')}</p>
      <p className="small muted">{t('Mark who is not here for this round. Half a point is for a bye they asked for in advance, if the rules of your tournament allow it.')}</p>
      <ul className="list compact">{here.map(p => <li key={p.id}>
        <div className="grow"><PlayerLink id={p.id} /></div>
        <select aria-label={t('Plays in round {n}', { n })} value={away[p.id] ?? ''} onChange={e => setAway({ ...away, [p.id]: e.target.value as '' })} style={{ width: 'auto' }}>
          <option value="">{t('Plays')}</option><option value="zero">{t('Away')}</option><option value="half">{t('Away, half a point')}</option></select>
      </li>)}</ul>
    </Modal>
  );
}

/** A round put together by hand, for when the arbiter decides otherwise. Only before its first result. */
function ChangeDialog({ tour, round, find, onClose }: { tour: Tournament; round: number; find: Find; onClose: () => void }) {
  const players = useRecords('players').byId;
  const start = tour.pairings[round - 1];
  const [pairs, setPairs] = useState<Pair[]>(start.pairs);
  const [bye, setBye] = useState(start.bye ?? '');
  const ids = [...start.pairs.flatMap(p => [p.w, p.b]), ...(start.bye ? [start.bye] : [])];
  const list = (value: string, label: string, onChange: (id: string) => void, none = false) =>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{none && <option value="">{t('Nobody')}</option>}
      {ids.map(id => <option key={id} value={id}>{players.get(id)?.name ?? id}</option>)}</select>;
  const save = async () => {
    const next: Round = { ...start, pairs: pairs.filter(p => p.w !== p.b), bye: bye || null };
    const { wrong, again } = checkRound(tour, round, next, find);
    if (wrong || next.pairs.length !== pairs.length) return toast(t('Everybody has to be in it once: at a board, or with the bye.'), 'bad');
    if (again.length && !await confirm({ title: t('They have met before'), text: again.map(p => `${players.get(p.w)?.name} – ${players.get(p.b)?.name}`).join(', '), yes: t('Keep it') })) return;
    update('tournaments', tour.id, { pairings: tour.pairings.map((x, i) => (i === round - 1 ? next : x)) });
    onClose();
  };
  return (
    <Modal title={t('Change round {n}', { n: round })} onClose={onClose} onSubmit={() => void save()} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn primary">{t('Save the round')}</button></>}>
      <p className="small muted">{t('Swap players between boards, or White and Black.')}</p>
      {pairs.map((p, i) => <div key={i} className="pairrow">
        <span className="num muted">{i + 1}</span>
        {list(p.w, t('White on board {n}', { n: i + 1 }), w => setPairs(pairs.map((x, j) => (j === i ? { ...x, w } : x))))}
        <button type="button" className="icon" aria-label={t('Swap colours on board {n}', { n: i + 1 })} title={t('Swap colours')} onClick={() => setPairs(pairs.map((x, j) => (j === i ? { w: x.b, b: x.w } : x)))}>⇄</button>
        {list(p.b, t('Black on board {n}', { n: i + 1 }), b => setPairs(pairs.map((x, j) => (j === i ? { ...x, b } : x))))}
      </div>)}
      {(start.bye || ids.length % 2 === 1) && <Field label={tour.system === 'swiss' ? t('Bye') : t('Not playing')}>{list(bye, t('Bye'), setBye, true)}</Field>}
    </Modal>
  );
}

/** Somebody who arrives after the start. The rounds they missed count as lost without playing. */
function AddDialog({ tour, onClose }: { tour: Tournament; onClose: () => void }) {
  const { table } = useRatings();
  const [id, setId] = useState('');
  const [guest, setGuest] = useState({ name: '', rating: String(START) });
  const all = useRecords('players').list.filter(p => (p.active || p.guest) && !tour.players.some(e => e.id === p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const save = () => {
    const c = new Changes();
    let who = id, rating = table.get(id)?.rating ?? START;
    if (!who) {
      if (!guest.name.trim()) return toast(t('Choose a member, or write the name of a guest.'), 'bad');
      rating = Math.max(0, Math.min(4000, Math.round(Number(guest.rating) || START)));
      who = c.create('players', newGuest(guest.name.trim(), rating));
    }
    c.update('tournaments', tour.id, { players: [...tour.players, { id: who, rating, out: false }] });
    c.save();
    onClose();
  };
  return (
    <Modal title={t('Add a player')} onClose={onClose} onSubmit={save} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button><button className="btn primary">{t('Add')}</button></>}>
      <Field label={t('Member')}><select value={id} onChange={e => setId(e.target.value)}><option value="">{t('A guest, not a member')}</option>
        {all.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      {!id && <GuestFields value={guest} onChange={setGuest} />}
      {tour.pairings.length > 0 && <p className="small muted">{tn(tour.pairings.length, 'The round already played counts as not played, with no point.', 'The {n} rounds already played count as not played, with no point.')}</p>}
    </Modal>
  );
}

const newGuest = (name: string, startRating: number) => ({ name, email: '', phone: '', birthYear: null, guardian: '', joined: today(), active: false, planId: null, startRating, listed: false, notes: '', guest: true });
function GuestFields({ value, onChange }: { value: { name: string; rating: string }; onChange: (v: { name: string; rating: string }) => void }) {
  return <div className="two">
    <Field label={t('Name of the guest')}><input maxLength={200} value={value.name} onChange={e => onChange({ ...value, name: e.target.value })} /></Field>
    <Field label={t('Rating to start from')}><input type="number" min={0} max={4000} step={1} value={value.rating} onChange={e => onChange({ ...value, rating: e.target.value })} /></Field>
  </div>;
}

// ── Setting it up ────────────────────────────────────────────────────────
export function TournamentDialog({ event, onClose }: { event: ClubEvent; onClose: () => void }) {
  const { table } = useRatings();
  const all = useRecords('players').list.filter(p => p.active || p.guest);
  const rating = (id: string) => table.get(id)?.rating ?? START;
  const [system, setSystem] = useState<System>('swiss');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [guests, setGuests] = useState<{ name: string; rating: number }[]>([]);
  const [guest, setGuest] = useState({ name: '', rating: String(START) });
  const [rounds, setRounds] = useState('');
  const [rated, setRated] = useState(true);
  const [find, setFind] = useState('');
  const count = chosen.size + guests.length;
  const swiss = system === 'swiss';
  const shownRounds = rounds || String(roundsFor(system, count));
  const listed = all.filter(p => matches(find, p.name)).sort((a, b) => rating(b.id) - rating(a.id) || a.name.localeCompare(b.name));
  const toggle = (id: string) => { const s = new Set(chosen); if (s.has(id)) s.delete(id); else s.add(id); setChosen(s); };
  const addGuest = () => {
    if (!guest.name.trim()) return;
    setGuests([...guests, { name: guest.name.trim(), rating: Math.max(0, Math.min(4000, Math.round(Number(guest.rating) || START))) }]);
    setGuest({ name: '', rating: String(START) });
  };
  const save = () => {
    const n = Number(shownRounds);
    if (count < 2) return toast(t('Choose at least two players.'), 'bad');
    if (!swiss && count > 30) return toast(t('A round robin takes 30 players at most. Make it a Swiss.'), 'bad');
    if (swiss && count > 200) return toast(t('A tournament takes 200 players at most.'), 'bad');
    if (swiss && (!Number.isInteger(n) || n < 1 || n > Math.min(60, count - 1 + (count % 2)))) return toast(t('With {n} players a Swiss can have from 1 to {most} rounds.', { n: count, most: Math.min(60, count - 1 + (count % 2)) }), 'bad');
    const c = new Changes();
    const players: Entrant[] = [...[...chosen].map(id => ({ id, rating: rating(id), out: false })),
      ...guests.map(g => ({ id: c.create('players', newGuest(g.name, g.rating)), rating: g.rating, out: false }))];
    // Starting numbers in a round robin are drawn by lot.
    const pairings = swiss ? [] : berger(shuffled(players.map(p => p.id)), system === 'double');
    c.create('tournaments', { system, rounds: swiss ? n : pairings.length, rated, players, pairings }, event.id);
    c.save();
    onClose();
  };
  return (
    <Modal title={t('Pairings for {name}', { name: event.title })} onClose={onClose} onSubmit={save} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary"><Plus size={16} aria-hidden />{swiss ? t('Start, {n} players', { n: count }) : t('Draw the rounds, {n} players', { n: count })}</button></>}>
      <div className="two">
        <Field label={t('System')}><select value={system} onChange={e => { setSystem(e.target.value as System); setRounds(''); }}>
          {SYSTEMS.map(([s, label]) => <option key={s} value={s}>{t(label)}</option>)}</select></Field>
        <Field label={t('Rounds')}>{swiss ? <input type="number" min={1} max={60} value={shownRounds} onChange={e => setRounds(e.target.value)} />
          : <input value={shownRounds} disabled />}</Field>
      </div>
      <p className="small muted">{swiss ? t('Swiss: each round pairs players with the same points, by the FIDE Dutch system. You pair a round when the one before is over.')
        : t('Everybody plays everybody, by the FIDE Berger tables. The order is drawn by lot and all rounds are made now.')}</p>
      <label className="row"><input type="checkbox" checked={rated} onChange={e => setRated(e.target.checked)} />{t('The games count for the club rating')}</label>
      <div className="field"><span>{t('Players ({n})', { n: count })}</span>
        <div className="row"><input type="search" placeholder={t('Find a member')} value={find} onChange={e => setFind(e.target.value)} />
          <button type="button" className="btn" onClick={() => setChosen(new Set([...chosen, ...listed.map(p => p.id)]))}>{t('All')}</button>
          <button type="button" className="btn" onClick={() => setChosen(new Set())}>{t('None')}</button></div>
        <ul className="list compact picks">{listed.map(p => <li key={p.id}><label className="row grow"><input type="checkbox" checked={chosen.has(p.id)} onChange={() => toggle(p.id)} />
          {p.name}{p.guest && <span className="tag grey">{t('Guest')}</span>}</label><span className="num muted small">{rating(p.id)}</span></li>)}
          {guests.map((g, i) => <li key={`g${i}`}><span className="grow">{g.name} <span className="tag grey">{t('Guest')}</span></span><span className="num muted small">{g.rating}</span>
            <button type="button" className="link small" onClick={() => setGuests(guests.filter((_, j) => j !== i))}>{t('Remove')}</button></li>)}
        </ul>
      </div>
      <GuestFields value={guest} onChange={setGuest} />
      <div><button type="button" className="btn" onClick={addGuest} disabled={!guest.name.trim()}><UserPlus size={16} aria-hidden />{t('Add the guest')}</button></div>
    </Modal>
  );
}
