'use client';
import { arrayRemove, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ArrowUp, Check, Minus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSession } from '@/components/session';
import { confirm, Field, Panel, toast, useForm } from '@/components/ui';
import { download } from '@/lib/csv';
import { today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { fromCents, toCents } from '@/lib/money';
import { newId, orgCollection, orgDoc, report, useRecords } from '@/lib/store';
import { mailto } from '@/lib/text';
import { COLLECTIONS, type Every, type Invite, type Org, type PublicClub, type Role } from '@/lib/types';
import { t, tn, useLang, type Key } from '@/lib/i18n';
import { groupsOf, iconOf, KINDS, kindOf, MODULE_IDS, MODULES, modulesOf, ranksOf, uses } from '@/lib/kinds';

const ROLES: Record<Role, Key> = { owner: 'Owner', staff: 'Can edit', viewer: 'Can only look' };
const saveOrg = (data: Partial<Org>, said: Key) => { report(updateDoc(orgDoc(), data)); toast(t(said)); };

export default function Settings() {
  useLang();
  const { org, isOwner } = useSession();
  return (
    <>
      <div className="head"><h1>{t('Settings')}</h1></div>
      <div className="stack" style={{ maxWidth: 760 }}>
        {isOwner && <><Club /><Plans /><Features /><Groups key={`${uses(org, 'attendance')}${JSON.stringify(groupsOf(org))}`} /><Ranks key={`${uses(org, 'grades')}${JSON.stringify(ranksOf(org))}`} /><PublicPage /></>}
        <Team />
        <Mine />
      </div>
    </>
  );
}

function Club() {
  const { org } = useSession();
  const { f, bind } = useForm({ name: org.name, currency: org.currency, details: org.details, dueDays: String(org.dueDays) });
  const save = () => saveOrg({
    name: f.name.trim() || org.name, currency: f.currency.toUpperCase(), details: f.details, dueDays: Math.min(365, Math.max(0, Math.round(Number(f.dueDays)) || 0)),
  }, 'Club saved');
  return (
    <Panel title={t('Club')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <div className="three">
        <Field label={t('Name')}><input required maxLength={120} {...bind('name')} /></Field>
        <Field label={t('Currency')}><input required pattern="[A-Za-z]{3}" maxLength={3} title={t('Three letters, such as EUR')} {...bind('currency')} /></Field>
        <Field label={t('Days to pay a fee')}><input type="number" min={0} max={365} step={1} required {...bind('dueDays')} /></Field>
      </div>
      <Field label={t('Printed under the name on receipts')}><textarea maxLength={1000} placeholder={t('Address, phone, tax number')} {...bind('details')} /></Field>
      <div><button className="btn primary">{t('Save club')}</button></div>
    </form></Panel>
  );
}

/** The kind of club and the modules it uses. */
/** What kind of club this is and what it uses. Only the administrator changes them (the admin panel, and firestore.rules). */
function Features() {
  const { org } = useSession();
  const on = modulesOf(org);
  return (
    <Panel title={t('Kind of club and features')}><div className="body stack">
      <p className="row"><img src={iconOf(org)} width={40} height={40} alt="" style={{ borderRadius: 8 }} /><strong>{t(KINDS[kindOf(org)].name)}</strong></p>
      <ul className="features">{MODULE_IDS.map(m => <li key={m} className={on.includes(m) ? '' : 'off'}>
        {on.includes(m) ? <Check size={18} aria-hidden /> : <Minus size={18} aria-hidden />}
        <span>{t(MODULES[m].name)} <span className="muted">{on.includes(m) ? t('On') : t('Off')}</span>
          <span className="small muted" style={{ display: 'block' }}>{t(MODULES[m].about)}</span></span></li>)}</ul>
      <p className="muted small">{t('They come with your subscription. To change them, write to us: nothing is deleted when a feature is turned off.')}</p>
    </div></Panel>
  );
}

/** Classes, sections or voices. A member can be in several. */
function Groups() {
  const { org } = useSession();
  const players = useRecords('players').list;
  const [rows, setRows] = useState(() => groupsOf(org));
  if (!uses(org, 'attendance')) return null;
  const drop = (i: number) => {
    const n = players.filter(p => p.groups?.includes(rows[i].id)).length;
    if (n) toast(tn(n, 'One member is in “{name}”. Take them out of it first.', '{n} members are in “{name}”. Take them out of it first.', { name: rows[i].name }), 'bad');
    else setRows(rows.filter((_, j) => j !== i));
  };
  const save = () => saveOrg({ groups: rows.map(r => ({ id: r.id, name: r.name.trim() })) }, 'Groups saved');
  return (
    <Panel title={t('Groups')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <p className="muted small">{t('Classes, sections or voices. Each has its own attendance register; a member can be in several.')}</p>
      {rows.map((r, i) => <div className="row" key={r.id} style={{ flexWrap: 'nowrap' }}>
        <input required maxLength={60} aria-label={t('Name of group {n}', { n: i + 1 })} value={r.name} onChange={e => setRows(rows.map((x, j) => (i === j ? { ...x, name: e.target.value } : x)))} />
        <button type="button" className="icon" aria-label={t('Remove {name}', { name: r.name })} onClick={() => drop(i)}><Trash2 size={16} /></button></div>)}
      {!rows.length && <p className="muted">{t('No groups yet.')}</p>}
      <div className="row">{rows.length < 50 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), name: '' }])}>{t('Add a group')}</button>}
        <button className="btn primary">{t('Save groups')}</button></div>
    </form></Panel>
  );
}

/** The ladder of grades, lowest first. */
function Ranks() {
  const { org } = useSession();
  const grades = useRecords('grades').list;
  const [rows, setRows] = useState(() => ranksOf(org));
  if (!uses(org, 'grades')) return null;
  const drop = (i: number) => {
    const n = grades.filter(g => g.rank === rows[i].id).length;
    if (n) toast(tn(n, 'One grading gave “{name}”. It has to stay.', '{n} gradings gave “{name}”. It has to stay.', { name: rows[i].name }), 'bad');
    else setRows(rows.filter((_, j) => j !== i));
  };
  const up = (i: number) => { const next = [...rows]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; setRows(next); };
  const save = () => saveOrg({ ranks: rows.map(r => ({ id: r.id, name: r.name.trim() })) }, 'Grades saved');
  return (
    <Panel title={t('Grades')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <p className="muted small">{t('Belts or levels, from the first to the highest. Rename them to match your style.')}</p>
      {rows.map((r, i) => <div className="row" key={r.id} style={{ flexWrap: 'nowrap' }}>
        <span className="muted small num" style={{ width: '1.5rem' }}>{i + 1}</span>
        <input required maxLength={60} aria-label={t('Name of grade {n}', { n: i + 1 })} value={r.name} onChange={e => setRows(rows.map((x, j) => (i === j ? { ...x, name: e.target.value } : x)))} />
        <button type="button" className="icon" disabled={i === 0} aria-label={t('Move {name} up', { name: r.name })} onClick={() => up(i)}><ArrowUp size={16} /></button>
        <button type="button" className="icon" aria-label={t('Remove {name}', { name: r.name })} onClick={() => drop(i)}><Trash2 size={16} /></button></div>)}
      <div className="row">{rows.length < 40 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), name: '' }])}>{t('Add a grade')}</button>}
        <button className="btn primary">{t('Save grades')}</button></div>
    </form></Panel>
  );
}

function Plans() {
  const { org } = useSession();
  const players = useRecords('players').list;
  const [rows, setRows] = useState(() => org.plans.map(p => ({ ...p, price: fromCents(p.cents) })));
  const change = (i: number, more: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (i === j ? { ...r, ...more } : r)));
  const drop = (i: number) => {
    const n = players.filter(p => p.planId === rows[i].id).length;
    if (n) toast(tn(n, 'One member pays “{name}”. Give them another fee first.', '{n} members pay “{name}”. Give them another fee first.', { name: rows[i].name }), 'bad');
    else setRows(rows.filter((_, j) => j !== i));
  };
  const save = () => saveOrg({ plans: rows.map(r => ({ id: r.id, name: r.name.trim(), cents: toCents(r.price), every: r.every })) }, 'Fees saved');
  return (
    <Panel title={t('Regular fees')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <p className="muted small">{t('A new amount counts from the next time you charge it. What has been charged stays as it is.')}</p>
      {rows.map((r, i) => <div className="row" key={r.id} style={{ flexWrap: 'nowrap' }}>
        <input required maxLength={60} aria-label={t('Name of fee {n}', { n: i + 1 })} value={r.name} onChange={e => change(i, { name: e.target.value })} />
        <input type="number" min={0.01} max={1000000} step="0.01" required style={{ width: 110 }} aria-label={t('Amount of fee {n}', { n: i + 1 })} value={r.price} onChange={e => change(i, { price: e.target.value })} />
        <select style={{ width: 150 }} aria-label={t('How often fee {n} is paid', { n: i + 1 })} value={r.every} onChange={e => change(i, { every: e.target.value as Every })}>
          <option value="month">{t('a month')}</option><option value="quarter">{t('a quarter')}</option><option value="year">{t('a year')}</option></select>
        <button type="button" className="icon" aria-label={t('Remove {name}', { name: r.name })} onClick={() => drop(i)}><Trash2 size={16} /></button></div>)}
      <div className="row">{rows.length < 20 && <button type="button" className="btn" onClick={() => setRows([...rows, { id: newId(), name: '', cents: 0, price: '', every: 'month' }])}>{t('Add a fee')}</button>}
        <button className="btn primary">{t('Save fees')}</button></div>
    </form></Panel>
  );
}

function PublicPage() {
  const { org } = useSession();
  const [page, setPage] = useState<{ enabled: boolean; intro: string } | null>(null);
  const [there, setThere] = useState(false);
  const [on, setOn] = useState(false); // as saved
  useEffect(() => {
    getDoc(doc(db, 'publicClubs', org.id)).then(s => {
      const d = s.data() as PublicClub | undefined;
      setThere(!!d); setOn(!!d?.enabled); setPage({ enabled: d?.enabled ?? false, intro: d?.intro ?? '' });
    }, () => undefined);
  }, [org.id]);
  if (!page) return null;
  const url = `${location.origin}/club?id=${org.id}`;
  const save = () => {
    // Turned off, it also forgets what it showed. Turned on, components/publish.tsx fills it.
    const empty = { events: [], ranking: [] };
    const ref = doc(db, 'publicClubs', org.id);
    report(there ? updateDoc(ref, { ...page, ...(page.enabled ? {} : empty) }) : setDoc(ref, { name: org.name, currency: org.currency, ...empty, ...page }));
    setThere(true);
    setOn(page.enabled);
    toast(page.enabled ? t('The public page is on') : t('The public page is off'));
  };
  return (
    <Panel title={t('Public page')}><form className="body stack" onSubmit={e => { e.preventDefault(); save(); }}>
      <p>{uses(org, 'games') ? t('Members do not sign in. Here they can see coming events and the ranking, with only the names of those who agreed. No payments or contact details appear.')
        : t('Members do not sign in. Here they can see coming events. No names, payments or contact details appear.')}</p>
      <label className="row"><input type="checkbox" checked={page.enabled} onChange={e => setPage({ ...page, enabled: e.target.checked })} />{t('Anyone with the link can open it')}</label>
      <Field label={t('About the club: when you meet, how to join')}><textarea maxLength={2000} value={page.intro} onChange={e => setPage({ ...page, intro: e.target.value })} /></Field>
      {on && <div className="row" style={{ flexWrap: 'nowrap' }}><input readOnly aria-label={t('Link to share')} value={url} onFocus={e => e.target.select()} /><a className="btn" href={url} target="_blank" rel="noreferrer">{t('Open')}</a></div>}
      <div><button className="btn primary">{t('Save public page')}</button></div>
    </form></Panel>
  );
}

function Team() {
  const { org, me, members, isOwner } = useSession();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  useEffect(() => {
    if (!isOwner) return;
    return onSnapshot(orgCollection('invites'), s => setInvites(s.docs.map(d => ({ ...d.data(), id: d.id }) as Invite).filter(i => !i.usedBy)), () => undefined);
  }, [isOwner, org.id]);
  const link = (id: string) => `${location.origin}/join?to=${org.id}&invite=${id}`;
  const invite = () => {
    const to = email.trim().toLowerCase();
    if (members.some(m => m.email.toLowerCase() === to)) return toast(t('They are already on the team.'), 'bad');
    report(setDoc(orgDoc('invites', newId()), { email: to, role, orgName: org.name, usedBy: null, createdAt: serverTimestamp() }));
    setEmail('');
    toast(t('Invitation ready. Send them the link.'));
  };
  const letter = (i: Invite) => mailto(i.email, t('Join {name}', { name: org.name }),
    t('Hello,\n\nOpen this link to join {name}. Sign in or create an account with {email}. It works for 14 days.\n\n{link}', { name: org.name, email: i.email, link: link(i.id) }));
  const expel = async (id: string, name: string) => {
    if (await confirm({ title: t('Remove {name}?', { name }), text: t('They lose access as soon as their device is online. What they wrote stays.'), yes: t('Remove'), danger: true })) report(deleteDoc(orgDoc('members', id)));
  };
  return (
    <Panel title={t('Team')}>
      <ul className="list">
        {members.map(m => <li key={m.id}><div className="grow">{m.name}{m.id === me.id && ` ${t('(you)')}`}<div className="small muted">{m.email}</div></div>
          {isOwner && m.role !== 'owner' ? <><select aria-label={t('What {name} can do', { name: m.name })} style={{ width: 'auto' }} value={m.role} onChange={e => report(updateDoc(orgDoc('members', m.id), { role: e.target.value }))}>
            <option value="staff">{t(ROLES.staff)}</option><option value="viewer">{t(ROLES.viewer)}</option></select>
            <button type="button" className="icon" aria-label={t('Remove {name}', { name: m.name })} onClick={() => void expel(m.id, m.name)}><Trash2 size={16} /></button></>
            : <span className="tag grey">{t(ROLES[m.role])}</span>}</li>)}
        {invites.map(i => <li key={i.id}><div className="grow">{i.email}<div className="small muted">{t('Invited, has not joined yet')}</div></div>
          <a className="btn" href={letter(i)}>{t('Email the link')}</a>
          <button type="button" className="btn" onClick={() => void navigator.clipboard.writeText(link(i.id)).then(() => toast(t('Link copied')), () => toast(t('The link could not be copied. Use Email the link.'), 'bad'))}>{t('Copy link')}</button>
          <button type="button" className="icon" aria-label={t('Withdraw the invitation to {email}', { email: i.email })} onClick={() => report(deleteDoc(orgDoc('invites', i.id)))}><Trash2 size={16} /></button></li>)}
      </ul>
      {isOwner && <form className="body row" style={{ borderTop: '1px solid var(--line)' }} onSubmit={e => { e.preventDefault(); invite(); }}>
        <input type="email" required placeholder={t('Email of a colleague')} aria-label={t('Email of a colleague')} style={{ flex: 1, minWidth: 200, width: 'auto' }} value={email} onChange={e => setEmail(e.target.value)} />
        <select aria-label={t('What they can do')} style={{ width: 'auto' }} value={role} onChange={e => setRole(e.target.value as Role)}><option value="staff">{t(ROLES.staff)}</option><option value="viewer">{t(ROLES.viewer)}</option></select>
        <button className="btn primary">{t('Invite')}</button></form>}
    </Panel>
  );
}

function Mine() {
  const { user, org, me, isOwner } = useSession();
  const [name, setName] = useState(me.name);
  const [busy, setBusy] = useState(false);
  const backup = async () => {
    setBusy(true);
    try {
      const all: Record<string, unknown> = { exportedAt: new Date().toISOString(), club: org };
      for (const c of COLLECTIONS) {
        all[c] = (await getDocs(collection(db, 'orgs', org.id, c))).docs.filter(d => !d.data().deleted).map(d => ({ id: d.id, ...d.data() }));
      }
      const text = JSON.stringify(all, (_, v) => (v && typeof v === 'object' && typeof v.seconds === 'number' && 'nanoseconds' in v ? new Date(v.seconds * 1000).toISOString() : v), 2);
      download(`chessclub-${today()}.json`, text, 'application/json');
    } catch { toast(t('The copy could not be made. Check the connection.'), 'bad'); } finally { setBusy(false); }
  };
  const leave = async () => {
    if (!await confirm({ title: t('Leave {name}?', { name: org.name }), text: t('You need a new invitation to come back.'), yes: t('Leave'), danger: true })) return;
    try {
      await deleteDoc(orgDoc('members', user.uid));
      await setDoc(doc(db, 'users', user.uid), { orgs: arrayRemove(org.id) }, { merge: true });
    } catch { toast(t('That did not work. Check the connection.'), 'bad'); }
  };
  return (
    <>
      <Panel title={t('You')}><div className="body stack">
        <form className="row" onSubmit={e => { e.preventDefault(); if (name.trim()) { report(updateDoc(orgDoc('members', user.uid), { name: name.trim() })); toast(t('Name saved')); } }}>
          <input aria-label={t('Your name')} required maxLength={120} style={{ flex: 1, minWidth: 200, width: 'auto' }} value={name} onChange={e => setName(e.target.value)} /><button className="btn">{t('Save name')}</button></form>
        {!isOwner && <div><button type="button" className="btn danger" onClick={() => void leave()}>{t('Leave {name}', { name: org.name })}</button></div>}
      </div></Panel>
      <Panel title={t('A copy of everything')}><div className="body stack">
        <p>{t('One file with every member, payment, expense, event and game. The free plan makes no backups, so keep one now and then.')}</p>
        <div><button type="button" className="btn" disabled={busy} onClick={() => void backup()}>{busy ? t('Gathering…') : t('Download a copy')}</button></div>
      </div></Panel>
    </>
  );
}
