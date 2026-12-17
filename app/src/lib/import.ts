import { fromTyped, isYmd, today } from './dates';
import { el } from './el';
import { t, type Key } from './i18n';
import { START } from './rating';
import { plain } from './text';
import type { Plan, Player } from './types';

/** What the members file holds, in this order. Each heading is read in English or Greek; the rest of the columns are ignored. */
const COLUMNS = [
  { field: 'name', key: 'Name', also: ['full name', 'ονοματεπωνυμο'] },
  { field: 'phone', key: 'Phone', also: ['mobile', 'κινητο'] },
  { field: 'email', key: 'Email', also: ['e-mail'] },
  { field: 'birthYear', key: 'Year of birth', also: [] },
  { field: 'guardian', key: 'Parent or guardian, and how to reach them', also: ['guardian', 'parent', 'κηδεμονας', 'γονεας'] },
  { field: 'joined', key: 'Joined on', also: [] },
  { field: 'plan', key: 'Fee', also: [] },
  { field: 'startRating', key: 'Rating to start from', also: [] },
  { field: 'listed', key: 'On the public page (yes or no)', also: [] },
  { field: 'notes', key: 'Notes', also: [] },
] as const satisfies readonly { field: string; key: Key; also: string[] }[];
type Field = (typeof COLUMNS)[number]['field'];

export const MAX_ROWS = 2000;

export type NewPlayer = Omit<Player, 'id' | 'createdAt' | 'updatedAt' | 'deleted'>;
export interface Problem { line: number; key: Key; put?: Record<string, string | number> }
export interface Read { add: NewPlayer[]; problems: Problem[]; known: string[] }

/** The headings of the file to fill in, in the language on screen. */
export const templateRows = (): string[][] => [COLUMNS.map(c => t(c.key))];

const YES = ['yes', 'y', 'ναι', 'ν', 'x', '1', 'true'];
const NO = ['no', 'n', 'οχι', 'ο', '0', 'false', ''];

/** Reads a members file, as parseCsv(text, true) gives it. Rows with a mistake are left out and said why; somebody already in the club is not added twice. */
export function readMembers(rows: string[][], plans: Plan[], existing: Player[], now = today()): Read {
  const out: Read = { add: [], problems: [], known: [] };
  const names = (c: (typeof COLUMNS)[number]) => [c.key, el[c.key], ...c.also].map(plain);
  const at = new Map<Field, number>();
  (rows[0] ?? []).forEach((h, i) => {
    const col = COLUMNS.find(c => names(c).includes(plain(h)));
    if (col && !at.has(col.field)) at.set(col.field, i);
  });
  if (!at.has('name')) { out.problems.push({ line: 1, key: 'The first line must hold the headings of the template, with at least “Name”.' }); return out; }
  if (rows.length - 1 > MAX_ROWS) { out.problems.push({ line: 1, key: 'At most {n} members at a time.', put: { n: MAX_ROWS } }); return out; }

  const seen = new Set(existing.filter(p => !p.deleted).map(p => plain(p.name)));
  const year = Number(now.slice(0, 4));
  rows.slice(1).forEach((row, i) => {
    const line = i + 2;
    const get = (f: Field) => (at.has(f) ? (row[at.get(f)!] ?? '').trim() : '');
    const bad = (key: Key, put?: Problem['put']) => { out.problems.push({ line, key, put }); };
    if (row.every(x => !x.trim())) return;
    const name = get('name').replace(/\s+/g, ' ');
    if (!name) return bad('No name.');
    if (seen.has(plain(name))) { out.known.push(name); return; }

    const by = get('birthYear');
    const birthYear = by ? Number(by) : null;
    if (birthYear !== null && !(Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= year)) return bad('“{value}” is not a year of birth.', { value: by });

    const j = get('joined');
    const joined = !j ? now : isYmd(j) ? j : fromTyped(j, true);
    if (!joined) return bad('“{value}” is not a date. Write it as 31/12/2026.', { value: j });

    const fee = get('plan');
    const plan = plans.find(p => plain(p.name) === plain(fee));
    const none = [t('Pays no regular fee'), 'Pays no regular fee', el['Pays no regular fee'], '-'].map(plain).includes(plain(fee));
    if (fee && !plan && !none) return bad('There is no fee called “{value}”. Add it in Settings, or write one of: {plans}.', { value: fee, plans: plans.map(p => p.name).join(', ') });

    const r = get('startRating');
    const startRating = r ? Number(r) : START;
    if (!(Number.isInteger(startRating) && startRating >= 100 && startRating <= 4000)) return bad('“{value}” is not a rating from 100 to 4000.', { value: r });

    const l = plain(get('listed'));
    if (!YES.includes(l) && !NO.includes(l)) return bad('Write yes or no for the public page, not “{value}”.', { value: get('listed') });

    seen.add(plain(name));
    out.add.push({
      name: name.slice(0, 200), phone: get('phone').slice(0, 60), email: get('email').slice(0, 200), birthYear,
      guardian: get('guardian').slice(0, 300), joined, active: true, planId: fee ? plan?.id ?? null : plans[0]?.id ?? null,
      startRating, listed: YES.includes(l), notes: get('notes').slice(0, 5000),
    });
  });
  return out;
}
