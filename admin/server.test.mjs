// npm test: on emulators of its own (../firebase/howto.json), never on a real project.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { after, before, test } from 'node:test';

const PORT = 4798, HOME = `http://localhost:${PORT}`;
const STORE = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-chessclub/databases/(default)/documents`;
let server, cookie = '';
const call = async (what, body, headers = {}) => {
  const r = await fetch(`${HOME}/api/${what}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Origin: HOME, Cookie: cookie, ...headers } });
  cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  return { status: r.status, json: await r.json() };
};
const pack = v => (Array.isArray(v) ? { arrayValue: { values: v.map(pack) } } : typeof v === 'number' ? { integerValue: String(v) }
  : v instanceof Date ? { timestampValue: v.toISOString() } : { stringValue: v });
const store = (path, data) => fetch(`${STORE}/${path}`, {
  method: data ? 'PATCH' : 'GET', headers: { Authorization: 'Bearer owner' },
  body: data && JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, pack(v)])) }),
});
const there = async path => (await store(path)).status === 200;
const find = async email => (await call('users')).json.find(u => u.email === email);
const fields = async path => (await (await store(path)).json()).fields;
const make = async (name, founder = false, kind = 'chess') => {
  const email = `${name}@x.test`;
  assert.equal((await call('create', { email, name, password: 'long-enough', founder, kind })).status, 200);
  return find(email);
};
const club = async (id, owner, staff) => {
  await store(`orgs/${id}`, { name: `Club ${id}`, ownerId: owner.uid });
  await store(`orgs/${id}/players/c`, { name: 'Ana' });
  await store(`publicClubs/${id}`, { name: id });
  for (const [u, role] of [[owner, 'owner'], [staff, 'staff']]) {
    await store(`orgs/${id}/members/${u.uid}`, { name: u.name, email: u.email, role });
    await store(`users/${u.uid}`, { orgs: [id], current: id });
  }
};

before(async () => {
  assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST, 'Run it with npm test.');
  server = spawn(process.execPath, ['server.mjs', '--local'], { env: { ...process.env, ADMIN_PORT: PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', no); });
});
after(() => server?.kill());

test('only the administrator gets in, and only from this page', async () => {
  assert.equal((await call('users')).status, 401);
  assert.equal((await call('create', { email: 'a@x.test', password: 'long-enough' })).status, 401);
  assert.equal((await call('setup', { password: 'long-enough' }, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await call('setup', { password: 'short' })).status, 400);
  assert.equal((await call('setup', { password: 'long-enough' })).status, 200);
  assert.equal((await call('setup', { password: 'other-enough' })).status, 400);
  assert.equal((await call('login', { password: 'wrong-one' })).status, 401);
  assert.equal((await call('login', { password: 'long-enough' })).status, 200);
  assert.equal((await call('users')).status, 200);
  const status = await new Promise((ok, no) => {
    request({ port: PORT, host: '127.0.0.1', path: '/api/users', headers: { Host: 'evil.test', Cookie: cookie } }, r => { r.resume(); ok(r.statusCode); }).on('error', no).end();
  });
  assert.equal(status, 403);
});
test('creates, allows a club, disables, resets', async () => {
  const u = await make('carl', true);
  assert.deepEqual(u.founder, { kind: 'chess', modules: ['games'] });
  assert.equal((await call('create', { email: 'carl@x.test', password: 'long-enough' })).json.error, 'There is already an account with that email.');
  await call('founder', { uid: u.uid, on: false });
  assert.equal((await find(u.email)).founder, null);
  await call('disable', { uid: u.uid, on: true });
  assert.equal((await find(u.email)).disabled, true);
  assert.equal((await call('enter', { uid: u.uid })).status, 400);
  await call('disable', { uid: u.uid, on: false });
  assert.match((await call('reset', { uid: u.uid })).json.link, /^http/);
});
test('sets the kind of club a founder may start, and of a club', async () => {
  assert.equal((await call('create', { email: 'nokind@x.test', password: 'long-enough', founder: true, kind: 'football' })).status, 400);
  assert.equal(await find('nokind@x.test'), undefined); // refused before the account was made
  const dora = await make('dora', true, 'cultural');
  assert.deepEqual(dora.founder, { kind: 'cultural', modules: ['attendance', 'signups'] });
  assert.deepEqual(Object.keys(await fields(`founders/${dora.uid}`)), ['kind']); // the kind's own modules are not written
  await call('founder', { uid: dora.uid, on: true, kind: 'martial', modules: ['attendance', 'grades', 'nonsense'] });
  assert.deepEqual((await find(dora.email)).founder, { kind: 'martial', modules: ['grades', 'attendance'] });

  const [owen, sue] = [await make('owen'), await make('sue')];
  await club('three', owen, sue);
  assert.deepEqual((await find(owen.email)).clubs.map(b => [b.org, b.kind, b.modules]), [['three', 'chess', ['games']]]); // from before kinds
  assert.equal((await call('club', { org: 'three', kind: 'band', modules: ['attendance'] })).status, 200);
  const c = await fields('orgs/three');
  assert.deepEqual([c.kind.stringValue, c.modules.arrayValue.values.map(v => v.stringValue), c.name.stringValue], ['band', ['attendance'], 'Club three']);
  assert.equal((await fields('publicClubs/three')).ranked.booleanValue, false);
  assert.ok(await there('orgs/three/players/c')); // nothing deleted
  assert.equal((await call('club', { org: 'three', kind: 'nope' })).status, 400);
  assert.equal((await call('club', { org: 'missing', kind: 'band' })).status, 400);
});
test('logs in as a user, marked as support', async () => {
  const u = await make('lena');
  const { url } = (await call('enter', { uid: u.uid })).json;
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: url.split('#enter=')[1], returnSecureToken: true }),
  });
  const claims = JSON.parse(Buffer.from((await r.json()).idToken.split('.')[1], 'base64url').toString());
  assert.deepEqual([claims.user_id, claims.support], [u.uid, true]);
});
test('deletes an account, and its club only when told to', async () => {
  const [olga, sam, other, pat] = [await make('olga'), await make('sam'), await make('other'), await make('pat')];
  await club('one', olga, sam);
  await club('two', other, pat);
  assert.equal((await call('delete', { uid: olga.uid, email: 'sam@x.test', club: true })).status, 400);
  assert.ok(await there('orgs/one/players/c'));

  assert.equal((await call('delete', { uid: pat.uid, email: pat.email, club: true })).status, 200); // staff: takes no club along
  assert.ok(await there('orgs/two/players/c'));
  assert.equal(await there(`orgs/two/members/${pat.uid}`), false);

  assert.equal((await call('delete', { uid: other.uid, email: other.email })).status, 200);
  assert.ok(await there('orgs/two/players/c'));

  assert.equal((await call('delete', { uid: olga.uid, email: 'OLGA@x.test', club: true })).status, 200);
  for (const gone of ['orgs/one', 'orgs/one/players/c', `orgs/one/members/${sam.uid}`, `orgs/one/members/${olga.uid}`, 'publicClubs/one', `users/${olga.uid}`]) {
    assert.equal(await there(gone), false, gone);
  }
  assert.ok(await there('orgs/two/players/c'));
  assert.equal(await find(olga.email), undefined);
  assert.deepEqual((await find(sam.email)).clubs, []);
});
test('reads the forum, deletes replies and topics, blocks a club', async () => {
  const [fay, gil] = [await make('fay'), await make('gil')];
  await club('f', fay, gil);
  const uids = { fay: fay.uid, gil: gil.uid };
  const signed = (by, at) => ({ orgId: 'f', club: 'Club f', by, byId: uids[by] ?? by, at, text: `From ${by}` });
  await store('forums/chess/topics/t', { ...signed('fay', new Date(1)), title: 'Team match?', replies: 2, lastAt: new Date(3) });
  await store('forums/chess/topics/t/posts/a', signed('gil', new Date(2)));
  await store('forums/chess/topics/t/posts/b', signed('fay', new Date(3)));
  await store('forums/hiking/topics/u', { ...signed('fay', new Date(4)), title: 'Old one', replies: 0, lastAt: new Date(4) });

  const { topics, blocked } = (await call('forum')).json;
  assert.deepEqual(topics.map(x => [x.kind, x.id, x.title, x.replies]), [['hiking', 'u', 'Old one', 0], ['chess', 't', 'Team match?', 2]]);
  assert.deepEqual(blocked, []);
  assert.deepEqual((await call('posts', { kind: 'chess', topic: 't' })).json.posts.map(r => [r.id, r.by, r.email]), [['a', 'gil', 'gil@x.test'], ['b', 'fay', 'fay@x.test']]);
  assert.equal(topics[0].email, 'fay@x.test');
  assert.equal((await call('posts', { kind: 'football', topic: 't' })).status, 400);
  assert.equal((await call('posts', { kind: 'chess', topic: '../x' })).status, 400);

  assert.equal((await call('say', { kind: 'chess', topic: 't', text: 'Please keep it friendly.' })).status, 200);
  const mine = (await call('posts', { kind: 'chess', topic: 't' })).json.posts.at(-1);
  assert.deepEqual([mine.admin, mine.by, mine.text, mine.email], [true, 'Moderator', 'Please keep it friendly.', 'greyhatt@gmail.com']);
  assert.equal((await fields('forums/chess/topics/t')).replies.integerValue, '3');
  assert.equal((await call('say', { kind: 'chess', topic: 't', text: '  ' })).status, 400);
  assert.equal((await call('say', { kind: 'chess', topic: 'nope', text: 'Hi' })).status, 400);
  assert.equal((await call('say', { kind: 'band', text: 'No title' })).status, 400);
  assert.equal((await call('say', { kind: 'band', title: 'Welcome', text: 'Ask here.' })).status, 200);
  const news = (await call('forum')).json.topics.find(x => x.kind === 'band');
  assert.deepEqual([news.title, news.admin, news.replies, news.by], ['Welcome', true, 0, 'Moderator']);
  assert.equal((await call('unpost', { kind: 'chess', topic: 't', post: mine.id })).status, 200);
  assert.equal((await call('unpost', { kind: 'chess', topic: 't', post: 'a' })).status, 200);
  assert.equal(await there('forums/chess/topics/t/posts/a'), false);
  assert.equal((await fields('forums/chess/topics/t')).replies.integerValue, '1');
  assert.equal((await call('unpost', { kind: 'chess', topic: 't', post: 'a' })).status, 200); // twice: nothing more
  assert.equal((await fields('forums/chess/topics/t')).replies.integerValue, '1');
  assert.equal((await call('unpost', { kind: 'chess', topic: 't' })).status, 200);
  for (const gone of ['forums/chess/topics/t', 'forums/chess/topics/t/posts/b']) assert.equal(await there(gone), false, gone);

  // What the app logged with an author's edit, and every deletion here: newest first, with the writer's email.
  await store('forums/chess/log/e1', { action: 'edit', topic: 'u', text: 'Old words', club: 'Club f', by: 'gil', byId: gil.uid, written: new Date(1), at: new Date(5) });
  const { entries } = (await call('history')).json;
  assert.deepEqual(entries.map(x => [x.id, x.action, x.post, x.text, x.moderator, x.email]).sort(), [
    ['e1', 'edit', null, 'Old words', false, 'gil@x.test'],
    ['gone-t', 'delete', null, 'From fay', true, 'fay@x.test'],
    ['gone-t-a', 'delete', 'a', 'From gil', true, 'gil@x.test'],
    ['gone-t-b', 'delete', 'b', 'From fay', true, 'fay@x.test'],
    [`gone-t-${mine.id}`, 'delete', mine.id, 'Please keep it friendly.', true, 'greyhatt@gmail.com'],
  ].sort());
  assert.equal(entries.find(x => x.id === 'gone-t').title, 'Team match?');
  assert.equal(entries.find(x => x.id === `gone-t-${mine.id}`).admin, true);

  assert.equal((await call('block', { org: 'f', on: true })).status, 200);
  assert.deepEqual((await call('forum')).json.blocked.map(b => [b.org, b.name]), [['f', 'Club f']]);
  assert.equal((await call('block', { org: 'missing', on: true })).status, 400);
  assert.equal((await call('block', { org: 'f', on: false })).status, 200);
  assert.equal(await there('forumBlocks/f'), false);
  await call('block', { org: 'f', on: true });
  await call('delete', { uid: fay.uid, email: fay.email, club: true });
  assert.equal(await there('forumBlocks/f'), false); // goes with the club
});
test('the administrator cannot lock themselves out', async () => {
  const me = await find('greyhatt@gmail.com');
  assert.equal((await call('delete', { uid: me.uid, email: me.email })).status, 400);
  assert.equal((await call('disable', { uid: me.uid, on: true })).status, 400);
  await call('logout', {});
  assert.equal((await call('users')).status, 401);
});
