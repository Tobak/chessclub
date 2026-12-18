// What each picture of the guide shows, and where its numbers go.
// `go` brings the page into the state to photograph. `marks` has one place per step of
// the topic in src/lib/howto.ts, in the same order; null for a step with nothing to point at.
// `L` gives a label of the app in the language of the picture: always use it, never the Greek or English itself.
// The members and their records come from scripts/seed.mjs.

const btn = (p, name) => p.getByRole('button', { name, exact: true }).first();
const nav = (p, name) => p.locator('.rail').getByRole('link', { name, exact: true });
const panel = (p, title) => p.locator('section.panel').filter({ has: p.getByRole('heading', { name: title, exact: true }) }).first();
const top = async (p, where) => { await where.evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 75)); };
// The address of the machine the pictures were taken on would only confuse; and a message that just came would cover things.
const tidy = async p => {
  await p.locator('input[readonly]').evaluateAll((all, here) => all.forEach(e => { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set; set.call(e, e.value.replaceAll(here, 'https://chessclub.example.com')); }), new URL(p.url()).origin);
  await p.locator('.toasts').evaluate(e => { e.style.display = 'none'; }).catch(() => undefined);
};
const figure = (p, name) => p.locator('dl.figures > div').filter({ has: p.locator('dt', { hasText: name }) }).first();

export const SHOTS = {
  start: {
    go: async (p, L) => { await p.goto('/settings'); await btn(p, L('Save fees')).waitFor(); },
    marks: (p, L) => [nav(p, L('Settings')), p.getByLabel(L('Days to pay a fee')), p.getByLabel(L('Printed under the name on receipts')), btn(p, L('Save club')), btn(p, L('Add a fee')), btn(p, L('Save fees'))],
  },
  overview: {
    go: async (p, L) => { await p.goto('/'); await panel(p, L('Who owes fees')).locator('li').nth(1).waitFor(); },
    marks: (p, L) => [figure(p, L('The club has')), panel(p, L('Who owes fees')).locator('h2'), panel(p, L('Coming up')).locator('h2'), btn(p, L('Payment')), btn(p, L('Expense')), btn(p, L('Result'))],
  },
  members: {
    go: async p => { await p.goto('/members'); await p.locator('tbody tr').nth(8).waitFor(); },
    marks: (p, L) => [btn(p, L('New member')), null, btn(p, L('Import')), p.getByLabel(L('Find a member')).last(), p.locator('.filters select').first(), p.locator('tbody tr').first().getByRole('link').first()],
  },
  member: {
    go: async (p, L) => { await p.goto('/member?id=demo-p3'); await panel(p, L('Charges')).locator('li').nth(2).waitFor(); },
    marks: (p, L) => [p.locator('.head .btn.primary'), btn(p, L('Charge')), p.locator('.head').getByRole('link', { name: L('Remind') }), panel(p, L('Charges')).getByRole('button', { name: L('Cancel'), exact: true }).first(), btn(p, L('Edit')), null],
  },
  fees: {
    go: async p => { await p.goto('/fees'); await p.locator('tbody tr').nth(1).waitFor(); },
    marks: (p, L) => [panel(p, L('Regular fees')).locator('.btn.primary').first(), btn(p, L('Charge members')), p.locator('tbody').getByRole('button', { name: L('Payment'), exact: true }).first(), p.locator('tbody .tag.red').first(), btn(p, L('Export'))],
  },
  money: {
    go: async p => { await p.goto('/money'); await p.locator('tbody tr').nth(8).waitFor(); },
    marks: (p, L) => [btn(p, L('Income')), btn(p, L('Expense')), btn(p, L('Move money')), p.getByLabel(L('Search the ledger')), figure(p, L('To pay back to members')), p.locator('tbody tr').first().locator('button.link')],
  },
  equipment: {
    go: async p => { await p.goto('/equipment'); await p.locator('tbody tr').nth(3).waitFor(); },
    marks: (p, L) => [btn(p, L('New equipment')), p.locator('tbody tr').filter({ has: p.locator('td a') }).first().locator('td a').first(), p.getByLabel(L('Condition')), btn(p, L('Export'))],
  },
  events: {
    go: async (p, L) => { await p.goto('/events'); await p.getByRole('link', { name: 'Τουρνουά blitz' }).first().click(); await btn(p, L('Pairings')).waitFor(); },
    marks: (p, L) => [nav(p, L('Events')), btn(p, L('Edit')), btn(p, L('Charge entry fee')), btn(p, L('Pairings')), btn(p, L('Result'))],
  },
  tournament: {
    go: async p => { await p.goto('/event?id=demo-cup'); await p.locator('table.boards tbody tr').nth(3).waitFor(); },
    marks: (p, L) => [null, p.locator('.rounds'), p.locator('select.mark:not(.set)').first(), null, panel(p, L('Standings')).locator('h2'), btn(p, L('Withdraw')), btn(p, L('Print pairings'))],
  },
  games: {
    go: async p => { await p.goto('/games'); await p.locator('tbody tr').nth(8).waitFor(); },
    marks: (p, L) => [btn(p, L('New result')), panel(p, L('Ranking')).locator('h2'), panel(p, L('Results')).locator('tbody tr').first().locator('.small.num').nth(1), panel(p, L('Results')).getByRole('button', { name: L('Edit') }).first()],
  },
  signups: {
    go: async (p, L) => { await p.goto('/event?id=demo-blitz'); await panel(p, L('Who is coming')).locator('li').nth(3).waitFor(); },
    marks: (p, L) => [btn(p, L('Edit')), btn(p, L('Sign-ups')), panel(p, L('Who is coming')).locator('h2'), btn(p, L('Charge entry fee'))],
  },
  signuplink: {
    go: async (p, L) => {
      await p.goto('/event?id=demo-blitz');
      await panel(p, L('Signed up on the page')).locator('li').nth(1).waitFor();
      await btn(p, L('Sign-up link')).click();
      await p.locator('dialog .qr').waitFor();
    },
    marks: (p, L) => [null, btn(p, L('Copy')), p.locator('dialog .qr'), null, btn(p, L('Stop the link'))],
  },
  attendance: {
    go: async p => { await p.goto('/attendance'); await p.locator('.picks.register label').nth(2).waitFor(); },
    marks: (p, L) => [null, p.getByLabel(L('Group')), p.locator('.picks.register'), btn(p, L('Save attendance')), p.locator('section.panel').nth(1).locator('h2')],
  },
  grades: {
    go: async p => { await p.goto('/grades'); await p.locator('tbody tr').nth(5).waitFor(); },
    marks: (p, L) => [null, btn(p, L('Record a grading')), btn(p, L('Passed the next')), p.locator('.filters select'), panel(p, L('Latest gradings')).locator('h2')],
  },
  reports: {
    go: async p => { await p.goto('/reports'); await p.locator('tbody tr').nth(8).waitFor(); },
    marks: (p, L) => [p.locator('.head select'), figure(p, L('Income')), panel(p, L('By month')).locator('h2'), btn(p, L('Print')), btn(p, L('Export'))],
  },
  forum: {
    go: async p => { await p.goto('/forum'); await p.locator('section.panel .list li').nth(3).waitFor(); },
    marks: (p, L) => [nav(p, L('Forum')), btn(p, L('New topic')), p.locator('section.panel .list li').first().getByRole('link'), null, null],
  },
  kind: {
    go: async (p, L) => { await p.goto('/settings'); const box = panel(p, L('Kind of club and features')); await box.locator('.features').waitFor(); await top(p, box); },
    marks: (p, L) => [panel(p, L('Kind of club and features')).locator('p.row').first(), panel(p, L('Kind of club and features')).locator('.features li').first(), null],
  },
  public: {
    go: async (p, L) => {
      await p.goto('/settings');
      const on = p.getByLabel(L('Anyone with the link can open it'));
      await on.waitFor();
      if (!await on.isChecked()) { await on.check(); await btn(p, L('Save public page')).click(); }
      await p.locator('input[readonly]').first().waitFor();
      await top(p, panel(p, L('Public page')));
      await tidy(p);
    },
    marks: (p, L) => [p.getByLabel(L('Anyone with the link can open it')), p.getByLabel(L('About the club: when you meet, how to join')), btn(p, L('Save public page')), p.locator('input[readonly]').first()],
  },
  team: {
    go: async (p, L) => { await p.goto('/settings'); const mail = p.getByLabel(L('Email of a colleague')); await mail.waitFor(); await mail.fill('tamias@example.com'); await top(p, panel(p, L('Team'))); await tidy(p); },
    marks: (p, L) => [p.getByLabel(L('Email of a colleague')), p.getByLabel(L('What they can do')), btn(p, L('Invite'))],
  },
  backup: {
    go: async (p, L) => { await p.goto('/settings'); const b = btn(p, L('Download a copy')); await b.waitFor(); await p.waitForTimeout(800); await b.scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await tidy(p); },
    marks: (p, L) => [btn(p, L('Download a copy')), btn(p, L('Sign out')), p.locator('.top .langs')],
  },
  offline: {
    // Only this page is told it is offline: the next picture loads a fresh one, online again.
    go: async p => {
      await p.goto('/members'); await p.locator('tbody tr').nth(8).waitFor();
      await p.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); dispatchEvent(new Event('offline')); });
      await p.locator('.top .offline').waitFor(); await tidy(p);
    },
    marks: (p, L) => [null, p.locator('.top .offline'), null, btn(p, L('Sign out')), null, null],
  },
};
