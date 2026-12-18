'use client';
import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithCustomToken, signInWithEmailAndPassword, signOut, updateProfile, type User } from 'firebase/auth';
import { arrayRemove, clearIndexedDbPersistence, collection, doc, getDoc, onSnapshot, setDoc, terminate, waitForPendingWrites, writeBatch } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth, db, isLocal } from '@/lib/firebase';
import { forgetMarks, newId, openOrg } from '@/lib/store';
import { DEFAULT_ORG, type Member, type Org } from '@/lib/types';
import { iconOf, KIND_IDS, KINDS, kindOf, startOf, type Kind, type Module } from '@/lib/kinds';
import { LangSwitch } from './lang';
import { confirm, ConfirmHost, Field, toast, Toasts } from './ui';
import { t, useLang, type Key } from '@/lib/i18n';

interface Session { user: User; org: Org; me: Member; members: Member[]; canEdit: boolean; isOwner: boolean }
const Ctx = createContext<Session | null>(null);
export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside the signed-in app');
  return s;
}

export async function leaveApp(to = '/'): Promise<void> {
  const sent = await Promise.race([
    waitForPendingWrites(db).then(() => true, () => true),
    new Promise<boolean>(r => setTimeout(() => r(false), 2500)),
  ]);
  if (!sent && !await confirm({
    title: t('Sign out and lose unsent changes?'), danger: true, yes: t('Sign out anyway'),
    text: t('Some changes made offline have not reached the server yet. Signing out removes them from this device.'),
  })) return;
  await signOut(auth);
  forgetMarks();
  // The members' details leave the device too. (Refused while another tab is open on the app.)
  await terminate(db).then(() => clearIndexedDbPersistence(db)).catch(() => undefined);
  location.assign(to);
}

const SAYS: Record<string, Key> = {
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/user-not-found': 'That email and password do not match an account.',
  'auth/wrong-password': 'That email and password do not match an account.',
  'auth/email-already-in-use': 'There is already an account with that email. Sign in instead.',
  'auth/weak-password': 'Choose a password of at least 8 characters.',
  'auth/invalid-email': 'That does not look like an email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Signing in needs the internet.',
};

export function useUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>();
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

/** Online, accounts are only for people who were invited (the invitation page sets `canCreate`). On the emulators anybody can make one. */
export function SignIn({ intro, canCreate = isLocal }: { intro?: string; canCreate?: boolean }) {
  const lang = useLang();
  useEffect(() => { auth.languageCode = lang; }, [lang]); // the password letter
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      setError(t(SAYS[code] ?? 'Signing in did not work. Try again.'));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => run(async () => {
    if (mode === 'in') return signInWithEmailAndPassword(auth, email, password);
    if (password.length < 8) throw { code: 'auth/weak-password' };
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: name.trim() });
  });
  const forgot = () => {
    if (!email) return setError(t('Type your email first, then press this again.'));
    void run(async () => {
      await sendPasswordResetEmail(auth, email).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
      toast(t('If that address has an account, a reset link is on its way. If it does not arrive, check the spam folder.'));
    });
  };
  return (
    <div className="door">
      <LangSwitch />
      <div className="door-card stack">
        <div><h1>{t('Club manager')}</h1><p className="muted">{intro ?? t('Members, fees, money, equipment and events in one place.')}</p></div>
        <form className="stack" onSubmit={e => { e.preventDefault(); void submit(); }}>
          {mode === 'up' && <Field label={t('Your name')}><input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></Field>}
          <Field label={t('Email')}><input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <Field label={t('Password')}><input type="password" required autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} /></Field>
          {error && <p className="note err" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>{mode === 'in' ? t('Sign in') : t('Create account')}</button>
        </form>
        <div className="row small">
          {canCreate && <button type="button" className="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(''); }}>
            {mode === 'in' ? t('Create an account') : t('I already have an account')}</button>}
          {mode === 'in' && <button type="button" className="link" style={{ marginLeft: 'auto' }} onClick={forgot}>{t('Forgot password')}</button>}
        </div>
      </div>
      <Toasts />
    </div>
  );
}

/** What the administrator let a founder start: founders/{uid}, made in the admin panel. */
interface Founder { kind?: Kind; modules?: Module[] }

/** Signed in, with no club. Only those let in by hand may start one, of the kind they were let in with (see firestore.rules). */
function NoClub({ user }: { user: User }) {
  // Local emulators let anybody start any kind of club.
  const [founder, setFounder] = useState<Founder | null | undefined>(isLocal ? {} : undefined);
  useEffect(() => {
    if (!isLocal) void getDoc(doc(db, 'founders', user.uid)).then(s => setFounder(s.exists() ? (s.data() as Founder) : null), () => setFounder(null));
  }, [user.uid]);
  if (founder === undefined) return <p role="status">{t('Opening…')}</p>;
  if (!founder) return <h1>{t('This account has no club')}</h1>;
  return <>
    <div><h1>{t('Name your club')}</h1><p className="muted">{t('It appears on receipts and on the public page. You can change it later.')}</p></div>
    <NewClub user={user} founder={founder} />
  </>;
}

function NewClub({ user, founder }: { user: User; founder: Founder }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>(kindOf(founder));
  const [currency, setCurrency] = useState('EUR');
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      const id = newId();
      const b = writeBatch(db);
      const modules = isLocal || !founder.modules ? {} : { modules: founder.modules };
      b.set(doc(db, 'orgs', id), { ...DEFAULT_ORG, ...startOf(kind), ...modules, name: name.trim(), currency: currency.toUpperCase(), ownerId: user.uid });
      b.set(doc(db, 'orgs', id, 'members', user.uid), { name: user.displayName || user.email || t('Owner'), email: user.email ?? '', role: 'owner' });
      await b.commit();
      // After, not with: the app starts reading the club the moment this is written.
      await setDoc(doc(db, 'users', user.uid), { orgs: [id], current: id });
    } catch {
      toast(t('The club could not be created. Check the connection and try again.'), 'bad');
      setBusy(false);
    }
  };
  return (
    <form className="stack" onSubmit={e => { e.preventDefault(); void start(); }}>
      {isLocal
        ? <Field label={t('Kind of club')}><select value={kind} onChange={e => setKind(e.target.value as Kind)}>
          {KIND_IDS.map(k => <option key={k} value={k}>{t(KINDS[k].name)}</option>)}</select></Field>
        : <p className="row"><img src={iconOf({ kind })} width={32} height={32} alt="" style={{ borderRadius: 6 }} /><strong>{t(KINDS[kind].name)}</strong></p>}
      <Field label={t('Club name')}><input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></Field>
      <Field label={t('Currency')}><input required pattern="[A-Za-z]{3}" maxLength={3} title={t('Three letters, such as EUR')} value={currency} onChange={e => setCurrency(e.target.value)} /></Field>
      <button className="btn primary" disabled={busy}>{t('Create club')}</button>
    </form>
  );
}

const Wait = () => <div className="door"><p style={{ color: '#fff' }} role="status">{t('Opening…')}</p></div>;

/** The administrator logs in as a user: the admin panel (../admin) opens the app with a pass that only it can make. */
function Enter({ pass, user, done }: { pass: string; user: User | null; done: () => void }) {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const enter = async () => {
    setBusy(true);
    // Somebody is signed in: they leave first, with their club's records, and the page starts again without them.
    if (user) { await leaveApp(`/?enter#enter=${pass}`); setBusy(false); return; }
    try { await signInWithCustomToken(auth, pass); done(); } catch { setFailed(true); setBusy(false); }
  };
  return (
    <div className="door"><LangSwitch /><div className="door-card stack">
      <h1>{t('Log in as another user')}</h1>
      {failed ? <p className="note err" role="alert">{t('This link no longer works. Open it again from the admin panel.')}</p>
        : <p>{user ? t('{email} will be signed out of this browser first.', { email: user.email ?? '' }) : t('You will see this user’s club, and what you change is changed for real.')}</p>}
      {!failed && <button type="button" className="btn primary" disabled={busy} onClick={() => void enter()}>{t('Continue')}</button>}
      <button type="button" className="btn" disabled={busy} onClick={done}>{t('Cancel')}</button>
    </div><ConfirmHost /></div>
  );
}

/** Says whose account this is, for as long as the administrator is in it. */
export function SupportNotice() {
  const { user } = useSession();
  const [on, setOn] = useState(false);
  useEffect(() => { void user.getIdTokenResult().then(r => setOn(r.claims.support === true), () => undefined); }, [user]);
  if (!on) return null;
  return <div className="note support" role="status"><span className="grow">{t('You are logged in as {email}. What you change is changed for real.', { email: user.email ?? '' })}</span>
    <button type="button" className="btn" onClick={() => void leaveApp()}>{t('Sign out')}</button></div>;
}

export function SessionGate({ children }: { children: ReactNode }) {
  useLang();
  const user = useUser();
  const [pass, setPass] = useState<string | null>();
  useEffect(() => {
    const found = /^#enter=(.+)$/.exec(location.hash)?.[1];
    if (found) history.replaceState(null, '', '/'); // out of the address and the history at once
    setPass(p => found ?? p ?? null);
  }, []);
  if (user === undefined || pass === undefined) return <Wait />;
  if (pass) return <Enter pass={pass} user={user} done={() => setPass(null)} />;
  return user ? <OrgGate key={user.uid} user={user}>{children}</OrgGate> : <SignIn />;
}

function OrgGate({ user, children }: { user: User; children: ReactNode }) {
  const [id, setId] = useState<string | null>(); // the one club of this account
  const [org, setOrg] = useState<Org | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const uid = user.uid;

  useEffect(() => onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, s => {
    const orgs = (s.data()?.orgs ?? []) as string[];
    // "Nothing there" from the cache only means it has not been asked for yet.
    if (!orgs.length && s.metadata.fromCache) return;
    const current = s.data()?.current as string;
    setId(orgs.includes(current) ? current : orgs[0] ?? null);
  }, () => toast(t('Your account could not be read. Reload the page.'), 'bad')), [uid]);

  useEffect(() => {
    if (!id) return;
    const lost = (e: { code?: string }) => {
      if (e.code !== 'permission-denied' || !auth.currentUser) return;
      toast(t('You no longer have access to that club.'), 'bad');
      void setDoc(doc(db, 'users', uid), { orgs: arrayRemove(id) }, { merge: true });
    };
    const a = onSnapshot(doc(db, 'orgs', id), s => { if (s.exists()) setOrg({ ...DEFAULT_ORG, ...s.data(), id } as Org); }, lost);
    const b = onSnapshot(collection(db, 'orgs', id, 'members'),
      s => setMembers(s.docs.map(d => ({ ...d.data(), id: d.id }) as Member)), () => undefined);
    return () => { a(); b(); setOrg(null); setMembers([]); };
  }, [id, uid]);

  const me = members.find(m => m.id === uid);
  const value = useMemo<Session | null>(() => (org && me ? {
    user, org, me, members, canEdit: me.role !== 'viewer', isOwner: me.role === 'owner',
  } : null), [user, org, me, members]);

  if (id === null) {
    return (
      <div className="door">
        <LangSwitch />
        <div className="door-card stack">
          <NoClub user={user} />
          <p className="small muted">{t('Joining a club that is already here? Open the invitation link they sent you, signed in as {email}.', { email: user.email ?? '' })}</p>
          <button type="button" className="link small" onClick={() => void leaveApp()}>{t('Sign out')}</button>
        </div>
        <ConfirmHost /><Toasts />
      </div>
    );
  }
  if (!value) return <><Wait /><Toasts /></>;
  openOrg(value.org.id);
  return <Ctx.Provider value={value} key={value.org.id}>{children}</Ctx.Provider>;
}
