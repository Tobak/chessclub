'use client';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { LangSwitch } from '@/components/lang';
import { Field, Panel } from '@/components/ui';
import { fullDate } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { iconOf, type Kind } from '@/lib/kinds';
import { money } from '@/lib/money';
import { isLink } from '@/lib/signup';
import type { PublicEvent } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

/**
 * The page a member opens from an event's link or QR code (lib/signup.ts), without signing in. It reads one
 * document, and leaves a request that the club's team adds to the event. Nothing of anybody else shows.
 */
export default function SignupPage() {
  useLang();
  return <Suspense><Signup /></Suspense>;
}
const kept = (link: string): string[] => { try { return JSON.parse(localStorage.getItem(`signup:${link}`) ?? '[]'); } catch { return []; } };

function Signup() {
  const link = useSearchParams().get('k') ?? '';
  const [event, setEvent] = useState<PublicEvent | null | undefined>();
  const [done, setDone] = useState<string[]>([]); // who signed up from this device
  const [form, setForm] = useState({ name: '', phone: '', note: '', trap: '' });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isLink(link)) { setEvent(null); return; }
    setDone(kept(link));
    getDoc(doc(db, 'publicEvents', link)).then(s => setEvent((s.data() as PublicEvent) ?? null), () => setEvent(null));
  }, [link]);
  if (event === undefined) return <p className="public muted">{t('Loading…')}</p>;
  if (!event) return <div className="public"><div className="head"><h1>{t('Sign up')}</h1><LangSwitch /></div><p>{t('This page is not available. Ask the club for a new link.')}</p></div>;
  const left = event.places ? Math.max(0, event.places - event.taken) : null;
  const send = async () => {
    if (form.trap) return; // filled in by a robot, never by a person: the field is out of sight
    setBusy(true);
    setFailed(false);
    try {
      await addDoc(collection(db, 'publicEvents', link, 'requests'), { name: form.name.trim(), phone: form.phone.trim(), note: form.note.trim(), at: serverTimestamp() });
      const names = [...done, form.name.trim()];
      localStorage.setItem(`signup:${link}`, JSON.stringify(names));
      setDone(names);
      setForm({ name: '', phone: '', note: '', trap: '' });
    } catch { setFailed(true); }
    setBusy(false);
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="public signup">
      <div className="head"><p className="poster-club"><img src={iconOf({ kind: event.kind as Kind })} width={36} height={36} alt="" />{event.club}</p><LangSwitch /></div>
      <h1>{event.title}</h1>
      <p className="muted">{[fullDate(event.date), event.time, event.place, event.fee > 0 && t('entry {sum}', { sum: money(event.fee, event.currency) })].filter(Boolean).join(', ')}</p>
      {left !== null && event.open && <p className="small muted">{left === 1 ? t('One place left') : t('{n} places left', { n: left })}</p>}
      {done.length > 0 && <p className="note ok" role="status">{t('Signed up: {names}. The club will add you to who is coming.', { names: done.join(', ') })}</p>}
      {!event.open ? <p className="note">{left === 0 ? t('All places are taken. Ask the club if one becomes free.') : t('Sign-ups for this event are closed.')}</p>
        : <Panel title={done.length ? t('Sign up somebody else') : t('Sign up')}>
          <form className="body stack" onSubmit={e => { e.preventDefault(); void send(); }}>
            <Field label={t('Your name')}><input required maxLength={120} autoComplete="name" value={form.name} onChange={set('name')} /></Field>
            <Field label={t('Phone')}><input type="tel" maxLength={40} autoComplete="tel" value={form.phone} onChange={set('phone')} /></Field>
            <Field label={t('Note, such as for a child: their parent')}><input maxLength={300} value={form.note} onChange={set('note')} /></Field>
            <label className="trap" aria-hidden>Website <input tabIndex={-1} autoComplete="off" value={form.trap} onChange={set('trap')} /></label>
            <p className="small muted">{t('Only the club’s team sees your name and phone.')}</p>
            {failed && <p className="note err" role="alert">{t('It was not sent. Check the connection and try again.')}</p>}
            <div><button className="btn primary" disabled={busy}>{busy ? t('Sending…') : t('Sign up')}</button></div>
          </form>
        </Panel>}
    </div>
  );
}
