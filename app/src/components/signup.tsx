'use client';
import { collection, doc, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Check, Copy, Download, Link2, Printer, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { confirm, Modal, Panel, toast } from './ui';
import { useSession } from './session';
import { byName } from './modules';
import { today } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { locale, t, tn } from '@/lib/i18n';
import { isLink, matchOf, newLink, publicEventOf, qr, signupUrl } from '@/lib/signup';
import { Changes, report, useRecords } from '@/lib/store';
import type { ClubEvent, SignupRequest } from '@/lib/types';

/*
 * The public sign-up page of an event (lib/signup.ts): the team makes its link, prints it as a QR code,
 * and adds those who sign up to the event. Members do not sign in: they type their name.
 */

/** A QR code that stays sharp at any size and in print. */
export function QrCode({ text, size = 220, label }: { text: string; size?: number | string; label: string }) {
  const code = useMemo(() => qr(text), [text]);
  return (
    <svg className="qr" role="img" aria-label={label} viewBox={`0 0 ${code.size} ${code.size}`} width={size} height={size} shapeRendering="crispEdges">
      <rect width={code.size} height={code.size} fill="#fff" /><path d={code.path} fill="#000" />
    </svg>
  );
}

/** Saves the QR code as a PNG, large enough to print: drawn from the modules, so it stays sharp. */
export function downloadQr(text: string, name: string) {
  const code = qr(text);
  const unit = Math.max(8, Math.ceil(1200 / code.size));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = code.size * unit;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000';
  for (const m of code.path.matchAll(/M(\d+) (\d+)/g)) g.fillRect(+m[1] * unit, +m[2] * unit, unit, unit);
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `QR ${name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'sign-up'}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

const publicDoc = (link: string) => doc(db, 'publicEvents', link);

/** Takes the page down with whatever is waiting on it. The event stays as it is. */
async function dropLink(e: ClubEvent, keepEvent = false) {
  if (!isLink(e.link)) return;
  const waiting = await getDocs(collection(db, 'publicEvents', e.link, 'requests')).catch(() => null);
  const c = new Changes();
  for (const r of waiting?.docs ?? []) c.eraseOutside(r.ref);
  c.eraseOutside(publicDoc(e.link));
  if (!keepEvent) c.update('events', e.id, { link: null });
  await c.commit();
}
/** When an event is deleted, its page goes too. */
export const dropLinkOf = (e: ClubEvent) => report(dropLink(e, true));

export function LinkDialog({ event, onClose }: { event: ClubEvent; onClose: () => void }) {
  const { org } = useSession();
  const [busy, setBusy] = useState(false);
  const link = isLink(event.link) ? event.link : null;
  const url = link ? signupUrl(link) : '';
  const make = async () => {
    setBusy(true);
    const fresh = newLink();
    const c = new Changes().update('events', event.id, { link: fresh }).setOutside(publicDoc(fresh), publicEventOf(org, { ...event, link: fresh }));
    try { await c.commit(); } catch { toast(t('It could not be saved. Check the connection and try again.'), 'bad'); }
    setBusy(false);
  };
  const stop = async () => {
    if (!event.link || !(await confirm({ title: t('Stop the sign-up link?'), text: t('The page and its QR code stop working, and sign-ups not yet added are lost. Who is already coming stays.'), yes: t('Stop the link'), danger: true }))) return;
    setBusy(true);
    try { await dropLink(event); } catch { toast(t('It could not be saved. Check the connection and try again.'), 'bad'); }
    setBusy(false);
  };
  const copy = () => navigator.clipboard.writeText(url).then(() => toast(t('Link copied')), () => toast(t('Copy it from the box.'), 'bad'));
  return (
    <Modal title={t('Sign-up link')} onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>{t('Close')}</button>}>
      {!link ? <>
        <p>{t('A page where members sign up for this event by themselves, with their name and phone. No account, no password.')}</p>
        <p className="small muted">{t('You see who signed up here, and add them to who is coming. Only those with the link find the page.')}</p>
        <div><button type="button" className="btn primary" disabled={busy} onClick={() => void make()}><Link2 size={16} aria-hidden />{t('Make the link')}</button></div>
      </> : <>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input readOnly value={url} aria-label={t('Sign-up link')} onFocus={e => e.target.select()} />
          <button type="button" className="btn" onClick={() => void copy()}><Copy size={16} aria-hidden />{t('Copy')}</button>
        </div>
        <div className="qrbox"><QrCode text={url} label={t('QR code of the sign-up link')} /></div>
        <p className="small muted">{t('Send the link to the members, or print the QR code for the notice board: they scan it with the phone’s camera.')}</p>
        <div className="row">
          <Link className="btn primary" href={`/poster?id=${event.id}`}><Printer size={16} aria-hidden />{t('Print the QR code')}</Link>
          <button type="button" className="btn" onClick={() => downloadQr(url, event.title)}><Download size={16} aria-hidden />{t('Download as PNG')}</button>
          <a className="btn" href={url} target="_blank" rel="noopener">{t('Open the page')}</a>
          <button type="button" className="btn danger" style={{ marginLeft: 'auto' }} disabled={busy} onClick={() => void stop()}>{t('Stop the link')}</button>
        </div>
      </>}
    </Modal>
  );
}

/** Those who signed up on the page, waiting for somebody of the team to add them. */
export function Requests({ event }: { event: ClubEvent }) {
  const players = useRecords('players').list;
  const [list, setList] = useState<SignupRequest[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({}); // request → member, '' none, 'new' a new guest
  const link = isLink(event.link) ? event.link : null;
  useEffect(() => {
    if (!link) return;
    return onSnapshot(query(collection(db, 'publicEvents', link, 'requests'), orderBy('at')),
      s => setList(s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<SignupRequest, 'id'>) }))), () => setList([]));
  }, [link]);
  const people = useMemo(() => players.filter(p => !p.guest || event.people?.includes(p.id)).sort(byName), [players, event.people]);
  if (!link || !list.length) return null;
  const choiceOf = (r: SignupRequest) => chosen[r.id] ?? matchOf(r, people) ?? '';
  const ready = list.filter(r => choiceOf(r));
  const add = (rs: SignupRequest[]) => {
    const c = new Changes();
    const coming = new Set((event.people ?? []).filter(Boolean));
    for (const r of rs) {
      const choice = choiceOf(r);
      const id = choice === 'new'
        ? c.create('players', { name: r.name.trim(), email: '', phone: r.phone.trim(), birthYear: null, guardian: '', joined: today(), active: false, planId: null, startRating: 1200, listed: false, notes: r.note.trim(), guest: true })
        : choice;
      if (!id) continue;
      coming.add(id);
      c.eraseOutside(doc(db, 'publicEvents', link, 'requests', r.id));
    }
    c.update('events', event.id, { people: [...coming] });
    c.save();
    toast(tn(rs.length, 'One person added', '{n} people added'));
  };
  const dismiss = (r: SignupRequest) => { report(new Changes().eraseOutside(doc(db, 'publicEvents', link, 'requests', r.id)).commit()); };
  const when = (r: SignupRequest) => (r.at ? new Date(r.at.seconds * 1000).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  return (
    <div style={{ marginBottom: '1rem' }}><Panel title={t('Signed up on the page')} action={ready.length > 1 &&
      <button type="button" className="link small" onClick={() => add(ready)}>{t('Add all {n} found', { n: ready.length })}</button>}>
      <ul className="list">{list.map(r => {
        const choice = choiceOf(r);
        return <li key={r.id} className="request">
          <div className="grow"><strong>{r.name}</strong>
            <div className="small muted">{[r.phone, when(r)].filter(Boolean).join(', ')}</div>
            {r.note && <div className="small">{r.note}</div>}</div>
          <select aria-label={t('Who is {name}?', { name: r.name })} value={choice} onChange={e => setChosen({ ...chosen, [r.id]: e.target.value })}>
            <option value="">{t('Choose the member…')}</option>
            <option value="new">{t('Not a member: add as a guest')}</option>
            {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" className="btn primary" disabled={!choice} onClick={() => add([r])}><Check size={16} aria-hidden />{t('Add')}</button>
          <button type="button" className="icon" aria-label={t('Dismiss {name}', { name: r.name })} onClick={() => dismiss(r)}><X size={16} /></button>
        </li>;
      })}</ul>
    </Panel></div>
  );
}
