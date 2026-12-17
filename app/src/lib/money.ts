import { locale } from './i18n';

/** Money is kept as whole cents everywhere and only written out here. */
export function money(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat(locale(), { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`; // a currency code nobody knows
  }
}
export const toCents = (typed: string | number): number => Math.round(Number(String(typed).replace(',', '.')) * 100) || 0;
export const fromCents = (cents: number): string => (cents ? (cents / 100).toFixed(2) : '');
