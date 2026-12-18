'use client';
import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PlayerLink } from '@/components/bits';
import { DateField } from '@/components/date';
import { useSession } from '@/components/session';
import { confirm, Field, LongList, Panel, toast } from '@/components/ui';
import { percent, rates, sessionId, sessionOf } from '@/lib/attendance';
import { isYmd, longDate, today } from '@/lib/dates';
import { groupsOf, uses } from '@/lib/kinds';
import { useQuery } from '@/lib/query';
import { Changes, remove, useRecords } from '@/lib/store';
import { t, tn, useLang } from '@/lib/i18n';

export default function AttendancePage() {
  useLang();
  const { org, canEdit } = useSession();
  const players = useRecords('players');
  const sessions = useRecords('attendance');
  const { get, go } = useQuery();
  const groups = groupsOf(org);
  const group = groups.find(g => g.id === get('group')) ?? groups[0];
  const date = isYmd(get('date')) ? get('date') : today();
  const saved = group ? sessionOf(sessions.list, group.id, date) : undefined;
  const key = `${group?.id}|${date}|${saved?.updatedAt?.seconds ?? ''}`;
  // What is ticked here, until it is saved. A new group, day, or a change from elsewhere starts it over.
  const [draft, setDraft] = useState<{ key: string; present: Set<string>; note: string } | null>(null);
  if (!uses(org, 'attendance')) return <p className="muted">{t('Attendance is turned off for this club. The owner can turn it on in Settings.')}</p>;
  if (!group) {
    return <>
      <div className="head"><h1>{t('Attendance')}</h1></div>
      <div className="panel"><div className="body stack"><p>{t('Make the club’s groups first: classes, sections or voices. Then put members in them.')}</p>
        <div><Link className="btn primary" href="/settings">{t('Settings')}</Link></div></div></div>
    </>;
  }
  const now = draft?.key === key ? draft : { key, present: new Set(saved?.present ?? []), note: saved?.note ?? '' };
  const changed = draft?.key === key;
  const members = players.list.filter(p => (p.active && p.groups?.includes(group.id)) || now.present.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const tick = (id: string, on: boolean) => { const present = new Set(now.present); if (on) present.add(id); else present.delete(id); setDraft({ ...now, present }); };
  const save = () => {
    const data = { groupId: group.id, date, present: [...now.present], note: now.note.trim() };
    const c = new Changes();
    if (saved) c.update('attendance', saved.id, data); else c.create('attendance', data, sessionId(group.id, date));
    c.save();
    setDraft(null);
    toast(t('Attendance saved'));
  };
  const drop = async () => {
    if (!saved || !await confirm({ title: t('Delete the register of {date}?', { date: longDate(date) }), yes: t('Delete'), danger: true })) return;
    remove('attendance', saved.id);
    setDraft(null);
  };
  const inGroup = players.list.filter(p => p.active && p.groups?.includes(group.id));
  const { sessions: last, of } = rates(sessions.list, group.id, new Map(inGroup.map(p => [p.id, p.joined])), today());
  const past = sessions.list.filter(s => s.groupId === group.id).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="head"><h1>{t('Attendance')}</h1></div>
      <div className="filters">
        <select aria-label={t('Group')} value={group.id} onChange={e => go({ group: e.target.value })}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <DateField bare label={t('Session on')} required value={date} onChange={d => go({ date: d === today() ? '' : d })} />
      </div>
      <div className="cols">
        <Panel title={saved ? t('Who came') : t('Take the register')} action={<span className="small muted">{tn(now.present.size, 'one came', '{n} came')}</span>}>
          {members.length ? <form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
            <div className="row"><strong className="small grow">{longDate(date)}</strong>
              {canEdit && <><button type="button" className="link small" onClick={() => setDraft({ ...now, present: new Set(members.map(p => p.id)) })}>{t('Everyone came')}</button>
                <button type="button" className="link small" onClick={() => setDraft({ ...now, present: new Set() })}>{t('Clear')}</button></>}</div>
            <div className="picks register">{members.map(p => <label key={p.id}><input type="checkbox" disabled={!canEdit} checked={now.present.has(p.id)} onChange={e => tick(p.id, e.target.checked)} />{p.name}</label>)}</div>
            <Field label={t('Note')}><input maxLength={1000} disabled={!canEdit} value={now.note} onChange={e => setDraft({ ...now, note: e.target.value })} /></Field>
            {canEdit && <div className="row">
              {saved && <button type="button" className="btn danger" onClick={() => void drop()}><Trash2 size={16} aria-hidden />{t('Delete')}</button>}
              <span className="grow small muted">{changed ? t('Not saved yet') : saved ? t('Saved') : ''}</span>
              <button className="btn primary" disabled={!changed && !!saved}>{t('Save attendance')}</button></div>}
          </form> : <p className="empty">{t('Nobody is in this group yet. Add members to it from their page, with Edit.')}</p>}
        </Panel>
        <div className="stack">
          <Panel title={t('The last {n} sessions', { n: last.length })}>{inGroup.length && last.length ? <table>
            <thead><tr><th>{t('Member')}</th><th className="right">{t('Came')}</th><th className="right">%</th></tr></thead>
            <tbody>{[...inGroup].sort((a, b) => (percent(of.get(a.id)) ?? 101) - (percent(of.get(b.id)) ?? 101) || a.name.localeCompare(b.name)).map(p => {
              const r = of.get(p.id); const pc = percent(r);
              return <tr key={p.id}><td><PlayerLink id={p.id} /></td><td className="right num">{r?.of ? `${r.came} / ${r.of}` : '–'}</td>
                <td className={`right num ${pc !== null && pc < 50 ? 'bad' : ''}`}>{pc ?? '–'}</td></tr>;
            })}</tbody>
          </table> : <p className="empty">{t('Once registers are taken, this shows who comes and who has stopped coming.')}</p>}</Panel>
          <Panel title={t('Registers')}>{past.length ? <LongList items={past} step={10}>{s => (
            <li key={s.id}><div className="grow"><button type="button" className="link" onClick={() => { setDraft(null); go({ date: s.date }); }}>{longDate(s.date)}</button>
              {s.note && <div className="small muted">{s.note}</div>}</div><span className="small muted">{tn(s.present.length, 'one came', '{n} came')}</span></li>
          )}</LongList> : <p className="empty">{t('None yet.')}</p>}</Panel>
        </div>
      </div>
    </>
  );
}
