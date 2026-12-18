import qrcode from 'qrcode-generator';
import { today } from './dates';
import { digits, plain } from './text';
import type { ClubEvent, Org, Player, PublicEvent } from './types';

/*
 * The public sign-up page of an event: /signup?k={link}. The link is a secret of 24 letters and digits, so
 * nobody finds an event's page without being given it. Those who sign up leave a request; somebody of the
 * team adds them to the event (matched to a member where possible) or not.
 */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const isLink = (v: string | null | undefined): v is string => /^[A-Za-z0-9]{20,40}$/.test(v ?? '');
export function newLink(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, b => LETTERS[b % LETTERS.length]).join('');
}
export const signupUrl = (link: string, origin = location.origin) => `${origin}/signup?k=${link}`;

/** What the page shows of the event: nothing about who is coming but how many. */
export function publicEventOf(org: Pick<Org, 'id' | 'name' | 'currency' | 'kind'>, e: ClubEvent, day = today()): PublicEvent {
  const taken = (e.people ?? []).filter(Boolean).length;
  const places = e.places ?? 0;
  return {
    orgId: org.id, eventId: e.id, club: org.name, kind: org.kind ?? 'chess', title: e.title, date: e.date, time: e.time, place: e.place,
    fee: e.fee, currency: org.currency, places, taken, open: e.date >= day && (!places || taken < places),
  };
}

/** The member a request is from: the same phone number, or else the one member with the same name. */
export function matchOf(req: { name: string; phone: string }, players: Player[]): string | null {
  const tail = (s: string) => digits(s).slice(-10);
  const phone = tail(req.phone);
  if (phone.length >= 7) {
    const byPhone = players.filter(p => tail(p.phone) === phone);
    if (byPhone.length === 1) return byPhone[0].id;
  }
  const name = plain(req.name).replace(/\s+/g, ' ');
  const byName = name ? players.filter(p => plain(p.name).replace(/\s+/g, ' ') === name) : [];
  return byName.length === 1 ? byName[0].id : null;
}

/** A QR code as one SVG path, one unit a module, with a quiet zone of four around it. */
export function qr(text: string): { size: number; path: string } {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
  return { size: n + 8, path };
}
