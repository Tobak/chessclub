import { expect, test } from 'vitest';
import { isLink, matchOf, newLink, publicEventOf, qr, signupUrl } from '@/lib/signup';
import type { ClubEvent, Player } from '@/lib/types';

const event = (more: Partial<ClubEvent> = {}): ClubEvent =>
  ({ id: 'e1', title: 'Trip', kind: 'Hike', date: '2026-05-10', time: '08:00', place: 'Square', fee: 1500, open: false, notes: 'private', ...more }) as ClubEvent;
const player = (id: string, name: string, phone = ''): Player => ({ id, name, phone } as Player);
const org = { id: 'o', name: 'Club', currency: 'EUR', kind: 'hiking' as const };

test('links are long, random and checked', () => {
  const a = newLink(), b = newLink();
  expect(isLink(a)).toBe(true);
  expect(a).not.toBe(b);
  for (const bad of ['', 'short', `${a}/x`, null, undefined, 'a'.repeat(41)]) expect(isLink(bad)).toBe(false);
  expect(signupUrl(a, 'https://x.test')).toBe(`https://x.test/signup?k=${a}`);
});
test('the page shows the event and how many come, never who, and closes when past or full', () => {
  const p = publicEventOf(org, event({ people: ['a', 'b', ''], places: 3 }), '2026-05-01');
  expect(p).toEqual({ orgId: 'o', eventId: 'e1', club: 'Club', kind: 'hiking', title: 'Trip', date: '2026-05-10', time: '08:00', place: 'Square',
    fee: 1500, currency: 'EUR', places: 3, taken: 2, open: true });
  expect(publicEventOf(org, event({ people: ['a', 'b', 'c'], places: 3 }), '2026-05-01').open).toBe(false);
  expect(publicEventOf(org, event({ people: ['a'] }), '2026-05-10').open).toBe(true); // on the day itself
  expect(publicEventOf(org, event(), '2026-05-11').open).toBe(false);
  expect(publicEventOf({ ...org, kind: undefined }, event(), '2026-05-01').kind).toBe('chess');
});
test('a request finds its member by phone, or by a name only one member has', () => {
  const people = [player('m', 'Μαρία Παπά', '+30 690 111 2233'), player('n', 'Νίκος Λάμπρου'), player('k1', 'Κώστας Ηλιού'), player('k2', 'Κώστας  ηλιου')];
  expect(matchOf({ name: 'Maria', phone: '6901112233' }, people)).toBe('m');
  expect(matchOf({ name: 'νικος λαμπρου ', phone: '' }, people)).toBe('n');
  expect(matchOf({ name: 'Κώστας Ηλιού', phone: '' }, people)).toBe(null); // two of them
  expect(matchOf({ name: 'Somebody', phone: '123' }, people)).toBe(null);
});
test('the QR code is square, with a quiet zone, and grows with the text', () => {
  const short = qr('https://x.test/signup?k=abc');
  expect((short.size - 8 - 17) % 4).toBe(0); // 21, 25, 29… modules, and four on each side
  expect(short.path.startsWith('M4 4h1v1h-1z')).toBe(true); // the finder pattern's corner
  expect(qr(`https://chessclub-9d3a0.web.app/signup?k=${'a'.repeat(24)}`).size).toBeGreaterThan(short.size);
});
