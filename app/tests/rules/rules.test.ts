import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

let env: RulesTestEnvironment;
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8280').split(':');
const now = serverTimestamp;
const org = { name: 'Club', ownerId: 'olga', currency: 'EUR', details: '', dueDays: 14, plans: [] };
const player = { name: 'Ana', email: '', phone: '', birthYear: null, guardian: '', joined: '2026-01-01', active: true, planId: null, startRating: 1200, listed: false, notes: '' };
const charge = (by = 'sam') => ({ playerId: 'p', text: 'Fee', cents: 1500, date: '2026-01-01', due: '2026-01-15', planId: null, period: null, void: false, byId: by, byName: by });
const entry = (by = 'sam') => ({
  kind: 'out', cents: 2000, date: '2026-01-01', category: 'Rent', text: '', party: '', ref: '', purse: 'cash', playerId: null, paidBy: null as string | null, refundedOn: null, void: false, byId: by, byName: by,
});
const page = { name: 'Club', currency: 'EUR', enabled: true, intro: '', events: [], ranking: [] };
const stamped = (d: object) => ({ ...d, createdAt: now(), updatedAt: now() });
const as = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@x.test` }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-chessclub-rules',
    firestore: { host, port: Number(port), rules: readFileSync('../firebase/firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    const old = { updatedAt: Timestamp.now() };
    await setDoc(doc(db, 'orgs/o'), org);
    for (const [id, role] of [['olga', 'owner'], ['sam', 'staff'], ['vic', 'viewer']]) await setDoc(doc(db, `orgs/o/members/${id}`), { name: id, email: `${id}@x.test`, role });
    await setDoc(doc(db, 'orgs/o/players/p'), { ...player, ...old });
    await setDoc(doc(db, 'orgs/o/charges/c'), { ...charge(), ...old });
    await setDoc(doc(db, 'orgs/o/money/m'), { ...entry(), ...old });
    await setDoc(doc(db, 'orgs/o/money/own'), { ...entry(), paidBy: 'p', ...old });
    await setDoc(doc(db, 'publicClubs/o'), page);
    await setDoc(doc(db, 'publicClubs/off'), { ...page, enabled: false });
  });
});

describe('who sees what', () => {
  test('the team reads, strangers and visitors read nothing of the club', async () => {
    await assertSucceeds(getDocs(query(collection(as('vic'), 'orgs/o/money'), where('updatedAt', '>', new Timestamp(0, 0)))));
    for (const db of [as('eve'), anon()]) {
      for (const path of ['orgs/o', 'orgs/o/players/p', 'orgs/o/charges/c', 'orgs/o/money/m', 'orgs/o/members/olga']) await assertFails(getDoc(doc(db, path)));
      await assertFails(getDocs(collection(db, 'orgs/o/players')));
      await assertFails(getDocs(collection(db, 'publicClubs')));
    }
  });
  test('anybody opens the public page, while it is on', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'publicClubs/o')));
    await assertFails(getDoc(doc(anon(), 'publicClubs/off')));
  });
  test('staff refresh the public page; only the owner turns it on or off', async () => {
    const path = 'publicClubs/o';
    await assertSucceeds(updateDoc(doc(as('sam'), path), { ranking: [{ name: 'Ana', rating: 1200, games: 1 }] }));
    await assertSucceeds(updateDoc(doc(as('sam'), path), { tournaments: [] }));
    await assertFails(updateDoc(doc(as('sam'), path), { enabled: false }));
    await assertFails(updateDoc(doc(as('vic'), path), { ranking: [] }));
    await assertFails(updateDoc(doc(as('sam'), path), { money: 1 }));
    await assertSucceeds(updateDoc(doc(as('olga'), path), { enabled: false }));
  });
});

describe('records', () => {
  test('staff write, viewers and strangers do not', async () => {
    await assertSucceeds(setDoc(doc(as('sam'), 'orgs/o/players/n'), stamped(player)));
    await assertFails(setDoc(doc(as('vic'), 'orgs/o/players/n2'), stamped(player)));
    await assertFails(setDoc(doc(as('eve'), 'orgs/o/players/n3'), stamped(player)));
  });
  test('updatedAt must be stamped, and deleting leaves an empty tombstone', async () => {
    const ref = doc(as('sam'), 'orgs/o/players/p');
    await assertFails(updateDoc(ref, { name: 'B' }));
    await assertSucceeds(updateDoc(ref, { name: 'B', updatedAt: now() }));
    await assertFails(deleteDoc(ref));
    await assertSucceeds(setDoc(ref, { deleted: true, updatedAt: now() }));
  });
  test('equipment, events and games', async () => {
    const db = as('sam');
    const item = { name: 'Clock', kind: 'Clock', qty: 2, place: '', condition: 'Good', boughtOn: null, entryId: null, lentTo: null, lentOn: null, notes: '' };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/items/i'), stamped(item)));
    await assertFails(setDoc(doc(db, 'orgs/o/items/j'), stamped({ ...item, qty: -1 })));
    await assertSucceeds(setDoc(doc(db, 'orgs/o/items/k'), stamped({ ...item, loans: [{ to: 'p', qty: 1, on: '2026-01-01' }] })));
    await assertFails(setDoc(doc(db, 'orgs/o/items/l'), stamped({ ...item, loans: 'p' })));
    await assertSucceeds(setDoc(doc(db, 'orgs/o/events/e'), stamped({ title: 'Night', kind: 'Club night', date: '2026-01-01', time: '', place: '', fee: 0, open: true, notes: '' })));
    const game = { whiteId: 'p', blackId: 'q', result: '1-0', date: '2026-01-01', eventId: null, rated: true };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/games/g'), stamped(game)));
    await assertFails(setDoc(doc(db, 'orgs/o/games/h'), stamped({ ...game, blackId: 'p' })));
    await assertFails(setDoc(doc(db, 'orgs/o/anything/x'), stamped(item)));
    const tournament = { system: 'swiss', rounds: 5, rated: true, players: [{ id: 'p', rating: 1200, out: false }], pairings: [] };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/tournaments/e'), stamped(tournament)));
    await assertFails(setDoc(doc(db, 'orgs/o/tournaments/f'), stamped({ ...tournament, system: 'knockout' })));
    await assertFails(setDoc(doc(as('vic'), 'orgs/o/tournaments/f'), stamped(tournament)));
    await assertFails(getDoc(doc(anon(), 'orgs/o/tournaments/e')));
    const forfeit = { whiteId: 'a', blackId: 'b', result: '0-0', date: '2026-12-17', rated: false, eventId: 'e', forfeit: true, round: 1 };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/games/g1'), stamped(forfeit)));
    await assertFails(setDoc(doc(db, 'orgs/o/games/g2'), stamped({ ...forfeit, forfeit: false }))); // nobody loses both points at the board
    await assertFails(setDoc(doc(db, 'orgs/o/games/g3'), stamped({ ...forfeit, eventId: null }))); // a round belongs to an event
    await assertFails(setDoc(doc(db, 'orgs/o/games/g4'), stamped({ ...forfeit, round: 0 })));
  });
});

describe('the sign-up page of an event', () => {
  const LINK = 'abcdefghijklmnopqrstuvwx', OTHER = 'zyxwvutsrqponmlkjihgfedc';
  const shown = { orgId: 'o', eventId: 'e', club: 'Club', kind: 'hiking', title: 'Trip', date: '2026-05-10', time: '', place: '', fee: 0, currency: 'EUR', places: 10, taken: 2, open: true };
  const ev = { title: 'Trip', kind: 'Hike', date: '2026-05-10', time: '', place: '', fee: 0, open: false, notes: '' };
  const signup = { name: 'Ana', phone: '690', note: '', at: now() };
  /** The team makes the link: the event and its page in one write. */
  const make = (who: string, link: string, page: object = shown) => {
    const db = as(who), b = writeBatch(db);
    b.set(doc(db, 'orgs/o/events/e'), stamped({ ...ev, link }));
    b.set(doc(db, `publicEvents/${link}`), page);
    return b.commit();
  };
  test('the team makes it with the event; nobody else, and never for another link', async () => {
    await assertFails(make('vic', LINK));
    await assertFails(make('eve', LINK));
    await assertFails(make('sam', LINK, { ...shown, extra: 1 }));
    await assertSucceeds(make('sam', LINK));
    await assertFails(setDoc(doc(as('sam'), `publicEvents/${OTHER}`), shown)); // the event has another link
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/events/e2'), stamped({ ...ev, link: 'short' })));
    await assertSucceeds(updateDoc(doc(as('sam'), `publicEvents/${LINK}`), { taken: 3 }));
    await assertFails(updateDoc(doc(as('sam'), `publicEvents/${LINK}`), { orgId: 'x' }));
    await assertFails(updateDoc(doc(as('eve'), `publicEvents/${LINK}`), { taken: 4 }));
  });
  test('anybody with the link reads it and signs up while it is open; only the team sees who', async () => {
    await assertSucceeds(make('sam', LINK));
    await assertSucceeds(getDoc(doc(anon(), `publicEvents/${LINK}`)));
    await assertFails(getDocs(collection(anon(), 'publicEvents')));
    const requests = (db = anon()) => collection(db, `publicEvents/${LINK}/requests`);
    await assertSucceeds(addDoc(requests(), signup));
    await assertFails(addDoc(requests(), { ...signup, name: '' }));
    await assertFails(addDoc(requests(), { ...signup, email: 'a@x.test' }));
    await assertFails(addDoc(requests(), { ...signup, at: Timestamp.now() }));
    await assertFails(addDoc(collection(anon(), `publicEvents/${OTHER}/requests`), signup)); // no such page
    await assertFails(getDocs(requests()));
    await assertFails(getDocs(requests(as('eve'))));
    const got = await assertSucceeds(getDocs(requests(as('sam'))));
    await assertFails(deleteDoc(doc(anon(), `publicEvents/${LINK}/requests/${got.docs[0].id}`)));
    await assertSucceeds(deleteDoc(doc(as('sam'), `publicEvents/${LINK}/requests/${got.docs[0].id}`)));
    await assertSucceeds(updateDoc(doc(as('sam'), `publicEvents/${LINK}`), { open: false }));
    await assertFails(addDoc(requests(), signup)); // full, or past
    await assertFails(deleteDoc(doc(as('vic'), `publicEvents/${LINK}`)));
    await assertSucceeds(deleteDoc(doc(as('sam'), `publicEvents/${LINK}`)));
  });
});

describe('the modules of other kinds of club', () => {
  test('the owner sets groups and grades, never the kind or the modules; staff neither', async () => {
    await assertSucceeds(updateDoc(doc(as('olga'), 'orgs/o'), { groups: [{ id: 'g0', name: 'Kids' }], ranks: [{ id: 'r0', name: 'White' }] }));
    await assertSucceeds(updateDoc(doc(as('olga'), 'orgs/o'), { name: 'Renamed' })); // a club from before kinds stays as it is
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { kind: 'martial' }));
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { modules: ['games', 'grades'] }));
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { groups: 'Kids' }));
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o'), { groups: [] }));
    await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'orgs/o'), { kind: 'band', modules: ['attendance'] }));
    await assertSucceeds(updateDoc(doc(as('olga'), 'orgs/o'), { name: 'Choir' }));
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { kind: 'chess' }));
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { modules: ['attendance', 'signups'] }));
  });
  test('on the live project a club is of the kind its founder was let in with', async () => {
    // Away from the emulators' demo- projects: the token says so.
    const live = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@x.test`, aud: 'chessclub-live' } as never).firestore();
    await env.withSecurityRulesDisabled(async c => {
      await setDoc(doc(c.firestore(), 'founders/fay'), { kind: 'cultural' });
      await setDoc(doc(c.firestore(), 'founders/gus'), {});
      await setDoc(doc(c.firestore(), 'founders/hal'), { kind: 'martial', modules: ['grades'] });
    });
    const found = (uid: string, id: string, extra: object) => {
      const db = live(uid), b = writeBatch(db);
      b.set(doc(db, `orgs/${id}`), { ...org, ownerId: uid, ...extra });
      b.set(doc(db, `orgs/${id}/members/${uid}`), { name: uid, email: '', role: 'owner' });
      return b.commit();
    };
    await assertFails(found('fay', 'f1', { kind: 'martial' }));
    await assertFails(found('fay', 'f2', {}));
    await assertFails(found('fay', 'f3', { kind: 'cultural', modules: ['games'] }));
    await assertSucceeds(found('fay', 'f4', { kind: 'cultural' }));
    await assertFails(found('gus', 'g1', { kind: 'band' }));
    await assertSucceeds(found('gus', 'g2', {}));
    await assertFails(found('hal', 'h1', { kind: 'martial' }));
    await assertSucceeds(found('hal', 'h2', { kind: 'martial', modules: ['grades'] }));
    await assertFails(found('ian', 'i1', {})); // not let in at all
  });
  test('grades, attendance, groups of a member, sizes and sign-ups', async () => {
    const db = as('sam');
    const grade = { playerId: 'p', rank: 'r1', date: '2026-03-01', note: '' };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/grades/a'), stamped(grade)));
    await assertFails(setDoc(doc(db, 'orgs/o/grades/b'), stamped({ ...grade, date: 'March' })));
    await assertFails(setDoc(doc(db, 'orgs/o/grades/c'), stamped({ ...grade, rank: '' })));
    await assertFails(setDoc(doc(as('vic'), 'orgs/o/grades/d'), stamped(grade)));
    const session = { groupId: 'g0', date: '2026-03-01', present: ['p'], note: '' };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/attendance/g0_2026-03-01'), stamped(session)));
    await assertFails(setDoc(doc(db, 'orgs/o/attendance/x'), stamped({ ...session, present: 'p' })));
    await assertFails(getDoc(doc(anon(), 'orgs/o/attendance/g0_2026-03-01')));
    await assertSucceeds(updateDoc(doc(db, 'orgs/o/players/p'), { groups: ['g0'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db, 'orgs/o/players/p'), { groups: 'g0', updatedAt: now() }));
    const item = { name: 'Costume', kind: 'Costume', qty: 1, place: '', condition: 'Good', boughtOn: null, entryId: null, lentTo: null, lentOn: null, notes: '' };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/items/i'), stamped({ ...item, size: 'M' })));
    await assertFails(setDoc(doc(db, 'orgs/o/items/j'), stamped({ ...item, size: 3 })));
    const trip = { title: 'Olympus', kind: 'Hike', date: '2026-05-01', time: '', place: '', fee: 1500, open: true, notes: '', people: ['p'], places: 20 };
    await assertSucceeds(setDoc(doc(db, 'orgs/o/events/t'), stamped(trip)));
    await assertFails(setDoc(doc(db, 'orgs/o/events/u'), stamped({ ...trip, places: -1 })));
  });
  test('staff may say whether the public page shows a ranking', async () => {
    await assertSucceeds(updateDoc(doc(as('sam'), 'publicClubs/o'), { ranked: false }));
    await assertFails(updateDoc(doc(as('sam'), 'publicClubs/o'), { ranked: 'no' }));
  });
});

describe('the books', () => {
  test('entered under your own name, in whole cents above zero', async () => {
    const db = as('sam');
    await assertSucceeds(setDoc(doc(db, 'orgs/o/money/a'), stamped(entry())));
    await assertSucceeds(setDoc(doc(db, 'orgs/o/charges/a'), stamped(charge())));
    await assertFails(setDoc(doc(db, 'orgs/o/money/b'), stamped(entry('olga'))));
    for (const cents of [0, -5, 10.5, '10']) await assertFails(setDoc(doc(db, 'orgs/o/money/b'), stamped({ ...entry(), cents })));
    await assertFails(setDoc(doc(db, 'orgs/o/money/b'), stamped({ ...entry(), kind: 'in', paidBy: 'p' })));
    await assertFails(setDoc(doc(as('vic'), 'orgs/o/money/b'), stamped(entry('vic'))));
  });
  test('nobody changes or deletes what was entered, not even the owner', async () => {
    for (const who of ['sam', 'olga']) for (const path of ['orgs/o/money/m', 'orgs/o/charges/c']) {
      const ref = doc(as(who), path);
      await assertFails(updateDoc(ref, { cents: 1, updatedAt: now() }));
      await assertFails(setDoc(ref, { deleted: true, updatedAt: now() }));
      await assertFails(deleteDoc(ref));
    }
  });
  test('the same fee cannot be charged twice: the second write is a change', async () => {
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/charges/c'), stamped(charge())));
  });
  test('cancelled once, with a reason and a name, and for good', async () => {
    const ref = doc(as('sam'), 'orgs/o/money/m');
    const off = { void: true, voidReason: 'Twice', voidBy: 'Sam', voidById: 'sam', updatedAt: now() };
    await assertFails(updateDoc(ref, { ...off, voidReason: '' }));
    await assertFails(updateDoc(ref, { ...off, voidById: 'olga' }));
    await assertFails(updateDoc(ref, { ...off, cents: 1 }));
    await assertSucceeds(updateDoc(ref, off));
    await assertFails(updateDoc(ref, { void: false, updatedAt: now() }));
  });
  test('only what a member paid for can be marked as paid back', async () => {
    await assertSucceeds(updateDoc(doc(as('sam'), 'orgs/o/money/own'), { refundedOn: '2026-02-01', updatedAt: now() }));
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o/money/m'), { refundedOn: '2026-02-01', updatedAt: now() }));
    await assertFails(updateDoc(doc(as('vic'), 'orgs/o/money/own'), { refundedOn: null, updatedAt: now() }));
  });
  test('a fee for 400 members goes through at once', async () => {
    const db = as('sam');
    const b = writeBatch(db);
    for (let i = 0; i < 400; i++) b.set(doc(db, `orgs/o/charges/i${i}`), stamped(charge()));
    await assertSucceeds(b.commit());
  });
});

describe('starting and joining a club', () => {
  test('a new club comes with its owner, and nobody lets themselves into another', async () => {
    const db = as('nina');
    const b = writeBatch(db);
    b.set(doc(db, 'orgs/n'), { ...org, ownerId: 'nina' });
    b.set(doc(db, 'orgs/n/members/nina'), { name: 'Nina', email: 'nina@x.test', role: 'owner' });
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(db, 'orgs/o/members/nina'), { name: 'Nina', email: 'nina@x.test', role: 'staff' }));
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o'), { name: 'Mine' }));
  });
  test('an invitation works once, for the address it was sent to', async () => {
    await assertSucceeds(setDoc(doc(as('olga'), 'orgs/o/invites/i'), { email: 'nina@x.test', role: 'staff', orgName: 'Club', usedBy: null, createdAt: now() }));
    const join = (uid: string) => {
      const db = as(uid);
      const b = writeBatch(db);
      b.update(doc(db, 'orgs/o/invites/i'), { usedBy: uid });
      b.set(doc(db, `orgs/o/members/${uid}`), { name: uid, email: `${uid}@x.test`, role: 'staff', inviteId: 'i' });
      return b.commit();
    };
    await assertFails(join('eve'));
    await assertSucceeds(join('nina'));
    await assertFails(join('nina'));
  });
});

describe('the forum between clubs', () => {
  // o: a chess club from before kinds (olga, sam, vic). p: another chess club (pia, staff). h: a hiking club (hal).
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async c => {
      const db = c.firestore();
      await setDoc(doc(db, 'orgs/p'), { ...org, name: 'Other club', ownerId: 'x', kind: 'chess' });
      await setDoc(doc(db, 'orgs/p/members/pia'), { name: 'pia', email: 'pia@x.test', role: 'staff' });
      await setDoc(doc(db, 'orgs/h'), { ...org, name: 'Hikers', ownerId: 'hal', kind: 'hiking' });
      await setDoc(doc(db, 'orgs/h/members/hal'), { name: 'hal', email: 'hal@x.test', role: 'owner' });
      for (const [uid, club] of [['olga', 'o'], ['sam', 'o'], ['vic', 'o'], ['pia', 'p'], ['hal', 'h']]) await setDoc(doc(db, `users/${uid}`), { orgs: [club], current: club });
    });
  });
  const topic = (by = 'sam', orgId = 'o', club = 'Club') =>
    ({ title: 'Team match?', text: 'Anyone free in March?', orgId, club, by, byId: by, at: now(), lastAt: now(), replies: 0, lastPostId: null, editedAt: null });
  const start = (who = 'sam', data: object = topic()) => setDoc(doc(as(who), 'forums/chess/topics/t'), data);
  /** A reply and the topic's count, in one write, as the app sends them. */
  const answer = (who: string, orgId: string, club: string, id = 'r1', topicChange: object = { replies: increment(1), lastAt: now(), lastPostId: id }) => {
    const db = as(who), b = writeBatch(db);
    b.set(doc(db, `forums/chess/topics/t/posts/${id}`), { text: 'We are!', orgId, club, by: who, byId: who, at: now(), editedAt: null });
    b.update(doc(db, 'forums/chess/topics/t'), topicChange);
    return b.commit();
  };
  /** What the app writes to the log: the stored words as they are, read without rules. */
  const before = async (path: string) => {
    let was: Record<string, unknown> = {};
    await env.withSecurityRulesDisabled(async c => { was = (await getDoc(doc(c.firestore(), path))).data() ?? {}; });
    return was;
  };
  const logged = async () => {
    let list: unknown[][] = [];
    await env.withSecurityRulesDisabled(async c => { list = (await getDocs(collection(c.firestore(), 'forums/chess/log'))).docs.map(d => [d.id, d.data().action, d.data().text]); });
    return list.sort();
  };
  const entry = (was: Record<string, unknown>, action: string, post: string | null, change: object = {}) => ({
    action, topic: 't', post, title: was.title ?? null, text: was.text, orgId: was.orgId, club: was.club, by: was.by, byId: was.byId, written: was.at, at: now(), ...change,
  });
  /** An edit as the app sends it: the old words to the log, the new ones in place. */
  const edit = async (who: string, path: string, change: object, logChange: object = {}, log = true, id = 'e1') => {
    const db = as(who), b = writeBatch(db), post = path.split('/posts/')[1] ?? null;
    if (log) b.set(doc(db, `forums/chess/log/${id}`), entry(await before(path), 'edit', post, logChange));
    b.update(doc(db, path), { ...change, editedAt: now(), ...(log && { logId: id }) });
    return b.commit();
  };
  const unstart = async (who: string, logChange: object = {}, log = true) => {
    const db = as(who), b = writeBatch(db);
    if (log) b.set(doc(db, 'forums/chess/log/gone-t'), entry(await before('forums/chess/topics/t'), 'delete', null, logChange));
    b.delete(doc(db, 'forums/chess/topics/t'));
    return b.commit();
  };
  const unanswer = async (who: string, id = 'r1', withTopic = true) => {
    const db = as(who), b = writeBatch(db);
    b.set(doc(db, `forums/chess/log/gone-t-${id}`), entry(await before(`forums/chess/topics/t/posts/${id}`), 'delete', id));
    b.delete(doc(db, `forums/chess/topics/t/posts/${id}`));
    if (withTopic) b.update(doc(db, 'forums/chess/topics/t'), { replies: increment(-1), goneId: id });
    return b.commit();
  };

  test('every club of the kind reads it, viewers too; other kinds and strangers do not', async () => {
    const topics = (who: string, kind = 'chess') => getDocs(collection(as(who), `forums/${kind}/topics`));
    for (const who of ['olga', 'vic', 'pia']) await assertSucceeds(topics(who));
    await assertSucceeds(topics('hal', 'hiking'));
    await assertFails(topics('hal'));
    await assertFails(topics('sam', 'hiking'));
    await assertFails(topics('eve'));
    await assertFails(getDocs(collection(anon(), 'forums/chess/topics')));
  });
  test('owners and staff start topics, as their own club and under their own name', async () => {
    await assertFails(start('vic', topic('vic')));
    await assertFails(start('hal', topic('hal', 'h', 'Hikers'))); // a hiking club, in the chess forum
    await assertFails(start('pia', topic('pia', 'o'))); // as somebody else's club
    await assertFails(start('sam', topic('sam', 'o', 'Another name')));
    await assertFails(start('sam', { ...topic(), by: 'olga' }));
    await assertFails(start('sam', { ...topic(), byId: 'olga' }));
    await assertFails(start('sam', { ...topic(), at: Timestamp.now() }));
    await assertFails(start('sam', { ...topic(), replies: 5 }));
    await assertFails(start('sam', { ...topic(), title: '' }));
    await assertFails(start('sam', { ...topic(), extra: 1 }));
    await assertSucceeds(start('sam'));
  });
  test('a reply goes with the topic’s count, and only one at a time', async () => {
    await assertSucceeds(start('sam'));
    await assertFails(setDoc(doc(as('pia'), 'forums/chess/topics/t/posts/r1'), { text: 'Hi', orgId: 'p', club: 'Other club', by: 'pia', byId: 'pia', at: now(), editedAt: null }));
    await assertFails(updateDoc(doc(as('pia'), 'forums/chess/topics/t'), { replies: increment(1), lastAt: now(), lastPostId: 'r9' })); // no such reply
    await assertFails(answer('pia', 'p', 'Other club', 'r1', { replies: increment(2), lastAt: now(), lastPostId: 'r1' }));
    await assertFails(answer('vic', 'o', 'Club'));
    await assertSucceeds(answer('pia', 'p', 'Other club'));
    await assertFails(answer('pia', 'p', 'Other club')); // the same reply again
    await assertSucceeds(answer('sam', 'o', 'Club', 'r2'));
  });
  test('authors change and delete their own words; a topic with replies stays', async () => {
    await assertSucceeds(start('sam'));
    await assertSucceeds(answer('pia', 'p', 'Other club'));
    await assertSucceeds(edit('sam', 'forums/chess/topics/t', { title: 'Team match in March' }));
    await assertFails(edit('pia', 'forums/chess/topics/t', { title: 'Mine now' }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { club: 'Renamed' }));
    await assertSucceeds(edit('pia', 'forums/chess/topics/t/posts/r1', { text: 'Yes, we are!' }, {}, true, 'e2'));
    await assertFails(edit('sam', 'forums/chess/topics/t/posts/r1', { text: 'No' }, {}, true, 'e3'));
    await assertFails(unstart('sam')); // pia's reply is in it
    await assertFails(unanswer('sam'));
    await assertFails(unanswer('pia', 'r1', false)); // the count would be wrong
    await assertSucceeds(unanswer('pia'));
    await assertFails(unstart('pia'));
    await assertSucceeds(unstart('sam'));
    expect(await logged()).toEqual([['e1', 'edit', 'Anyone free in March?'], ['e2', 'edit', 'We are!'], ['gone-t', 'delete', 'Anyone free in March?'], ['gone-t-r1', 'delete', 'Yes, we are!']]);
  });
  test('every edit and deletion leaves the words it replaced in the log, which nobody reads in the app', async () => {
    await assertSucceeds(start('sam'));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Changed quietly' }, {}, false));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Changed' }, { text: 'Something I never said' }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Changed' }, { action: 'delete' }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Changed' }, { byId: 'olga' }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Changed' }, { extra: 1 }));
    await assertSucceeds(edit('sam', 'forums/chess/topics/t', { text: 'Changed' }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Again' })); // the same entry twice
    await assertFails(setDoc(doc(as('sam'), 'forums/chess/log/e2'), entry(await before('forums/chess/topics/t'), 'edit', null))); // with no edit
    for (const who of ['sam', 'olga', 'pia']) await assertFails(getDocs(collection(as(who), 'forums/chess/log')));
    await assertFails(updateDoc(doc(as('sam'), 'forums/chess/log/e1'), { text: 'Tidied' }));
    await assertFails(deleteDoc(doc(as('sam'), 'forums/chess/log/e1')));
    await assertFails(unstart('sam', {}, false));
    await assertFails(unstart('sam', { text: 'Nothing' }));
    await assertSucceeds(unstart('sam'));
    expect(await logged()).toEqual([['e1', 'edit', 'Anyone free in March?'], ['gone-t', 'delete', 'Changed']]);
  });
  test('only the admin panel writes as the administrator; clubs reply to it', async () => {
    await assertFails(start('sam', { ...topic(), admin: true }));
    await assertFails(start('sam', { ...topic(), admin: false }));
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'forums/chess/topics/t'),
      { ...topic(), orgId: 'admin', club: 'Moderator', by: 'Moderator', byId: 'root', admin: true, at: Timestamp.now(), lastAt: Timestamp.now() }));
    await assertSucceeds(getDocs(collection(as('vic'), 'forums/chess/topics')));
    await assertSucceeds(answer('pia', 'p', 'Other club'));
    await assertFails(updateDoc(doc(as('pia'), 'forums/chess/topics/t'), { admin: false, replies: increment(1) }));
    await assertFails(edit('sam', 'forums/chess/topics/t', { text: 'Mine now' }));
    await assertFails(unstart('sam'));
  });
  test('a club the administrator blocked reads, and writes nothing', async () => {
    await assertSucceeds(start('sam'));
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'forumBlocks/p'), { at: Timestamp.now() }));
    await assertSucceeds(getDocs(collection(as('pia'), 'forums/chess/topics')));
    await assertSucceeds(getDoc(doc(as('pia'), 'forumBlocks/p')));
    await assertFails(getDoc(doc(as('sam'), 'forumBlocks/p')));
    await assertFails(setDoc(doc(as('pia'), 'forumBlocks/p'), {}));
    await assertFails(answer('pia', 'p', 'Other club'));
    await assertFails(setDoc(doc(as('pia'), 'forums/chess/topics/t2'), topic('pia', 'p', 'Other club')));
  });
});
