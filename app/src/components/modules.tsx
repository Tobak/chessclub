'use client';
import { useState } from 'react';
import { isYmd, today } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import { ranksOf } from '@/lib/kinds';
import { Changes, remove, update, useRecords } from '@/lib/store';
import { matches } from '@/lib/text';
import type { ClubEvent, Grade, Player } from '@/lib/types';
import { PlayerLink } from './bits';
import { DateField } from './date';
import { Buttons } from './forms';
import { useSession } from './session';
import { confirm, Field, Modal, toast } from './ui';

/** Ticks members in a long list, with a search once there are many. */
export function Picks({ people, chosen, onChange }: { people: Player[]; chosen: Set<string>; onChange: (next: Set<string>) => void }) {
  const [find, setFind] = useState('');
  const shown = people.filter(p => !find || matches(find, p.name));
  const tick = (id: string, on: boolean) => { const next = new Set(chosen); if (on) next.add(id); else next.delete(id); onChange(next); };
  return <>
    <div className="row"><strong className="small grow">{t('Who')}</strong>
      <button type="button" className="link small" onClick={() => onChange(new Set([...chosen, ...shown.map(p => p.id)]))}>{t('Choose all')}</button>
      <button type="button" className="link small" onClick={() => onChange(new Set())}>{t('Clear')}</button></div>
    {people.length > 12 && <input type="search" placeholder={t('Find a member')} aria-label={t('Find a member')} value={find} onChange={e => setFind(e.target.value)} />}
    <div className="picks">{shown.map(p => <label key={p.id}><input type="checkbox" checked={chosen.has(p.id)} onChange={e => tick(p.id, e.target.checked)} />{p.name}</label>)}
      {!shown.length && <p className="empty">{t('No members to show.')}</p>}</div>
  </>;
}

export const byName = (a: Player, b: Player) => a.name.localeCompare(b.name);

// ── Grades ───────────────────────────────────────────────────────────────
/** New: the members who passed, all to the same grade. A grading already written: its grade, date and note. */
export function GradeDialog({ grade, start, onClose }: { grade?: Grade; start?: { who?: string[]; rank?: string }; onClose: () => void }) {
  const { org } = useSession();
  const ranks = ranksOf(org);
  const players = useRecords('players').list.filter(p => (p.active && !p.guest) || start?.who?.includes(p.id)).sort(byName);
  const [rank, setRank] = useState(grade?.rank ?? start?.rank ?? ranks[0]?.id ?? '');
  const [date, setDate] = useState(grade?.date ?? today());
  const [note, setNote] = useState(grade?.note ?? '');
  const [who, setWho] = useState(() => new Set(start?.who ?? []));
  const save = () => {
    if (!rank || !isYmd(date)) return;
    if (grade) { update('grades', grade.id, { rank, date, note: note.trim() }); toast(t('Grading saved')); return onClose(); }
    if (!who.size) return toast(t('Choose at least one member.'), 'bad');
    const c = new Changes();
    for (const playerId of who) c.create('grades', { playerId, rank, date, note: note.trim() });
    c.save();
    toast(tn(who.size, 'One grading recorded', '{n} gradings recorded'));
    onClose();
  };
  const del = async () => {
    if (!grade || !await confirm({ title: t('Delete this grading?'), text: t('Their grade goes back to the one they held before.'), yes: t('Delete'), danger: true })) return;
    remove('grades', grade.id);
    onClose();
  };
  return (
    <Modal title={grade ? t('Grading') : t('Record a grading')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={grade ? () => void del() : undefined} save={grade ? t('Save grading') : t('Record {n}', { n: who.size })} />}>
      {grade && <p><PlayerLink id={grade.playerId} /></p>}
      <div className="two">
        <Field label={t('Grade passed')}><select required value={rank} onChange={e => setRank(e.target.value)}>
          {ranks.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        <DateField label={t('Date')} required value={date} onChange={setDate} />
      </div>
      <Field label={t('Note, such as the examiner')}><input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></Field>
      {!grade && <Picks people={players} chosen={who} onChange={setWho} />}
    </Modal>
  );
}

// ── Sign-ups ─────────────────────────────────────────────────────────────
/** Who is coming to an event. More than the places can be ticked: the team decides, the app only warns. */
export function PeopleDialog({ event, onClose }: { event: ClubEvent; onClose: () => void }) {
  const people = useRecords('players').list.filter(p => (p.active && !p.guest) || event.people?.includes(p.id)).sort(byName);
  const [who, setWho] = useState(() => new Set(event.people ?? []));
  const places = event.places ?? 0;
  const save = () => {
    update('events', event.id, { people: [...who] });
    toast(t('Sign-ups saved'));
    onClose();
  };
  return (
    <Modal title={t('Who is coming')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} save={t('Save sign-ups')} />}>
      <p className="small muted">{places ? t('{n} of {all} places taken', { n: who.size, all: places }) : tn(who.size, 'One person', '{n} people')}</p>
      {places > 0 && who.size > places && <p className="note err">{t('That is more than the places. Save anyway if you have made room.')}</p>}
      <Picks people={people} chosen={who} onChange={setWho} />
    </Modal>
  );
}
