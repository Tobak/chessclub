// Fills a club in the LOCAL emulators with made-up members, money, equipment and games.
//   npm run seed                  the first account's club. With no account yet, it makes one:
//                                 demo@example.com, password chessclub
//   npm run seed -- --remove      takes the demo records out again, and nothing else
// Every record it writes has an id starting with "demo-". The people and addresses do not exist.
const PROJECT = 'demo-chessclub'; // a demo- project exists only on this computer
const AUTH = `http://127.0.0.1:${process.env.AUTH_PORT ?? 9299}`;
const DB = `http://127.0.0.1:${process.env.FIRESTORE_PORT ?? 8280}/v1`;
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const remove = process.argv.includes('--remove');

async function call(url, body) {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
  }).catch(() => { throw new Error('The emulators are not running. Start them with: cd ../firebase && npm start'); });
  if (r.status === 404) return null;
  const json = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(json));
  return json;
}
const pack = v => v === null || v === undefined ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : Array.isArray(v) ? { arrayValue: { values: v.map(pack) } }
  : typeof v === 'object' ? { mapValue: { fields: packAll(v) } } : { stringValue: v };
const packAll = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pack(v)]));
const unpack = v => 'mapValue' in v ? unpackAll(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(unpack)
  : 'integerValue' in v ? Number(v.integerValue) : Object.values(v)[0];
const unpackAll = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, unpack(v)]));
const read = async path => { const d = await call(`${DB}/${ROOT}/${path}`); return d && unpackAll(d.fields); };

// ── Whose ────────────────────────────────────────────────────────────────
const accountsOf = async () => ((await call(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, {})).userInfo ?? [])
  .sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
let [account] = await accountsOf();
if (!account) {
  await call(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, { email: 'demo@example.com', password: 'chessclub', displayName: 'Demo' });
  [account] = await accountsOf();
  console.log('Made an account: demo@example.com, password chessclub');
}
const uid = account.localId;
const writes = [];
const stamp = [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }];
const send = async () => { for (let i = 0; i < writes.length; i += 400) await call(`${DB}/${ROOT}:commit`, { writes: writes.slice(i, i + 400) }); writes.length = 0; };
let org = (await read(`users/${uid}`))?.current;
if (!org) {
  org = 'demoClub0123456789ab';
  const set = (path, data) => writes.push({ update: { name: `${ROOT}/${path}`, fields: packAll(data) } });
  // Every module is on, so that the guide can show them all. A chess school with levels is a real thing.
  set(`orgs/${org}`, { name: 'Σκακιστικός Όμιλος Δοκιμής', currency: 'EUR', details: 'Οδός Παραδείγματος 1', dueDays: 14, ownerId: uid, plans: [
    { id: 'adult', name: 'Ενήλικες', cents: 1500, every: 'month' }, { id: 'junior', name: 'Παιδιά', cents: 1000, every: 'month' }],
    kind: 'chess', modules: ['games', 'grades', 'attendance', 'signups'],
    groups: [{ id: 'kids', name: 'Παιδικό τμήμα' }, { id: 'adults', name: 'Τμήμα ενηλίκων' }],
    ranks: [1, 2, 3, 4, 5].map(n => ({ id: `lv${n}`, name: `Επίπεδο ${n}` })) });
  set(`orgs/${org}/members/${uid}`, { name: account.displayName || 'Demo', email: account.email, role: 'owner' });
  set(`users/${uid}`, { orgs: [org], current: org });
  await send();
}
const club = await read(`orgs/${org}`);
const me = await read(`orgs/${org}/members/${uid}`);
const LINK = 'demoSignupLinkBlitz00001'; // the demo event's sign-up page: publicEvents/{LINK}
// The forum the chess clubs share: topic ids and how many replies each has. The other clubs do not exist.
const FORUM = [['match', 3], ['swiss', 2], ['clocks', 0], ['welcome', 1]];
const COLLECTIONS = ['players', 'charges', 'money', 'items', 'events', 'games', 'tournaments', 'grades', 'attendance'];

if (remove) {
  let n = 0;
  for (const col of COLLECTIONS) for (let page = ''; page !== undefined;) {
    const r = await call(`${DB}/${ROOT}/orgs/${org}/${col}?pageSize=300&pageToken=${page}`);
    for (const d of r?.documents ?? []) if (d.name.split('/').pop().startsWith('demo-') && !d.fields?.deleted) {
      // An empty tombstone, as in the app, so that every device drops it.
      writes.push({ update: { name: d.name, fields: { deleted: { booleanValue: true } } }, updateTransforms: stamp }); n++;
    }
    page = r?.nextPageToken;
  }
  for (const id of ['demo-a', 'demo-b']) writes.push({ delete: `${ROOT}/publicEvents/${LINK}/requests/${id}` });
  for (const [t, replies] of FORUM) {
    for (let i = 0; i < replies; i++) writes.push({ delete: `${ROOT}/forums/chess/topics/demo-${t}/posts/demo-${t}-${i}` });
    writes.push({ delete: `${ROOT}/forums/chess/topics/demo-${t}` });
  }
  writes.push({ delete: `${ROOT}/publicEvents/${LINK}` });
  await send();
  console.log(`${n} demo records removed from "${club.name}".`);
  process.exit();
}

// ── What ─────────────────────────────────────────────────────────────────
const now = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date(); // SEED_NOW: the pictures of the guide are always of the same day
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = n => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
let order = 0;
const put = (col, id, data) => {
  writes.push({ update: { name: `${ROOT}/orgs/${org}/${col}/demo-${id}`, fields: packAll({ ...data, createdAt: new Date(now.getTime() - 1e6 + 1000 * order++) }) }, updateTransforms: stamp });
  return `demo-${id}`;
};
const by = { byId: uid, byName: me.name, void: false };
const [adult, junior] = [club.plans[0], club.plans[1] ?? club.plans[0]];
const people = [
  ['Ελένη Δήμου', 1980, 1650], ['Νίκος Αλεξίου', 1975, 1820], ['Μαρία Βέργου', 1992, 1430], ['Πέτρος Γαλάνης', 1968, 1540], ['Άννα Ζήση', 2014, 1100],
  ['Κώστας Ηλιού', 2013, 1180], ['Σοφία Καρρά', 1999, 1360], ['Γιώργος Λάμπρου', 1985, 1710], ['Δάφνη Μελά', 2015, 1000], ['Θάνος Νικολάου', 1990, 1490],
].map(([name, birthYear, startRating], i) => {
  const child = birthYear > now.getFullYear() - 18;
  const plan = child ? junior : adult;
  return { plan, child, name, phone: `690000000${i}`, rating: startRating, id: put('players', `p${i}`, {
    name, birthYear, startRating, email: `member${i + 1}@example.com`, phone: `690000000${i}`, guardian: child ? 'Γονέας, 6900000099' : '', joined: day(-400 + i * 20),
    active: true, planId: plan?.id ?? null, listed: !child, notes: '', groups: [child ? 'kids' : 'adults'] }) };
});
const entry = (id, data) => put('money', id, { text: '', party: '', ref: '', purse: 'cash', playerId: null, paidBy: null, refundedOn: null, ...by, ...data });
entry('open1', { kind: 'in', cents: 18000, date: day(-120), category: 'Opening balance' });
entry('open2', { kind: 'in', cents: 94000, date: day(-120), category: 'Opening balance', purse: 'bank' });
for (const back of [3, 2, 1]) {
  const of = d => ymd(new Date(now.getFullYear(), now.getMonth() - back, d));
  const period = of(1).slice(0, 7);
  people.forEach(({ id, plan }, i) => {
    if (!plan) return;
    put('charges', `${back}-${i}`, { playerId: id, text: `${plan.name} ${period}`, cents: plan.cents, date: of(1), due: of(15), planId: plan.id, period, ...by });
    // One owes two months, one paid half of the last, the others are up to date.
    if (i === 3 && back < 3) return;
    entry(`fee${back}-${i}`, { kind: 'in', cents: i === 6 && back === 1 ? Math.round(plan.cents / 2) : plan.cents, date: of(4 + i), category: 'Member fees', playerId: id, text: `${plan.name} ${period}`, purse: i % 3 ? 'cash' : 'bank' });
  });
  entry(`rent${back}`, { kind: 'out', cents: 9000, date: of(5), category: 'Rent', party: 'Δημοτικό κέντρο', purse: 'bank' });
}
entry('sponsor', { kind: 'in', cents: 15000, date: day(-40), category: 'Sponsorship', party: 'Βιβλιοπωλείο Παράδειγμα', purse: 'bank' });
const clocks = entry('clocks', { kind: 'out', cents: 17940, date: day(-35), category: 'Equipment', text: '6 × Ψηφιακό χρονόμετρο', party: 'Κατάστημα σκακιού', ref: 'A-1042', purse: 'bank' });
entry('prizes', { kind: 'out', cents: 4350, date: day(-6), category: 'Prizes', text: 'Κύπελλα', party: 'Κατάστημα επάθλων', paidBy: people[0].id });
entry('move', { kind: 'move', cents: 10000, date: day(-20), category: 'Transfer' });

const item = (id, data) => put('items', id, { place: 'Ντουλάπι Α', condition: 'Good', boughtOn: null, entryId: null, lentTo: null, lentOn: null, notes: '', ...data });
item('clocks', { name: 'Ψηφιακό χρονόμετρο', kind: 'Clock', qty: 6, boughtOn: day(-35), entryId: clocks, loans: [{ to: people[1].id, qty: 2, on: day(-5) }, { to: people[3].id, qty: 1, on: day(-3) }] });
item('boards', { name: 'Σκακιέρα βινυλίου', kind: 'Board', qty: 14 });
item('pieces', { name: 'Σετ πιόνια', kind: 'Pieces', qty: 12, condition: 'Worn', notes: 'Λείπει ένας μαύρος ίππος' });
item('book', { name: 'Βιβλίο φινάλε', kind: 'Book', qty: 1, place: '', lentTo: people[2].id, lentOn: day(-12) });

const event = (id, title, kind, n, fee = 0) => put('events', id, { title, kind, date: day(n), time: '19:00', place: 'Αίθουσα συλλόγου', fee, open: true, notes: '' });
const autumn = event('autumn', 'Εσωτερικό τουρνουά', 'Tournament', -14, 500);
event('night', 'Βραδιά σκακιού', 'Club night', 2);
event('lesson', 'Μάθημα για αρχάριους', 'Lesson', 5);
const blitz = { title: 'Τουρνουά blitz', kind: 'Tournament', date: day(16), time: '19:00', place: 'Αίθουσα συλλόγου', fee: 300, open: true, notes: '',
  places: 16, people: [0, 1, 2, 3, 6, 7, 9].map(i => people[i].id), link: LINK };
put('events', 'blitz', blitz);
// Its sign-up page (app/src/lib/signup.ts), with two who signed up there: a member, and a stranger.
writes.push({ update: { name: `${ROOT}/publicEvents/${LINK}`, fields: packAll({ orgId: org, eventId: 'demo-blitz', club: club.name, kind: club.kind ?? 'chess',
  title: blitz.title, date: blitz.date, time: blitz.time, place: blitz.place, fee: blitz.fee, currency: club.currency, places: 16, taken: 7, open: true }) } });
[['a', { name: people[4].name, phone: people[4].phone }, -2], ['b', { name: 'Άρης Στεφάνου', phone: '6977000000' }, -1]].forEach(([id, p, h]) =>
  writes.push({ update: { name: `${ROOT}/publicEvents/${LINK}/requests/demo-${id}`, fields: packAll({ name: p.name, phone: p.phone ?? '', note: '', at: new Date(now.getTime() + h * 36e5) }) } }));
const game = (id, [w, b, result], date, eventId = null) => put('games', id, { whiteId: people[w].id, blackId: people[b].id, result, date, eventId, rated: true });
[[0, 1, '0-1'], [7, 3, '1-0'], [1, 7, '1/2'], [3, 0, '0-1'], [0, 7, '1-0'], [1, 3, '1-0']].forEach((g, i) => game(`t${i}`, g, day(-14), autumn));
[[4, 5, '1-0'], [2, 6, '1/2'], [9, 2, '1-0'], [5, 8, '1-0'], [6, 9, '0-1']].forEach((g, i) => game(`g${i}`, g, day(-7 + i)));

// A Swiss on club nights, in its third round, paired as FIDE's Dutch system would: lib/tournament.ts reads it.
const cup = event('cup', 'Πρωτάθλημα συλλόγου', 'Tournament', -14);
const P = i => people[i].id;
const entrants = [1, 7, 0, 3, 9, 2, 6, 5]; // best first
const rounds = [
  [[[1, 9], '1-0'], [[2, 7], '0-1'], [[0, 6], '1/2'], [[5, 3], '0-1']],
  [[[3, 1], '0-1'], [[7, 0], '1/2'], [[6, 9], '1-0'], [[5, 2], '0-1']],
  [[[1, 7], null], [[6, 3], '1-0'], [[0, 2], null], [[9, 5], '1/2']],
];
put('tournaments', 'cup', { system: 'swiss', rounds: 5, rated: true, players: entrants.map(i => ({ id: P(i), rating: people[i].rating, out: false })),
  pairings: rounds.map(r => ({ pairs: r.map(([[w, b]]) => ({ w: P(w), b: P(b) })), bye: null, sit: [] })) });
rounds.forEach((r, k) => r.forEach(([[w, b], result]) => {
  if (result) put('games', `cup_${k + 1}_${P(w)}_${P(b)}`, { whiteId: P(w), blackId: P(b), result, date: day(-14 + 7 * k), eventId: cup, rated: true, forfeit: false, round: k + 1 });
}));

// Registers of the last weeks' club nights, and levels passed in the spring.
const kids = people.filter(p => p.child), adults = people.filter(p => !p.child);
[-28, -21, -14, -7, 0].forEach((n, k) => {
  put('attendance', `kids_${day(n)}`, { groupId: 'kids', date: day(n), note: '', present: kids.filter((_, i) => (i + k) % 4 !== 0).map(p => p.id) });
  if (n < 0) put('attendance', `adults_${day(n)}`, { groupId: 'adults', date: day(n), note: k === 2 ? 'Αργία' : '', present: adults.filter((_, i) => (i * 3 + k) % 5 !== 1).map(p => p.id) });
});
[[0, 'lv3', -200], [0, 'lv4', -60], [1, 'lv5', -300], [2, 'lv2', -60], [3, 'lv3', -120], [4, 'lv1', -150], [4, 'lv2', -60], [5, 'lv1', -60], [7, 'lv4', -90], [9, 'lv2', -60]]
  .forEach(([i, rank, n], k) => put('grades', `gr${k}`, { playerId: people[i].id, rank, date: day(n), note: n === -60 ? 'Εξετάσεις άνοιξης' : '' }));

// The forum, between this club and two made-up others: what the clubs of a kind say to each other.
const ago = (days, hour = 19) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour, 10 + days);
const them = { orgId: 'demoNorthClub', club: 'Σκακιστικός Όμιλος Βορρά', by: 'Νίκος Π.', byId: 'demo-nikos' };
const others = { orgId: 'demoSeaClub', club: 'Ναυτικός Όμιλος Σκάκι', by: 'Ελένη Κ.', byId: 'demo-eleni' };
const us = { orgId: org, club: club.name, by: me.name, byId: uid };
const forum = (id, who, title, text, at, replies) => {
  replies.forEach(([w, words, when], i) => writes.push({ update: { name: `${ROOT}/forums/chess/topics/demo-${id}/posts/demo-${id}-${i}`, fields: packAll({ ...w, text: words, at: when, editedAt: null }) } }));
  const last = replies.at(-1);
  writes.push({ update: { name: `${ROOT}/forums/chess/topics/demo-${id}`, fields: packAll({ ...who, title, text, at, editedAt: null, replies: replies.length,
    lastAt: last?.[2] ?? at, lastPostId: replies.length ? `demo-${id}-${replies.length - 1}` : null }) } });
};
forum('match', them, 'Φιλικός αγώνας ομάδων τον Μάρτιο;', 'Ψάχνουμε σύλλογο για φιλικό 6 σκακιέρων, Σάββατο απόγευμα. Έχουμε αίθουσα και χρονόμετρα.', ago(6), [
  [us, 'Μας ενδιαφέρει! Μπορούμε με δύο σκακιέρες παιδιών;', ago(5)],
  [them, 'Φυσικά. Στείλτε μας ημερομηνίες.', ago(4)],
  [others, 'Αν γίνει τριγωνικό, ερχόμαστε κι εμείς.', ago(1, 21)]]);
forum('swiss', others, 'Ελβετικό με 30 παίκτες: πόσους γύρους;', 'Κάνουμε πρώτη φορά ανοιχτό τουρνουά. Τι προτείνετε για ένα Σαββατοκύριακο;', ago(9), [
  [them, 'Εμείς κάνουμε 5 γύρους, 60 λεπτά + 30 δευτερόλεπτα.', ago(8)],
  [us, 'Συμφωνώ με 5. Η εφαρμογή βγάζει τα ζευγάρια μόνη της.', ago(8, 21)]]);
const admin = { orgId: 'admin', club: 'Moderator', by: 'Moderator', byId: 'demo-admin', admin: true };
forum('welcome', admin, 'Καλώς ήρθατε στο φόρουμ', 'Εδώ μιλούν μεταξύ τους οι σκακιστικοί όμιλοι. Γράψτε μας εδώ για ό,τι θέλετε στην εφαρμογή.', ago(13), [
  [them, 'Ευχαριστούμε! Ωραία ιδέα.', ago(13, 21)]]);
forum('clocks', them, 'Δίνουμε 4 παλιά αναλογικά χρονόμετρα', 'Λειτουργούν όλα. Όποιος σύλλογος τα θέλει, ας γράψει εδώ.', ago(12), []);

const count = writes.length;
await send();
console.log(`"${club.name}" now has ${count} demo records. Open http://localhost:3100`);
