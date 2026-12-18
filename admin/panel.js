const $ = id => document.getElementById(id);
/** Everything shown goes in as text, never as HTML: names and emails are typed by strangers. */
const h = (tag, props = {}, ...inside) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside.filter(x => x));
  return e;
};
const p = (s, className = '') => h('p', { className }, s);
const tick = (name, label, checked = false) => h('label', { className: 'tick' }, h('input', { type: 'checkbox', name, checked }), h('span', {}, label));
const date = s => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');
const ROLES = { owner: 'Owner', staff: 'Can edit', viewer: 'Can only look' };
let state, users = [], K; // K: the kinds of club and their modules (kinds.json)

/** “Cultural association: Groups and attendance, Sign-ups for events” */
const describe = k => `${K.kinds[k.kind]?.name ?? k.kind}: ${k.modules.map(m => K.modules[m] ?? m).join(', ') || 'no features'}`;
/** A kind to choose and its features to tick. Choosing a kind ticks its usual features. */
function kindFields(start = { kind: 'chess', modules: K.kinds.chess.modules }) {
  const select = h('select', { name: 'kind' }, ...Object.entries(K.kinds).map(([id, k]) => h('option', { value: id, textContent: k.name, selected: id === start.kind })));
  const ticks = Object.entries(K.modules).map(([id, name]) => tick(`mod_${id}`, name, start.modules.includes(id)));
  select.onchange = () => { for (const l of ticks) { const i = l.querySelector('input'); i.checked = K.kinds[select.value].modules.includes(i.name.slice(4)); } };
  return h('div', { className: 'kind' }, h('label', {}, 'Kind of club', select), h('fieldset', {}, h('legend', {}, 'Features'), ...ticks));
}
const kindIn = f => ({ kind: f.kind.value, modules: Object.keys(K.modules).filter(m => f[`mod_${m}`].checked) });

async function call(what, body) {
  const r = await fetch(`/api/${what}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('The admin panel is not running. Start it again with npm start.'); });
  const json = await r.json();
  if (!r.ok) {
    if (r.status === 401 && state?.signedIn) { $('dialog').close(); await open(); }
    throw new Error(json.error);
  }
  return json;
}
const fail = (e, where = $('error')) => { where.textContent = e?.message ?? ''; where.hidden = !e; };
/** Runs something from a button: one at a time, and says what went wrong. */
async function run(button, work, where) {
  fail(null, where);
  button.disabled = true;
  try { await work(); return true; } catch (e) { fail(e, where); return false; } finally { button.disabled = false; }
}

async function open() {
  state = await call('state');
  K ??= await (await fetch('/kinds.json')).json();
  $('project').textContent = state.local ? 'Local emulators' : `Live: ${state.project}`;
  $('logout').hidden = $('panel').hidden = $('forum').hidden = $('history').hidden = !state.signedIn;
  $('door').hidden = state.signedIn;
  $('doorTitle').textContent = state.exists ? 'Sign in' : 'Create the administrator’s account';
  $('doorText').textContent = state.exists ? state.admin : `${state.admin} has no Chess Club account yet. Choose its password, at least 8 characters.`;
  $('doorButton').textContent = state.exists ? 'Sign in' : 'Create account';
  if (state.signedIn) await load();
  else { users = []; $('rows').replaceChildren(); $('door').password.focus(); }
}
async function load() { users = await call('users'); draw(); await loadForum(); }
/** The forum and its history: whatever changes one may change the other. */
const loadForum = async () => { await loadTopics(); await loadHistory(); };

function draw() {
  const q = $('search').value.trim().toLowerCase();
  const found = users.filter(u => [u.email, u.name, ...u.clubs.map(b => b.name)].some(s => s.toLowerCase().includes(q)));
  $('count').textContent = q ? `${found.length} of ${users.length}` : `${users.length} ${users.length === 1 ? 'user' : 'users'}`;
  $('none').hidden = found.length > 0;
  $('rows').replaceChildren(...found.map(row));
}
function row(u) {
  const act = (label, work, className = '') => {
    const b = h('button', { type: 'button', className, textContent: label });
    b.onclick = () => work(b);
    return b;
  };
  const quick = (label, what, body) => act(label, b => run(b, async () => { await call(what, { uid: u.uid, ...body }); await load(); }));
  return h('tr', {},
    h('td', {}, h('strong', {}, u.email || u.uid), u.name && h('div', { className: 'muted' }, u.name),
      u.admin && h('div', {}, h('span', { className: 'tag' }, 'Administrator')), u.disabled && h('div', {}, h('span', { className: 'tag bad' }, 'Disabled'))),
    h('td', {}, ...u.clubs.map(b => h('div', { className: 'club' }, b.name,
      h('div', { className: 'muted small' }, `${ROLES[b.role] ?? b.role}, ${b.people} ${b.people === 1 ? 'person' : 'people'}`),
      h('div', { className: 'small' }, describe(b)))),
      !u.clubs.length && h('span', { className: 'muted' }, u.founder ? 'None yet, may create one' : 'None'),
      !u.clubs.length && u.founder && h('div', { className: 'small' }, describe(u.founder))),
    h('td', { className: 'date' }, date(u.created)), h('td', { className: 'date' }, date(u.seen)),
    h('td', {}, h('div', { className: 'acts' },
      !u.admin && !u.disabled && act('Log in as', () => enter(u)),
      u.email && act('Reset password', b => reset(u, b)),
      ...u.clubs.filter(b => b.role === 'owner').map(b => act(u.clubs.length > 1 ? `Kind of ${b.name}` : 'Kind and features', () => setKind(b))),
      !u.clubs.length && act(u.founder ? 'Change the kind' : 'Allow a club', () => allow(u)),
      !u.clubs.length && u.founder && quick('Don’t allow a club', 'founder', { on: false }),
      !u.admin && (u.disabled ? quick('Enable', 'disable', { on: false }) : act('Disable', () => disable(u))),
      !u.admin && act('Delete', () => remove(u), 'danger'))));
}

/** `work` gets the dialog's fields; the dialog stays open if it fails. Without `work` it only tells something. */
function ask({ title, body, yes, danger, work }) {
  $('dialogTitle').textContent = title;
  $('dialogBody').replaceChildren(...body.filter(x => x));
  $('yes').textContent = yes;
  $('yes').className = danger ? 'danger' : 'primary';
  $('cancel').hidden = !work;
  fail(null, $('dialogError'));
  $('dialog').querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (!work || await run($('yes'), () => work(e.target.elements), $('dialogError'))) $('dialog').close();
  };
  $('dialog').showModal();
}
function create() {
  const founder = tick('founder', 'May create their own club, of the kind below. Untick it for somebody who will join a club by invitation.', true);
  const kind = kindFields();
  ask({
    title: 'Create user', yes: 'Create user',
    body: [
      h('label', {}, 'Email', h('input', { name: 'email', type: 'email', required: true, maxLength: 200, autocomplete: 'off' })),
      h('label', {}, 'Name', h('input', { name: 'person', maxLength: 120, autocomplete: 'off' })),
      h('label', {}, 'Password, at least 8 characters', h('input', { name: 'password', type: 'password', required: true, minLength: 8, autocomplete: 'new-password' })),
      founder,
      kind,
      p('No message is sent. Give them the password yourself.', 'muted small')],
    work: async f => {
      await call('create', { email: f.email.value, name: f.person.value, password: f.password.value, founder: f.founder.checked, ...kindIn(f) });
      await load();
    },
  });
  const box = founder.querySelector('input');
  box.onchange = () => { kind.hidden = !box.checked; };
}
/** The kind a user may start a club of. They cannot choose another, nor change it later: only here. */
function allow(u) {
  ask({
    title: `${u.founder ? 'Change the kind for' : 'Allow a club for'} ${u.email || u.uid}`, yes: u.founder ? 'Save' : 'Allow a club',
    body: [p('They can create one club, of this kind, with these features. You can change them later here.'), kindFields(u.founder ?? undefined)],
    work: async f => { await call('founder', { uid: u.uid, on: true, ...kindIn(f) }); await load(); },
  });
}
function setKind(b) {
  ask({
    title: `Kind and features of ${b.name}`, yes: 'Save',
    body: [
      kindFields(b),
      p('It changes for everybody in the club at once. Turning a feature off only hides it: nothing is deleted, and turning it on again brings it all back.', 'muted small'),
      p('A new kind brings its own kinds of equipment and events to choose from. Fees, groups and grades stay as they are: the owner changes those in Settings.', 'muted small')],
    work: async f => { await call('club', { org: b.org, ...kindIn(f) }); await load(); },
  });
}
function enter(u) {
  ask({
    title: `Log in as ${u.email || u.uid}?`, yes: 'Open Chess Club',
    body: [
      p('Chess Club opens in a new tab with this account. You see their club, and what you change is changed for real, in their name.'),
      p('It replaces the account now signed in to Chess Club in this browser. Sign out there when you finish.', 'muted')],
    work: async () => {
      const tab = window.open('about:blank'); // now, while the click still counts; the address comes later
      if (!tab) throw new Error('The browser blocked the new tab. Allow pop-ups for this page.');
      try {
        const { url } = await call('enter', { uid: u.uid });
        tab.opener = null;
        tab.location.replace(url);
      } catch (e) { tab.close(); throw e; }
    },
  });
}
const reset = (u, button) => run(button, async () => {
  const { link } = await call('reset', { uid: u.uid });
  const field = h('input', { readOnly: true, value: link, ariaLabel: 'Link' });
  field.onfocus = () => field.select();
  ask({ title: 'Reset password', yes: 'Close', body: [p(`Send this link to ${u.email}. Whoever opens it can choose a new password, so send it only to them. No message has been sent.`), field] });
});
function disable(u) {
  ask({
    title: `Disable ${u.email || u.uid}?`, yes: 'Disable', danger: true,
    body: [p('They cannot sign in until you enable the account again. A device that is already open may keep working for up to an hour. Nothing is deleted.')],
    work: async () => { await call('disable', { uid: u.uid, on: true }); await load(); },
  });
}
function remove(u) {
  const owned = u.clubs.find(b => b.role === 'owner');
  const others = owned ? owned.people - 1 : 0;
  ask({
    title: `Delete ${u.email || u.uid}?`, yes: 'Delete for good', danger: true,
    body: [
      p('The account is deleted for good. This cannot be undone.'),
      owned && p(`They own “${owned.name}”. If you leave the box unticked, its records stay, but nobody can change its settings or team any more.`, 'note'),
      owned && tick('club', `Also delete “${owned.name}” with all its members, money, equipment, events and games.${others ? ` ${others} more ${others === 1 ? 'person loses' : 'people lose'} access.` : ''}`),
      h('label', {}, `Type ${u.email || u.uid} to confirm`, h('input', { name: 'email', required: true, autocomplete: 'off' }))],
    work: async f => {
      await call('delete', { uid: u.uid, email: f.email.value, club: f.club?.checked === true });
      await load();
    },
  });
}

// ── The forum ────────────────────────────────────────────────────────────
// The clubs of one kind write to each other. Authors remove only their own words; the rest is done here.
let forum = { topics: [], blocked: [] };
const time = s => (s ? new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
/** null from the server: the account is gone. Missing: a server from before emails were looked up; restart it. */
const account = x => (x.email === undefined ? '' : ` (${x.email ?? 'account deleted'})`);
const signed = x => `${x.admin ? 'Moderator (you)' : `${x.by}${account(x)}, ${x.club}`}, ${time(x.at)}${x.edited ? ', edited' : ''}`;
/** What the administrator writes, as clubs see it: signed "Moderator". */
const message = (rows = 6) => h('label', {}, 'Message, signed “Moderator”', h('textarea', { name: 'text', required: true, maxLength: 5000, rows }));
const isBlocked = org => forum.blocked.some(b => b.org === org);

async function loadTopics() {
  forum = await call('forum');
  $('forumCount').textContent = `${forum.topics.length} ${forum.topics.length === 1 ? 'topic' : 'topics'}, the latest 50 of each kind`;
  $('noTopics').hidden = forum.topics.length > 0;
  $('blocked').hidden = !forum.blocked.length;
  $('blocked').replaceChildren(h('strong', {}, 'Blocked from writing:'), ...forum.blocked.map(b => {
    const un = h('button', { type: 'button', textContent: `Unblock ${b.name}` });
    un.onclick = () => run(un, async () => { await call('block', { org: b.org, on: false }); await loadForum(); });
    return un;
  }));
  $('topics').replaceChildren(...forum.topics.map(topicRow));
}
function topicRow(x) {
  const b = (label, work, className = '') => { const e = h('button', { type: 'button', className, textContent: label }); e.onclick = () => work(e); return e; };
  return h('tr', {},
    h('td', {}, h('strong', {}, x.title), h('div', { className: 'muted small' }, signed(x)),
      isBlocked(x.orgId) && h('div', {}, h('span', { className: 'tag bad' }, 'Club blocked'))),
    h('td', {}, K.kinds[x.kind]?.name ?? x.kind), h('td', {}, String(x.replies)), h('td', { className: 'date' }, time(x.lastAt)),
    h('td', {}, h('div', { className: 'acts' },
      b('Read', e => run(e, () => read(x))),
      !x.admin && !isBlocked(x.orgId) && b(`Block ${x.club}`, () => block(x)),
      b('Delete', () => dropTopic(x), 'danger'))));
}
/** The topic and its replies, each of which can be deleted here, and a reply as the moderator. */
async function read(x) {
  const { posts } = await call('posts', { kind: x.kind, topic: x.id });
  const list = h('div', { className: 'posts' }, ...posts.map(r => {
    const del = h('button', { type: 'button', className: 'danger', textContent: 'Delete reply' });
    const box = h('div', {}, p(signed(r), 'muted small'), p(r.text, 'said'), del);
    del.onclick = () => run(del, async () => { await call('unpost', { kind: x.kind, topic: x.id, post: r.id }); box.remove(); await loadForum(); }, $('dialogError'));
    return box;
  }));
  ask({
    title: x.title, yes: 'Reply as Moderator',
    body: [p(signed(x), 'muted small'), p(x.text, 'said'), h('h2', {}, `${posts.length} ${posts.length === 1 ? 'reply' : 'replies'}`), posts.length ? list : p('None.', 'muted'), message(4)],
    work: async f => { await call('say', { kind: x.kind, topic: x.id, text: f.text.value }); await loadForum(); },
  });
}
/** A new topic, in the forum of one kind of club. */
function startTopic() {
  ask({
    title: 'New topic as Moderator', yes: 'Post topic',
    body: [
      h('label', {}, 'Forum', h('select', { name: 'kind' }, ...Object.entries(K.kinds).map(([id, k]) => h('option', { value: id, textContent: k.name })))),
      h('label', {}, 'Title', h('input', { name: 'title', required: true, maxLength: 200, autocomplete: 'off' })),
      message(),
      p('Every club of that kind reads it. Clubs can reply; only you can change or delete it, here.', 'muted small')],
    work: async f => { await call('say', { kind: f.kind.value, title: f.title.value, text: f.text.value }); await loadForum(); },
  });
}
function dropTopic(x) {
  ask({
    title: `Delete “${x.title}”?`, yes: 'Delete for good', danger: true,
    body: [p(`The topic and its ${x.replies} ${x.replies === 1 ? 'reply' : 'replies'} are gone for every club. This cannot be undone.`)],
    work: async () => { await call('unpost', { kind: x.kind, topic: x.id }); await loadForum(); },
  });
}
function block(x) {
  ask({
    title: `Block ${x.club} from the forum?`, yes: 'Block', danger: true,
    body: [
      p('Nobody in this club can start a topic, reply, or change what they wrote. They can still read the forum, and the app tells them they are blocked.'),
      p('What they have written stays. Delete it here if it should go. You can unblock them later.', 'muted')],
    work: async () => { await call('block', { org: x.orgId, on: true }); await loadForum(); },
  });
}

// ── Its history ──────────────────────────────────────────────────────────
// Every edit and deletion, by its author or here, with what was there before it. Kept for good: nothing removes it.
async function loadHistory() {
  const { entries } = await call('history');
  $('historyCount').textContent = `${entries.length} ${entries.length === 1 ? 'change' : 'changes'}, the latest 100`;
  $('noEntries').hidden = entries.length > 0;
  $('entries').replaceChildren(...entries.map(x => h('tr', {},
    h('td', { className: 'date' }, time(x.at)),
    h('td', {}, h('span', { className: `tag ${x.action === 'delete' ? 'bad' : ''}` },
      `${x.action === 'delete' ? 'Deleted' : 'Edited'} ${x.post ? 'reply' : 'topic'}`),
      x.moderator && h('div', { className: 'muted small' }, 'by you, here')),
    h('td', {}, K.kinds[x.kind]?.name ?? x.kind),
    h('td', { className: 'small' }, x.admin ? 'Moderator (you)' : `${x.by}${account(x)}, ${x.club}`, h('div', { className: 'muted' }, `written ${time(x.written)}`)),
    h('td', {}, x.title && h('strong', {}, x.title), p(x.text, 'said')))));
}

$('door').onsubmit = e => {
  e.preventDefault();
  void run($('doorButton'), async () => {
    await call(state.exists ? 'login' : 'setup', { password: $('door').password.value });
    $('door').reset();
    await open();
  });
};
$('logout').onclick = () => run($('logout'), async () => { await call('logout', {}); await open(); });
$('refresh').onclick = () => run($('refresh'), load);
$('new').onclick = create;
$('cancel').onclick = () => $('dialog').close();
$('dialog').onclose = () => $('dialogBody').replaceChildren(); // passwords and links do not linger
$('search').oninput = draw;
$('forumRefresh').onclick = () => run($('forumRefresh'), loadForum);
$('forumNew').onclick = startTopic;
$('historyRefresh').onclick = () => run($('historyRefresh'), loadHistory);
open().catch(e => fail(e));
