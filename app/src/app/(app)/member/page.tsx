'use client';
import { Mail, Pencil, Plus, UserX } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EntryTable, PlayerLink, Standing } from '@/components/bits';
import { ChargeCancel, ChargeDialog, EntryDialog, EntryView, PlayerDialog, RESULTS } from '@/components/forms';
import { GradeDialog } from '@/components/modules';
import { percent, rates } from '@/lib/attendance';
import { currentGrades, rankName } from '@/lib/grades';
import { groupsOf, ranksOf, uses } from '@/lib/kinds';
import { useSession } from '@/components/session';
import { confirm, LongList, Panel, toast } from '@/components/ui';
import { erasePerson } from '@/lib/actions';
import { longDate, today } from '@/lib/dates';
import { useAccounts, useRatings } from '@/lib/hooks';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { inOrder } from '@/lib/rating';
import { useRecords } from '@/lib/store';
import { mailto, tel } from '@/lib/text';
import { FEES, loansOf, type Charge, type Entry, type Grade } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function MemberPage() {
  useLang();
  const { org, canEdit, isOwner } = useSession();
  const id = useQuery().get('id');
  const { byId, ready } = useRecords('players');
  const charges = useRecords('charges').list.filter(c => c.playerId === id).sort((a, b) => b.date.localeCompare(a.date) || b.due.localeCompare(a.due));
  const entries = useRecords('money').list.filter(m => m.playerId === id || m.paidBy === id).sort((a, b) => b.date.localeCompare(a.date));
  const games = useRecords('games').list.filter(g => g.whiteId === id || g.blackId === id).sort((a, b) => inOrder(b, a));
  const items = useRecords('items').list.flatMap(x => loansOf(x).filter(l => l.to === id).map(l => ({ ...x, lent: l.qty })));
  const allGrades = useRecords('grades').list;
  const sessions = useRecords('attendance').list;
  const [grading, setGrading] = useState<Grade | 'new' | null>(null);
  const a = useAccounts().get(id);
  const { table, changes } = useRatings();
  const [open, setOpen] = useState<'edit' | 'pay' | 'charge' | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [charge, setCharge] = useState<Charge | null>(null);
  const p = byId.get(id);
  if (!p || !a) return <p className="muted">{ready ? t('This member is not here any more.') : t('Loading…')}</p>;
  const r = table.get(id)!;
  const sum = (n: number) => money(n, org.currency);
  const [plays, graded, registers] = [uses(org, 'games'), uses(org, 'grades'), uses(org, 'attendance')];
  const ranks = ranksOf(org);
  const mine = allGrades.filter(g => g.playerId === id).sort((x, y) => y.date.localeCompare(x.date));
  const grade = currentGrades(mine).get(id);
  const groups = groupsOf(org).filter(g => p.groups?.includes(g.id));
  const came = groups.map(g => ({ g, r: rates(sessions, g.id, new Map([[id, p.joined]]), today()).of.get(id) }));
  const day = today();
  const remind = mailto(p.email, t('Fees, {club}', { club: org.name }),
    t('Hello {name},\n\nOur books show that {sum} is still to be paid. If you have paid already, please tell us.\n\n{club}', { name: p.name, sum: sum(a.owed), club: org.name }));
  const erase = async () => {
    if (a.owed !== 0 || items.length || entries.some(m => !m.void && m.paidBy === id && !m.refundedOn)) return toast(t('Settle the money and get back what they borrowed first.'), 'bad');
    if (!await confirm({
      title: t('Erase the personal details of {name}?', { name: p.name }), danger: true, yes: t('Erase'),
      text: t('Name, phone, email and notes are wiped and cannot be brought back. Payments and games stay, under “Former member”.'),
    })) return;
    erasePerson(p);
  };
  return (
    <>
      <div className="head">
        <h1>{p.name}</h1>
        {!p.active && <span className="tag grey">{t('Left the club')}</span>}
        {a.owed > 0 && p.email && <a className="btn" href={remind}><Mail size={16} aria-hidden />{t('Remind')}</a>}
        {canEdit && <>
          <button type="button" className="btn" onClick={() => setOpen('edit')}><Pencil size={16} aria-hidden />{t('Edit')}</button>
          <button type="button" className="btn" onClick={() => setOpen('charge')}><Plus size={16} aria-hidden />{t('Charge')}</button>
          <button type="button" className="btn primary" onClick={() => setOpen('pay')}><Plus size={16} aria-hidden />{t('Payment')}</button></>}
      </div>
      <dl className="figures num">
        <div><dt>{a.owed < 0 ? t('Paid ahead') : t('Owes')}</dt><dd className={a.overdue > 0 ? 'bad' : ''}>{sum(Math.abs(a.owed))}</dd></div>
        {plays && <div><dt>{t('Rating')}</dt><dd>{r.rating}</dd></div>}
        {plays && <div><dt>{t('Won, drawn, lost')}</dt><dd>{r.won} / {r.drawn} / {r.lost}</dd></div>}
        {graded && <div><dt>{t('Grade')}</dt><dd>{grade ? rankName(ranks, grade.rank) : '–'}</dd></div>}
        {came.map(({ g, r: c }) => <div key={g.id}><dt>{t('Attendance, {group}', { group: g.name })}</dt><dd>{percent(c) === null ? '–' : `${percent(c)}%`}</dd></div>)}
      </dl>
      <div className="cols">
        <div className="stack">
          <Panel title={t('Charges')} action={<Standing a={a} />}>
            {charges.length ? <LongList items={charges} step={12}>{c => {
              const left = a.left.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <div className="grow"><span className={c.void ? 'gone' : ''}>{c.text}</span><div className="small muted">{c.void ? t('Cancelled: {why}', { why: c.voidReason ?? '' }) : t('To pay by {date}', { date: longDate(c.due) })}</div></div>
                  <span className={`num ${c.void ? 'gone' : ''}`}>{sum(c.cents)}</span>
                  {!c.void && <span className={`tag ${left === 0 ? 'green' : c.due < day ? 'red' : 'gold'}`}>{left === 0 ? t('Paid') : left < c.cents ? t('{sum} left', { sum: sum(left) }) : c.due < day ? t('Overdue') : t('Unpaid')}</span>}
                  {canEdit && !c.void && <button type="button" className="link small" onClick={() => setCharge(c)}>{t('Cancel')}</button>}
                </li>
              );
            }}</LongList> : <p className="empty">{t('Nothing has been charged yet.')}</p>}
          </Panel>
          <Panel title={t('Payments')}>
            {entries.length ? <div className="scroll"><EntryTable list={entries} onOpen={setEntry} /></div> : <p className="empty">{t('No payments yet.')}</p>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title={t('Details')}><div className="body stack">
            <dl className="facts">
              {p.phone && <><dt>{t('Phone')}</dt><dd><a href={tel(p.phone)}>{p.phone}</a></dd></>}
              {p.email && <><dt>{t('Email')}</dt><dd><a href={mailto(p.email)}>{p.email}</a></dd></>}
              {p.guardian && <><dt>{t('Guardian')}</dt><dd>{p.guardian}</dd></>}
              {p.birthYear && <><dt>{t('Year of birth')}</dt><dd>{p.birthYear}</dd></>}
              <dt>{t('Joined on')}</dt><dd>{longDate(p.joined)}</dd>
              <dt>{t('Fee')}</dt><dd>{org.plans.find(x => x.id === p.planId)?.name ?? t('Pays no regular fee')}</dd>
              {registers && <><dt>{t('Groups')}</dt><dd>{groups.map(g => g.name).join(', ') || t('None')}</dd></>}
              {plays && <><dt>{t('Public page')}</dt><dd>{p.listed ? t('Name shown') : t('Name not shown')}</dd></>}
              {items.length > 0 && <><dt>{t('Has borrowed')}</dt><dd>{items.map(x => (x.qty > 1 ? `${x.name} × ${x.lent}` : x.name)).join(', ')}</dd></>}
            </dl>
            {p.notes && <p className="pre">{p.notes}</p>}
            {isOwner && !p.active && <div><button type="button" className="btn danger" onClick={() => void erase()}><UserX size={16} aria-hidden />{t('Erase personal details')}</button></div>}
          </div></Panel>
          {graded && <Panel title={t('Grades')} action={canEdit && <button type="button" className="link small" onClick={() => setGrading('new')}>{t('Record a grading')}</button>}>
            {mine.length ? <ul className="list">{mine.map(g => <li key={g.id}>
              <div className="grow">{canEdit ? <button type="button" className="link" onClick={() => setGrading(g)}>{rankName(ranks, g.rank) || t('Removed grade')}</button> : rankName(ranks, g.rank)}
                {g.note && <div className="small muted">{g.note}</div>}</div>
              <span className="small muted">{longDate(g.date)}</span></li>)}</ul> : <p className="empty">{t('No grade yet')}</p>}
          </Panel>}
          {plays && <Panel title={t('Games')} action={<Link href="/games" className="small">{t('All games')}</Link>}>
            {games.length ? <LongList items={games} step={12}>{g => {
              const white = g.whiteId === id;
              const change = changes.get(g.id)?.[white ? 'white' : 'black'];
              return (
                <li key={g.id}>
                  <div className="grow"><PlayerLink id={white ? g.blackId : g.whiteId} /><div className="small muted">{longDate(g.date)}, {white ? t('with White') : t('with Black')}</div></div>
                  <span className="num">{RESULTS[g.result]}</span>
                  {change !== undefined && <span className={`small num ${change > 0 ? 'good' : change < 0 ? 'bad' : 'muted'}`}>{change > 0 ? '+' : ''}{change}</span>}
                </li>
              );
            }}</LongList> : <p className="empty">{t('No games yet.')}</p>}
          </Panel>}
        </div>
      </div>
      {open === 'edit' && <PlayerDialog player={p} onClose={() => setOpen(null)} />}
      {open === 'pay' && <EntryDialog kind="in" start={{ playerId: id, category: FEES, cents: Math.max(0, a.owed) }} onClose={() => setOpen(null)} />}
      {open === 'charge' && <ChargeDialog start={{ who: [id] }} onClose={() => setOpen(null)} />}
      {entry && <EntryView entry={entry} onClose={() => setEntry(null)} />}
      {charge && <ChargeCancel charge={charge} onClose={() => setCharge(null)} />}
      {grading === 'new' && <GradeDialog start={{ who: [id], rank: ranks[ranks.findIndex(x => x.id === grade?.rank) + 1]?.id }} onClose={() => setGrading(null)} />}
      {grading && grading !== 'new' && <GradeDialog grade={grading} onClose={() => setGrading(null)} />}
    </>
  );
}
