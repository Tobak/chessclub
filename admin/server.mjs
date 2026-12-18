// The admin panel: manages the accounts of Chess Club. It runs on this computer only.
//   npm start         the live project (needs the key file, see README.md)
//   npm run local     the local emulators
// The key file can do anything to the project, so it stays out of this folder: htdocs may be served to others.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const ADMIN = 'greyhatt@gmail.com'; // the only account that may use this
const PORT = Number(process.env.ADMIN_PORT ?? 4720);
const KEY_FILE = join(homedir(), '.chessclub', 'service-account.json');
const HOURS = 8; // then sign in again
const here = name => new URL(name, import.meta.url);
const local = process.argv.includes('--local');

// Before firebase-admin is loaded: these two decide whether it talks to the emulators.
if (local) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9299';
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8280';
} else {
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  delete process.env.FIRESTORE_EMULATOR_HOST;
}
const stop = message => { console.error(`\n${message}\n`); process.exit(1); };

const site = local ? { project: 'demo-chessclub', key: 'demo', url: process.env.APP_URL ?? 'http://localhost:3100' } : (() => {
  const file = here('../app/.env.production.local');
  if (!existsSync(file)) stop('app/.env.production.local is missing: it says which project is the live one.');
  const env = parseEnv(readFileSync(file, 'utf8'));
  const project = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return { project, key: env.NEXT_PUBLIC_FIREBASE_API_KEY, url: process.env.APP_URL ?? `https://${project}.web.app` };
})();

const { initializeApp, cert } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
const app = local ? initializeApp({ projectId: site.project }) : (() => {
  if (!existsSync(KEY_FILE)) {
    stop(`The key file is missing.\n1. Open https://console.firebase.google.com/project/${site.project}/settings/serviceaccounts/adminsdk\n2. Press "Generate new private key".\n3. Save the file as ${KEY_FILE}\nNever share it or put it in this project's folder.`);
  }
  const key = JSON.parse(readFileSync(KEY_FILE, 'utf8'));
  if (key.project_id !== site.project) stop(`The key file is for "${key.project_id}", but the live app is "${site.project}".`);
  return initializeApp({ credential: cert(key), projectId: site.project });
})();
const auth = getAuth(app);
const db = getFirestore(app);

/** A refusal whose words are meant for the person at the screen. */
class Say extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const CODES = {
  'auth/email-already-exists': 'There is already an account with that email.',
  'auth/invalid-email': 'That does not look like an email address.',
  'auth/invalid-password': 'Choose a password of at least 8 characters.',
  'auth/user-not-found': 'That account no longer exists. Refresh the list.',
};
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// The kinds of club and their modules, as in app/src/lib/kinds.ts (a test there checks that both say the same).
// Only this panel sets them: firestore.rules keep owners from changing either.
const { kinds: KINDS, modules: MODULES } = JSON.parse(readFileSync(here('kinds.json'), 'utf8'));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** A kind and its modules, checked and in the app's order. */
function kindOf({ kind, modules }) {
  if (!Object.hasOwn(KINDS, kind)) throw new Say('Choose a kind of club.');
  if (!Array.isArray(modules)) return { kind, modules: KINDS[kind].modules };
  return { kind, modules: Object.keys(MODULES).filter(m => modules.includes(m)) };
}
/** founders/{uid}: the kind a founder may start, and the modules only when they are not the kind's own. */
const founderOf = body => {
  const { kind, modules } = kindOf(body);
  return same(modules, KINDS[kind].modules) ? { kind } : { kind, modules };
};
const strong = p => { if (typeof p !== 'string' || p.length < 8) throw new Say(CODES['auth/invalid-password']); return p; };

// ── Who is at the screen ─────────────────────────────────────────────────
const sessions = new Map(); // token → when it ends
const tokenOf = q => /(?:^|;\s*)chessclub_admin=([\w-]+)/.exec(q.headers.cookie ?? '')?.[1];
const signedIn = q => (sessions.get(tokenOf(q)) ?? 0) > Date.now();
const adminExists = () => auth.getUserByEmail(ADMIN).then(() => true, e => { if (e.code === 'auth/user-not-found') return false; throw e; });

async function login(password, r) {
  const base = local ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/` : 'https://';
  const answer = await fetch(`${base}identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${site.key}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN, password: String(password ?? ''), returnSecureToken: true }),
  });
  const json = await answer.json();
  if (!answer.ok) {
    const why = json.error?.message ?? '';
    if (/^INVALID_|^EMAIL_NOT_FOUND|^MISSING_PASSWORD/.test(why)) throw new Say('That password is not right.', 401);
    if (why.startsWith('TOO_MANY')) throw new Say('Too many attempts. Wait a few minutes and try again.', 429);
    throw new Say(`Firebase refused the sign-in: ${why}`, 401);
  }
  const who = await auth.verifyIdToken(json.idToken);
  if (who.email?.toLowerCase() !== ADMIN) throw new Say('That account is not the administrator.', 403);
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, Date.now() + HOURS * 36e5);
  r.setHeader('Set-Cookie', `chessclub_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${HOURS * 3600}`);
}

// ── The accounts ─────────────────────────────────────────────────────────
const memberships = async uid => (await db.collectionGroup('members').get()).docs.filter(d => d.id === uid);

async function list() {
  const accounts = [];
  for (let page; ;) {
    const got = await auth.listUsers(1000, page);
    accounts.push(...got.users);
    if (!(page = got.pageToken)) break;
  }
  const [orgs, members, founders] = await Promise.all([
    db.collection('orgs').select('name', 'kind', 'modules').get(), db.collectionGroup('members').get(), db.collection('founders').get()]);
  const clubs = new Map(orgs.docs.map(d => [d.id, d.data()]));
  const inOrg = new Map();
  const of = new Map();
  for (const d of members.docs) {
    const org = d.ref.parent.parent.id;
    inOrg.set(org, (inOrg.get(org) ?? 0) + 1);
    of.set(d.id, [...(of.get(d.id) ?? []), { org, role: d.data().role }]);
  }
  // A club or founder from before kinds is chess, with chess's modules: as the app reads them.
  const kinded = d => { const kind = Object.hasOwn(KINDS, d?.kind) ? d.kind : 'chess'; return { kind, modules: d?.modules ?? KINDS[kind].modules }; };
  const may = new Map(founders.docs.map(d => [d.id, kinded(d.data())]));
  return accounts.map(u => ({
    uid: u.uid, email: u.email ?? '', name: u.displayName ?? '', disabled: u.disabled, founder: may.get(u.uid) ?? null,
    created: u.metadata.creationTime, seen: u.metadata.lastSignInTime ?? null, admin: u.email?.toLowerCase() === ADMIN,
    clubs: (of.get(u.uid) ?? []).map(b => ({
      org: b.org, name: clubs.get(b.org)?.name ?? '(deleted club)', role: b.role, people: inOrg.get(b.org), ...kinded(clubs.get(b.org)),
    })),
  })).sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
}
/** The account to act on. The administrator's own is never disabled or deleted from here. */
async function target(uid) {
  const user = await auth.getUser(text(uid, 128));
  if (user.email?.toLowerCase() === ADMIN) throw new Say('The administrator’s own account cannot be changed here.');
  return user;
}

// ── The forum ────────────────────────────────────────────────────────────
// forums/{kind}/topics/{id}/posts/{id} (app/src/lib/forum.ts). The rules let authors remove only their own words:
// the rest is the administrator's, here. A club in forumBlocks reads the forum and writes nothing.
// forums/{kind}/log keeps what each edit and deletion replaced or took away: the app writes it with the change, this
// panel with its own deletions, and only this panel reads it.
const idOf = (v, what) => { const id = text(v, 128); if (!id || id.includes('/')) throw new Say(`No such ${what}.`); return id; };
const forumOf = kind => { if (!Object.hasOwn(KINDS, kind)) throw new Say('No such forum.'); return db.collection(`forums/${kind}/topics`); };
const when = v => v?.toDate?.().toISOString() ?? null;
const said = d => { const x = d.data(); return { id: d.id, text: x.text, club: x.club, orgId: x.orgId, by: x.by, byId: x.byId, admin: x.admin === true, at: when(x.at), edited: !!x.editedAt }; };
/** The email of each writer's account, from Auth: the forum itself keeps only the name. null: the account is gone. */
async function withEmails(list) {
  const uids = [...new Set(list.map(x => x.byId).filter(u => typeof u === 'string' && u))];
  const emails = new Map();
  for (let i = 0; i < uids.length; i += 100) {
    for (const u of (await auth.getUsers(uids.slice(i, i + 100).map(uid => ({ uid })))).users) emails.set(u.uid, u.email ?? null);
  }
  return list.map(x => ({ ...x, email: emails.get(x.byId) ?? null }));
}

const HISTORY = 100;
/** The latest edits and deletions of every kind, newest first, each with what was there before. */
async function history() {
  const list = [];
  for (const kind of Object.keys(KINDS)) {
    const got = await db.collection(`forums/${kind}/log`).orderBy('at', 'desc').limit(HISTORY).get();
    list.push(...got.docs.map(d => {
      const x = d.data();
      return { kind, id: d.id, action: x.action, topic: x.topic, post: x.post ?? null, title: x.title ?? null, text: x.text, club: x.club, by: x.by, byId: x.byId,
        admin: x.admin === true, moderator: x.moderator === true, written: when(x.written), at: when(x.at) };
    }));
  }
  list.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
  return { entries: await withEmails(list.slice(0, HISTORY)) };
}
/** What the moderator deletes goes in the log like the rest, marked as theirs. */
const gone = (kind, d, topic, post = null) => {
  const x = d.data();
  return [db.doc(`forums/${kind}/log/${['gone', topic, ...(post ? [post] : [])].join('-')}`), {
    action: 'delete', topic, post, title: x.title ?? null, text: x.text ?? '', orgId: x.orgId ?? null, club: x.club ?? null, by: x.by ?? null, byId: x.byId ?? null,
    written: x.at ?? null, at: FieldValue.serverTimestamp(), moderator: true, ...(x.admin === true && { admin: true }),
  }];
};

/** The latest topics of every kind, and the clubs that are blocked. */
async function forum() {
  const topics = [];
  for (const kind of Object.keys(KINDS)) {
    const got = await forumOf(kind).orderBy('lastAt', 'desc').limit(50).get();
    topics.push(...got.docs.map(d => ({ kind, ...said(d), title: d.data().title, replies: d.data().replies ?? 0, lastAt: when(d.data().lastAt) })));
  }
  const blocks = await db.collection('forumBlocks').get();
  const names = blocks.empty ? [] : await db.getAll(...blocks.docs.map(d => db.doc(`orgs/${d.id}`)), { fieldMask: ['name'] });
  return {
    topics: (await withEmails(topics)).sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? '')),
    blocked: blocks.docs.map((d, i) => ({ org: d.id, name: names[i]?.data()?.name ?? '(deleted club)', at: when(d.data().at) })),
  };
}

const ACTIONS = {
  async create({ email, name, password, founder, kind, modules }) {
    const allowed = founder === true ? founderOf({ kind, modules }) : null; // checked before the account is made
    const user = await auth.createUser({ email: text(email, 200), displayName: text(name, 120) || undefined, password: strong(password) });
    if (allowed) await db.doc(`founders/${user.uid}`).set(allowed);
  },
  async disable({ uid, on }) {
    const user = await target(uid);
    await auth.updateUser(user.uid, { disabled: on === true });
    if (on === true) await auth.revokeRefreshTokens(user.uid);
  },
  /** Who may start a club, and of which kind: see mayFound() and foundedAs() in firestore.rules. */
  async founder({ uid, on, kind, modules }) {
    const { uid: id } = await auth.getUser(text(uid, 128));
    await (on === true ? db.doc(`founders/${id}`).set(founderOf({ kind, modules })) : db.doc(`founders/${id}`).delete());
  },
  /** A club's kind and modules. Nothing is deleted: what a module turned off holds comes back with it. */
  async club({ org, kind, modules }) {
    const ref = db.doc(`orgs/${text(org, 128)}`);
    if (!(await ref.get()).exists) throw new Say('That club no longer exists. Refresh the list.');
    const set = kindOf({ kind, modules });
    await ref.update(set);
    // The public page follows at once, as the app's publish.tsx would the next time somebody opens the club.
    const page = db.doc(`publicClubs/${ref.id}`);
    if ((await page.get()).exists) {
      const games = set.modules.includes('games');
      await page.update(games ? { ranked: true } : { ranked: false, ranking: [], tournaments: [] });
    }
  },
  /** A topic's replies, oldest first. */
  async posts({ kind, topic }) {
    const got = await forumOf(kind).doc(idOf(topic, 'topic')).collection('posts').orderBy('at').get();
    return { posts: await withEmails(got.docs.map(said)) };
  },
  /**
   * Writes in the forum as "Moderator": a new topic when there is a title, else a reply to `topic`.
   * The app shows it marked as the administrator's; the rules let nobody else write with that mark.
   */
  async say({ kind, topic, title, text: words }) {
    const topics = forumOf(kind);
    const body = text(words, 5000);
    if (!body) throw new Say('Write a message first.');
    const me = { orgId: 'admin', club: 'Moderator', by: 'Moderator', byId: (await auth.getUserByEmail(ADMIN)).uid, admin: true, editedAt: null };
    const now = FieldValue.serverTimestamp();
    if (!topic) {
      const heading = text(title, 200);
      if (!heading) throw new Say('Give the topic a title.');
      await topics.add({ ...me, title: heading, text: body, at: now, lastAt: now, replies: 0, lastPostId: null });
      return;
    }
    const ref = topics.doc(idOf(topic, 'topic'));
    const post = ref.collection('posts').doc();
    await db.runTransaction(async x => {
      if (!(await x.get(ref)).exists) throw new Say('That topic is not there any more. Refresh the list.');
      x.create(post, { ...me, text: body, at: now });
      x.update(ref, { replies: FieldValue.increment(1), lastAt: now, lastPostId: post.id });
    });
  },
  /** A reply, or a whole topic with its replies. Each goes in the log first, as it was. */
  async unpost({ kind, topic, post }) {
    const ref = forumOf(kind).doc(idOf(topic, 'topic'));
    if (!post) {
      const [was, replies] = [await ref.get(), await ref.collection('posts').get()];
      const entries = [...(was.exists ? [gone(kind, was, ref.id)] : []), ...replies.docs.map(d => gone(kind, d, ref.id, d.id))];
      for (let i = 0; i < entries.length; i += 400) {
        const b = db.batch();
        for (const [at, data] of entries.slice(i, i + 400)) b.set(at, data);
        await b.commit();
      }
      await db.recursiveDelete(ref);
      return;
    }
    const reply = ref.collection('posts').doc(idOf(post, 'reply'));
    await db.runTransaction(async x => {
      const [was, topicThere] = [await x.get(reply), (await x.get(ref)).exists]; // all reads before any write
      if (!was.exists) return;
      x.set(...gone(kind, was, ref.id, reply.id));
      x.delete(reply);
      if (topicThere) x.update(ref, { replies: FieldValue.increment(-1) });
    });
  },
  /** Stops a club from writing in the forum, or lets it again. What it wrote stays: remove that by hand. */
  async block({ org, on }) {
    const id = idOf(org, 'club');
    if (on !== true) { await db.doc(`forumBlocks/${id}`).delete(); return; }
    if (!(await db.doc(`orgs/${id}`).get()).exists) throw new Say('That club no longer exists. Refresh the list.');
    await db.doc(`forumBlocks/${id}`).set({ at: FieldValue.serverTimestamp() });
  },
  async reset({ uid }) {
    const user = await auth.getUser(text(uid, 128));
    if (!user.email) throw new Say('That account has no email address.');
    return { link: await auth.generatePasswordResetLink(user.email) };
  },
  /** The app takes the token from the address (session.tsx). `support` makes it say whose account this is. */
  async enter({ uid }) {
    const user = await target(uid);
    if (user.disabled) throw new Say('That account is disabled. Enable it first.');
    return { url: `${site.url}/?enter#enter=${await auth.createCustomToken(user.uid, { support: true })}` };
  },
  /** The sign-in goes last: if anything before it fails, the account is still listed and can be deleted again. */
  async delete({ uid, email, club }) {
    const user = await target(uid);
    if (text(email, 200).toLowerCase() !== (user.email ?? user.uid).toLowerCase()) throw new Say('The email typed is not the one of this account.');
    for (const member of await memberships(user.uid)) {
      const org = member.ref.parent.parent;
      if (club === true && member.data().role === 'owner') {
        const others = (await org.collection('members').get()).docs.filter(d => d.id !== user.uid);
        for (const o of others) await db.doc(`users/${o.id}`).set({ orgs: FieldValue.arrayRemove(org.id) }, { merge: true });
        // This membership goes after the rest, so that a second try still knows whose club it was.
        const parts = (await org.listCollections()).filter(c => c.id !== 'members');
        for (const c of parts) await db.recursiveDelete(c);
        await db.doc(`publicClubs/${org.id}`).delete();
        await db.doc(`forumBlocks/${org.id}`).delete();
        for (const o of others) await o.ref.delete();
        await org.delete();
      }
      await member.ref.delete();
    }
    await db.doc(`founders/${user.uid}`).delete();
    await db.recursiveDelete(db.doc(`users/${user.uid}`));
    await auth.deleteUser(user.uid);
  },
};

// ── The server ───────────────────────────────────────────────────────────
const FILES = {
  '/': ['index.html', 'text/html'], '/panel.js': ['panel.js', 'text/javascript'], '/panel.css': ['panel.css', 'text/css'], '/kinds.json': ['kinds.json', 'application/json'],
};
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];

async function bodyOf(q) {
  let s = '';
  for await (const part of q) { s += part; if (s.length > 1e4) throw new Say('Too long.', 413); }
  try { return Object(JSON.parse(s || '{}')); } catch { throw new Say('Not understood.'); }
}
async function answer(q, r) {
  // Other websites open in the same browser can reach this port too: only this page's own requests count.
  if (!HOSTS.includes(q.headers.host)) throw new Say(`Open http://localhost:${PORT}`, 403);
  const path = q.url.split('?')[0];
  if (q.method === 'GET' && Object.hasOwn(FILES, path)) {
    r.setHeader('Content-Type', `${FILES[path][1]}; charset=utf-8`);
    return readFileSync(here(FILES[path][0]));
  }
  if (q.method === 'GET' && path === '/api/state') {
    return { signedIn: signedIn(q), admin: ADMIN, exists: await adminExists(), project: site.project, local };
  }
  if (q.method === 'GET' && path === '/api/users') {
    if (!signedIn(q)) throw new Say('Sign in again.', 401);
    return list();
  }
  if (q.method === 'GET' && path === '/api/forum') {
    if (!signedIn(q)) throw new Say('Sign in again.', 401);
    return forum();
  }
  if (q.method === 'GET' && path === '/api/history') {
    if (!signedIn(q)) throw new Say('Sign in again.', 401);
    return history();
  }
  if (q.method !== 'POST' || !path.startsWith('/api/')) throw new Say('Not found.', 404);
  if (q.headers.origin !== `http://${q.headers.host}`) throw new Say('Not allowed.', 403);
  const body = await bodyOf(q);
  const what = path.slice(5);
  if (what === 'login') { await login(body.password, r); return {}; }
  if (what === 'setup') { // the first time, when the administrator has no account yet
    if (await adminExists()) throw new Say('The administrator already has an account. Sign in.');
    await auth.createUser({ email: ADMIN, password: strong(body.password) });
    await login(body.password, r);
    return {};
  }
  if (!signedIn(q)) throw new Say('Sign in again.', 401);
  if (what === 'logout') { sessions.delete(tokenOf(q)); return {}; }
  if (!Object.hasOwn(ACTIONS, what)) throw new Say('Not found.', 404);
  const done = (await ACTIONS[what](body)) ?? {};
  console.log(`${new Date().toISOString()}  ${what}  ${body.email || body.uid || body.org || [body.kind, body.topic, body.post].filter(Boolean).join('/') || ''}${'on' in body ? `  ${body.on ? 'on' : 'off'}` : ''}${body.kind && !body.topic ? `  ${body.kind}` : ''}`);
  return done;
}

createServer(async (q, r) => {
  r.setHeader('Cache-Control', 'no-store');
  r.setHeader('X-Content-Type-Options', 'nosniff');
  r.setHeader('Referrer-Policy', 'same-origin');
  r.setHeader('Content-Security-Policy', "default-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  try {
    const got = await answer(q, r);
    if (Buffer.isBuffer(got)) return r.end(got);
    r.setHeader('Content-Type', 'application/json');
    r.end(JSON.stringify(got));
  } catch (e) {
    const said = e instanceof Say ? e.message : CODES[e.code];
    if (!said) console.error(e);
    r.writeHead(e instanceof Say ? e.status : said ? 400 : 500, { 'Content-Type': 'application/json' });
    r.end(JSON.stringify({ error: said ?? `It did not work: ${e.message}` }));
  }
}).on('error', e => stop(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken. Is the admin panel already open?` : e.message))
  .listen(PORT, '127.0.0.1', () => console.log(`Chess Club admin for ${site.project}: http://localhost:${PORT}\nCtrl+C closes it.`));
