/** For comparing: no case, no accents, so "Μαρια" finds "Μαρία". */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const digits = (s: string) => s.replace(/\D/g, '');
export const matches = (query: string, ...fields: (string | undefined | null)[]) => {
  const all = plain(fields.filter(Boolean).join(' '));
  return plain(query).split(/\s+/).every(word => all.includes(word));
};

/** Finds a number however either side is written: spaces, dashes, and +30 or 0030 that only one of them has. */
export function phoneMatches(query: string, phone: string): boolean {
  const typed = digits(query);
  const kept = digits(phone);
  if (typed.length < (/\p{L}/u.test(query) ? 4 : 3)) return false; // "Room 104" is hardly a phone
  const abroad = /^\s*(\+|00)/.test(query);
  const asked = typed.replace(/^00/, '');
  return kept.includes(typed) || (asked.length >= 3 && kept.includes(asked)) || (kept.length >= 7 && asked.endsWith(kept))
    || (abroad && asked.startsWith('30') && asked.length >= 5 && kept.startsWith(asked.slice(2)));
}

export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const mailto = (email: string, subject = '', body = '') =>
  `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
