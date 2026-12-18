'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PlayerLink } from '@/components/bits';
import { GradeDialog } from '@/components/modules';
import { useSession } from '@/components/session';
import { LongList, Panel } from '@/components/ui';
import { longDate } from '@/lib/dates';
import { byGrade, currentGrades, rankName } from '@/lib/grades';
import { ranksOf, uses } from '@/lib/kinds';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import type { Grade } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function Grades() {
  useLang();
  const { org, canEdit } = useSession();
  const players = useRecords('players');
  const grades = useRecords('grades');
  const { get, go } = useQuery();
  const [open, setOpen] = useState<Grade | { who?: string[]; rank?: string } | null>(null);
  const ranks = ranksOf(org);
  if (!uses(org, 'grades')) return <p className="muted">{t('Grades are turned off for this club. The owner can turn them on in Settings.')}</p>;
  const now = currentGrades(grades.list);
  const want = get('rank');
  const members = byGrade(players.list.filter(p => p.active && !p.guest), now, ranks)
    .filter(p => !want || (want === 'none' ? !now.has(p.id) : now.get(p.id)?.rank === want));
  const latest = [...grades.list].sort((a, b) => b.date.localeCompare(a.date));
  const count = (id: string) => players.list.filter(p => p.active && now.get(p.id)?.rank === id).length;
  const next = (id?: string) => ranks[ranks.findIndex(r => r.id === id) + 1]?.id;
  return (
    <>
      <div className="head">
        <h1>{t('Grades')}</h1>
        {canEdit && <button type="button" className="btn primary" onClick={() => setOpen({})}><Plus size={16} aria-hidden />{t('Record a grading')}</button>}
      </div>
      <div className="filters">
        <select aria-label={t('Grade')} value={want} onChange={e => go({ rank: e.target.value })}>
          <option value="">{t('Any grade')}</option>{ranks.map(r => <option key={r.id} value={r.id}>{r.name} ({count(r.id)})</option>)}
          <option value="none">{t('No grade yet')}</option></select>
        <span className="muted small">{t('{n} of {all}', { n: members.length, all: players.list.filter(p => p.active && !p.guest).length })}</span>
      </div>
      <div className="cols">
        <Panel title={t('Members by grade')}>{!players.ready || !grades.ready ? <p className="empty">{t('Loading…')}</p> : members.length ? <div className="scroll"><table>
          <thead><tr><th>{t('Member')}</th><th>{t('Grade')}</th><th>{t('Since')}</th>{canEdit && <th />}</tr></thead>
          <tbody>{members.map(p => {
            const g = now.get(p.id);
            return <tr key={p.id}>
              <td><PlayerLink id={p.id} /></td>
              <td>{g ? <span className="tag">{rankName(ranks, g.rank)}</span> : <span className="muted">{t('No grade yet')}</span>}</td>
              <td className="num">{g && longDate(g.date)}</td>
              {canEdit && <td className="right">{next(g?.rank) && <button type="button" className="link small" style={{ whiteSpace: 'nowrap' }} onClick={() => setOpen({ who: [p.id], rank: next(g?.rank) })}>{t('Passed the next')}</button>}</td>}
            </tr>;
          })}</tbody>
        </table></div> : <p className="empty">{players.list.length ? t('Nothing matches. Try fewer filters.') : t('No members yet.')}</p>}</Panel>
        <Panel title={t('Latest gradings')}>{latest.length ? <LongList items={latest}>{g => (
          <li key={g.id}>
            <div className="grow"><PlayerLink id={g.playerId} /><div className="small muted">{[longDate(g.date), g.note].filter(Boolean).join(', ')}</div></div>
            {canEdit ? <button type="button" className="link" onClick={() => setOpen(g)}>{rankName(ranks, g.rank) || t('Removed grade')}</button>
              : <span>{rankName(ranks, g.rank)}</span>}
          </li>
        )}</LongList> : <p className="empty">{t('No gradings yet. After an exam, record who passed which grade.')} {canEdit && <Link href="/settings">{t('Set the grades in Settings.')}</Link>}</p>}</Panel>
      </div>
      {open && ('playerId' in open ? <GradeDialog grade={open} onClose={() => setOpen(null)} /> : <GradeDialog start={open} onClose={() => setOpen(null)} />)}
    </>
  );
}
