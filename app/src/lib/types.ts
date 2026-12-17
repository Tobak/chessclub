import type { Timestamp } from 'firebase/firestore';

export type Role = 'owner' | 'staff' | 'viewer';
export type Every = 'month' | 'quarter' | 'year';
/** What a kind of member pays, and how often. Money is always whole cents. */
export interface Plan { id: string; name: string; cents: number; every: Every }

export interface Org {
  id: string;
  name: string;
  ownerId: string;
  currency: string;
  details: string; // address, tax number: printed on receipts
  dueDays: number; // how long members have to pay a fee
  plans: Plan[];
}
/** Somebody who runs the club and signs in. The club's members are `Player`s, and never do. */
export interface Member { id: string; name: string; email: string; role: Role; inviteId?: string }
export interface Invite { id: string; email: string; role: Role; usedBy: string | null; createdAt?: Timestamp }

/** What every synced record carries. `deleted` marks a tombstone: the content is gone, the id stays. */
export interface Base {
  id: string;
  deleted?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
export interface Player extends Base {
  name: string;
  email: string;
  phone: string;
  birthYear: number | null;
  guardian: string; // for children: who to speak to
  joined: string; // yyyy-mm-dd
  active: boolean;
  planId: string | null;
  startRating: number;
  listed: boolean; // agreed to have their name on the public page
  notes: string;
  guest?: boolean; // came from outside to play in a tournament
}
/** Written once, then only cancelled: lib/finance.ts. */
interface Voidable { void: boolean; voidReason?: string; voidBy?: string; voidById?: string; byId: string; byName: string }
/** What a member was asked to pay. */
export interface Charge extends Base, Voidable {
  playerId: string;
  text: string;
  cents: number;
  date: string;
  due: string;
  planId: string | null;
  period: string | null; // 2026, 2026-Q4 or 2026-12
}
export type Purse = 'cash' | 'bank';
/** One line of the club's ledger. */
export interface Entry extends Base, Voidable {
  kind: 'in' | 'out' | 'move';
  cents: number;
  date: string;
  category: string;
  text: string;
  party: string; // the shop, the sponsor
  ref: string; // number of the receipt or the transfer
  purse: Purse; // for a move: where it came from. It goes to the other one.
  playerId: string | null; // only for FEES and REFUND: these change what the member owes
  paidBy: string | null; // a member who paid for the club out of their own pocket
  refundedOn: string | null; // when the club gave it back to them
}
export interface Item extends Base {
  name: string;
  kind: string;
  qty: number;
  place: string;
  condition: string;
  boughtOn: string | null;
  entryId: string | null; // the expense it was bought with
  lentTo: string | null;
  lentOn: string | null;
  notes: string;
}
export interface ClubEvent extends Base {
  title: string;
  kind: string;
  date: string;
  time: string; // 19:30, or ''
  place: string;
  fee: number; // cents
  open: boolean; // shown on the public page
  notes: string;
}
export type Result = '1-0' | '0-1' | '1/2' | '0-0'; // '0-0': neither of them came
export interface Game extends Base {
  whiteId: string;
  blackId: string;
  result: Result;
  date: string;
  eventId: string | null;
  rated: boolean;
  forfeit?: boolean; // decided without being played
  round?: number; // of a tournament: lib/tournament.ts
}

export interface Entrant { id: string; rating: number; out: boolean }
export interface Pair { w: string; b: string }
/** Not playing in a round, for half a point or none. */
export interface Sit { id: string; half: boolean }
export interface Round { pairs: Pair[]; bye: string | null; sit: Sit[] }
export type System = 'swiss' | 'robin' | 'double';
/** Who plays whom in an event, under the id of the event. The results are in the games. */
export interface Tournament extends Base {
  system: System;
  rounds: number;
  rated: boolean;
  players: Entrant[];
  pairings: Round[];
}

export interface Collections {
  players: Player;
  charges: Charge;
  money: Entry;
  items: Item;
  events: ClubEvent;
  games: Game;
  tournaments: Tournament;
}
export type CollectionName = keyof Collections;
export const COLLECTIONS: CollectionName[] = ['players', 'charges', 'money', 'items', 'events', 'games', 'tournaments'];

/** What anybody can read at /club. Kept up to date by components/publish.tsx. */
export interface PublicClub {
  name: string;
  enabled: boolean;
  intro: string;
  events: { title: string; kind: string; date: string; time: string; place: string; fee: number }[];
  ranking: { name: string; rating: number; games: number }[];
  currency: string;
  tournaments?: PublicTournament[];
}
/** A name is null when that player has not agreed to be shown. */
export interface PublicTournament {
  title: string;
  date: string;
  round: number;
  rounds: number;
  pairs: { white: string | null; black: string | null; bye: boolean; result: string }[];
  table: { place: number; name: string | null; points: number }[];
}

/* Kept in the data as written here, and shown in the reader's language. */
export const FEES = 'Member fees';
export const REFUND = 'Refund to member';
export const OPENING = 'Opening balance';
export const MOVE = 'Transfer';
export const INCOME = [FEES, 'Donation', 'Sponsorship', 'Grant', 'Event takings', OPENING, 'Other income'] as const;
export const EXPENSES = ['Equipment', 'Rent', 'Federation fees', 'Prizes', 'Travel', 'Coaching', 'Refreshments', 'Printing', 'Bank charges', REFUND, 'Other expense'] as const;
export const ITEM_KINDS = ['Board', 'Pieces', 'Clock', 'Book', 'Trophy', 'Other'] as const;
export const CONDITIONS = ['Good', 'Worn', 'Broken'] as const;
export const EVENT_KINDS = ['Club night', 'Tournament', 'Lesson', 'Team match', 'Other'] as const;
export const DEFAULT_ORG: Omit<Org, 'id' | 'name' | 'ownerId'> = {
  currency: 'EUR',
  details: '',
  dueDays: 14,
  plans: [
    { id: 'adult', name: 'Adults', cents: 1500, every: 'month' },
    { id: 'junior', name: 'Juniors', cents: 1000, every: 'month' },
  ],
};
