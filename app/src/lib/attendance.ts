import type { Attendance } from './types';

/** One session a day for each group, so two devices taking the register on the same day write the same record. */
export const sessionId = (groupId: string, date: string) => `${groupId}_${date}`;
export const sessionOf = (list: Attendance[], groupId: string, date: string) => list.find(a => a.groupId === groupId && a.date === date);

export interface Rate { came: number; of: number }
/**
 * How often each member came to the last `n` sessions of a group, up to `until`.
 * Only sessions since they joined count against them.
 */
export function rates(list: Attendance[], groupId: string, joined: Map<string, string>, until: string, n = 10): { sessions: Attendance[]; of: Map<string, Rate> } {
  const sessions = list.filter(a => a.groupId === groupId && a.date <= until).sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
  const of = new Map<string, Rate>();
  for (const [id, since] of joined) {
    const held = sessions.filter(s => s.date >= since);
    of.set(id, { came: held.filter(s => s.present.includes(id)).length, of: held.length });
  }
  return { sessions, of };
}
export const percent = (r?: Rate) => (r && r.of ? Math.round((100 * r.came) / r.of) : null);
