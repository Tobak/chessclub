import { say, type Key } from './i18n';
import type { Org, Plan } from './types';

/*
 * One app for several kinds of club. The kind of a club decides what it starts with (fees, groups,
 * the kinds of equipment and events it is offered), its icon, and which modules are on.
 * Only the administrator sets the kind and the modules (the admin panel, ../admin): a founder is let in
 * with a kind, and firestore.rules keeps the owner from changing either. The names and default modules
 * are repeated in admin/kinds.json, and a test checks that both say the same.
 * A club made before there were kinds has none, and is a chess club.
 */
export const KIND_IDS = ['chess', 'cultural', 'martial', 'band', 'hiking', 'parents'] as const;
export type Kind = (typeof KIND_IDS)[number];
export const MODULE_IDS = ['games', 'grades', 'attendance', 'signups'] as const;
export type Module = (typeof MODULE_IDS)[number];

interface KindInfo {
  name: Key;
  modules: Module[];
  /** Offered for equipment and events. Kept in the data in English, shown in the reader's language. */
  items: Key[];
  events: Key[];
  plans: (Omit<Plan, 'name'> & { name: Key })[];
  groups: Key[];
  /** Costumes, uniforms, harnesses: equipment has a size. */
  sizes: boolean;
}

export const KINDS: Record<Kind, KindInfo> = {
  chess: {
    name: 'Chess club', modules: ['games'],
    items: ['Board', 'Pieces', 'Clock', 'Book', 'Trophy', 'Other'],
    events: ['Club night', 'Tournament', 'Lesson', 'Team match', 'Other'],
    plans: [{ id: 'adult', name: 'Adults', cents: 1500, every: 'month' }, { id: 'junior', name: 'Juniors', cents: 1000, every: 'month' }],
    groups: [], sizes: false,
  },
  cultural: {
    name: 'Cultural association', modules: ['attendance', 'signups'],
    items: ['Costume', 'Shoes', 'Accessory', 'Instrument', 'Sound equipment', 'Prop', 'Other'],
    events: ['Rehearsal', 'Performance', 'Festival', 'Excursion', 'General meeting', 'Other'],
    plans: [{ id: 'member', name: 'Member fee', cents: 2000, every: 'year' }, { id: 'dance', name: 'Dance lessons', cents: 2500, every: 'month' }],
    groups: ['Children’s dance group', 'Adults’ dance group'], sizes: true,
  },
  martial: {
    name: 'Martial arts school', modules: ['grades', 'attendance'],
    items: ['Mats', 'Pads and shields', 'Gloves', 'Protective gear', 'Uniform', 'Trophy', 'Other'],
    events: ['Training', 'Grading exam', 'Competition', 'Seminar', 'Other'],
    plans: [{ id: 'adult', name: 'Adults', cents: 4000, every: 'month' }, { id: 'junior', name: 'Juniors', cents: 3500, every: 'month' }],
    groups: ['Children', 'Adults'], sizes: true,
  },
  band: {
    name: 'Band or choir', modules: ['attendance'],
    items: ['Wind instrument', 'Brass instrument', 'Percussion', 'Strings', 'Uniform', 'Music stand', 'Sheet music', 'Other'],
    events: ['Rehearsal', 'Concert', 'Parade', 'General meeting', 'Other'],
    plans: [{ id: 'member', name: 'Member fee', cents: 1000, every: 'month' }],
    groups: ['Band', 'Choir'], sizes: true,
  },
  hiking: {
    name: 'Hiking club', modules: ['signups'],
    items: ['Rope', 'Helmet', 'Harness', 'Tent', 'Crampons', 'Ice axe', 'First aid kit', 'Other'],
    events: ['Hike', 'Climb', 'Ski trip', 'Course', 'General meeting', 'Other'],
    plans: [{ id: 'member', name: 'Member fee', cents: 3000, every: 'year' }],
    groups: [], sizes: true,
  },
  parents: {
    name: 'Parents’ association', modules: ['signups'],
    items: ['Equipment', 'Supplies', 'Book', 'Other'],
    events: ['General meeting', 'Board meeting', 'School event', 'Excursion', 'Fundraiser', 'Other'],
    plans: [{ id: 'family', name: 'Family fee', cents: 1000, every: 'year' }],
    groups: [], sizes: false,
  },
};

export const MODULES: Record<Module, { name: Key; about: Key }> = {
  games: { name: 'Games, ratings and tournaments', about: 'Results, an Elo ranking, and Swiss or round robin pairings.' },
  grades: { name: 'Grades and exams', about: 'Belts or levels: who holds which, and when they passed.' },
  attendance: { name: 'Groups and attendance', about: 'Classes, sections or voices, and who came to each session.' },
  signups: { name: 'Sign-ups for events', about: 'Who is coming to a trip or performance, with a limit on places.' },
};

type Kinded = Pick<Org, 'kind' | 'modules'>;
export const kindOf = (o: Kinded): Kind => (o.kind && (KIND_IDS as readonly string[]).includes(o.kind) ? o.kind : 'chess');
export const modulesOf = (o: Kinded): Module[] => o.modules ?? KINDS[kindOf(o)].modules;
export const uses = (o: Kinded, m: Module): boolean => modulesOf(o).includes(m);
/** Its picture, a square in the colours of the app: public/icon.svg for chess, public/icons/{kind}.svg for the rest. */
export const iconOf = (o: Kinded): string => (kindOf(o) === 'chess' ? '/icon.svg' : `/icons/${kindOf(o)}.svg`);

/** A list to choose from, with what a record already holds kept in it, even if it is from another kind. */
export const withCurrent = (list: readonly string[], current?: string | null): string[] =>
  current && !list.includes(current) ? [...list, current] : [...list];

export const DEFAULT_RANKS: Key[] = [
  'White belt', 'Yellow belt', 'Orange belt', 'Green belt', 'Blue belt', 'Purple belt', 'Brown belt',
  'Black belt, 1st dan', 'Black belt, 2nd dan', 'Black belt, 3rd dan',
];
/** The ladder of grades, lowest first. Until the owner sets one, the belts of most styles. */
export const ranksOf = (o: Pick<Org, 'ranks'>) => o.ranks ?? DEFAULT_RANKS.map((r, i) => ({ id: `r${i}`, name: say(r) }));
export const groupsOf = (o: Pick<Org, 'groups'>) => o.groups ?? [];

/** What a new club of this kind starts with, in the language on screen. */
export function startOf(kind: Kind): Pick<Org, 'kind' | 'plans' | 'groups'> {
  const k = KINDS[kind];
  return { kind, plans: k.plans.map(p => ({ ...p, name: say(p.name) })), groups: k.groups.map((g, i) => ({ id: `g${i}`, name: say(g) })) };
}
