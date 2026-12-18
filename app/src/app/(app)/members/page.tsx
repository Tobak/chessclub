'use client';
import { Download, Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState } from 'react';
import { Standing } from '@/components/bits';
import { PlayerDialog } from '@/components/forms';
import { ImportDialog } from '@/components/import';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { today } from '@/lib/dates';
import { useAccounts, useRatings } from '@/lib/hooks';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { matches, phoneMatches } from '@/lib/text';
import { t, useLang } from '@/lib/i18n';
import { currentGrades, rankName } from '@/lib/grades';
import { groupsOf, ranksOf, uses } from '@/lib/kinds';

export default function Members() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('players');
  const all = useAccounts();
  const { table } = useRatings();
  const router = useRouter();
  const { get, go } = useQuery();
  const [typed, setTyped] = useState('');
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const q = useDeferredValue(typed);
  const [plan, who, group] = [get('plan'), get('who'), get('group')];
  const grades = useRecords('grades').list;
  const [plays, graded] = [uses(org, 'games'), uses(org, 'grades')];
  const groups = uses(org, 'attendance') ? groupsOf(org) : [];
  const now = currentGrades(grades);
  const ranks = ranksOf(org);
  const gradeOf = (id: string) => rankName(ranks, now.get(id)?.rank);
  const groupNames = (ids?: string[]) => groups.filter(g => ids?.includes(g.id)).map(g => g.name).join(', ');
  const planName = (id: string | null) => org.plans.find(p => p.id === id)?.name ?? '';
  const shown = list.filter(p => (who === 'all' || p.active === (who !== 'left')) && (!plan || (p.planId ?? 'none') === plan)
    && (!group || !groups.length || p.groups?.includes(group))
    && (!q || matches(q, p.name, p.email, p.guardian) || phoneMatches(q, p.phone))).sort((a, b) => a.name.localeCompare(b.name));
  const { n, more } = useMore(shown.length, [q, plan, who, group].join('|'));
  const save = () => download(`members-${today()}.csv`, toCsv([
    [t('Name'), t('Phone'), t('Email'), t('Year of birth'), t('Parent or guardian, and how to reach them'), t('Joined on'), t('Fee'), t('Owes'),
      ...(groups.length ? [t('Groups')] : []), ...(graded ? [t('Grade')] : []), ...(plays ? [t('Rating')] : [])],
    ...shown.map(p => [p.name, p.phone, p.email, p.birthYear, p.guardian, p.joined, planName(p.planId), ((all.get(p.id)?.owed ?? 0) / 100).toFixed(2),
      ...(groups.length ? [groupNames(p.groups)] : []), ...(graded ? [gradeOf(p.id)] : []), ...(plays ? [table.get(p.id)?.rating] : [])]),
  ]), 'text/csv');
  return (
    <>
      <div className="head">
        <h1>{t('Members')}</h1>
        <button type="button" className="btn" disabled={!shown.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <button type="button" className="btn" onClick={() => setImporting(true)}><Upload size={16} aria-hidden />{t('Import')}</button>}
        {canEdit && <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t('New member')}</button>}
      </div>
      <div className="filters">
        <input type="search" placeholder={t('Name, phone, email')} aria-label={t('Find a member')} value={typed} onChange={e => setTyped(e.target.value)} />
        <select aria-label={t('Fee')} value={plan} onChange={e => go({ plan: e.target.value })}>
          <option value="">{t('Any fee')}</option>{org.plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="none">{t('Pays no regular fee')}</option></select>
        <select aria-label={t('Who')} value={who} onChange={e => go({ who: e.target.value })}>
          <option value="">{t('Members now')}</option><option value="left">{t('Those who left')}</option><option value="all">{t('Everyone')}</option></select>
        {groups.length > 0 && <select aria-label={t('Group')} value={group} onChange={e => go({ group: e.target.value })}>
          <option value="">{t('Any group')}</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
        <span className="muted small">{t('{n} of {all}', { n: shown.length, all: list.length })}</span>
      </div>
      <div className="panel scroll">
        {shown.length ? <table>
          <thead><tr><th>{t('Name')}</th><th>{t('Phone')}</th><th>{t('Fee')}</th><th>{t('Payments')}</th>
            {groups.length > 0 && <th>{t('Groups')}</th>}{graded && <th>{t('Grade')}</th>}{plays && <th className="right">{t('Rating')}</th>}</tr></thead>
          <tbody>{shown.slice(0, n).map(p => (
            <tr key={p.id}>
              <td><Link href={`/member?id=${p.id}`} prefetch={false}>{p.name}</Link>{!p.active && <span className="tag grey" style={{ marginLeft: '.4rem' }}>{t('Left the club')}</span>}</td>
              <td className="num">{p.phone}</td><td>{planName(p.planId)}</td><td><Standing a={all.get(p.id)} /></td>
              {groups.length > 0 && <td>{groupNames(p.groups)}</td>}{graded && <td>{gradeOf(p.id)}</td>}{plays && <td className="right num">{table.get(p.id)?.rating}</td>}
            </tr>
          ))}</tbody>
        </table> : <p className="empty">{!ready ? t('Loading…') : list.length ? t('Nothing matches. Try fewer filters.') : t('No members yet.')}</p>}
        {more}
      </div>
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      {adding && <PlayerDialog onClose={() => setAdding(false)} onSaved={id => router.push(`/member?id=${id}`)} />}
    </>
  );
}
