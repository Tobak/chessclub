import { describe, expect, test } from 'vitest';
import { decodeText, parseCsv, toCsv, toExcel } from '@/lib/csv';
import { readMembers, templateRows } from '@/lib/import';
import type { Plan, Player } from '@/lib/types';

const plans: Plan[] = [{ id: 'adult', name: 'Adults', cents: 1500, every: 'month' }, { id: 'junior', name: 'Juniors', cents: 1000, every: 'month' }];
const old = { id: 'p1', name: 'Ελένη Παππά', email: '', phone: '', birthYear: null, guardian: '', joined: '2025-01-01', active: true, planId: 'adult', startRating: 1200, listed: false, notes: '' } as Player;
const NOW = '2026-12-18';

describe('importing members', () => {
  test('the template reads back as an empty list', async () => {
    const bytes = new Uint8Array(await toExcel(templateRows()).arrayBuffer());
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xfe]);
    const rows = parseCsv(decodeText(bytes), true);
    expect(rows[0]).toHaveLength(10);
    // Quoted, so a spreadsheet told to split on spaces too (LibreOffice remembers its last choice) keeps each heading whole.
    expect(decodeText(bytes).split('\r\n')[0]).toMatch(/^"Όνομα"\t"Τηλέφωνο"\t"Email"\t"Έτος γέννησης"\t"Γονέας ή κηδεμόνας και στοιχεία επικοινωνίας"\t/);
    expect(readMembers(rows, plans, [], NOW)).toEqual({ add: [], problems: [], known: [] });
  });

  test('reads a file as Excel saves it: UTF-16 with tabs, UTF-8, or the Greek code page', async () => {
    const back = (bytes: Uint8Array) => readMembers(parseCsv(decodeText(bytes), true), plans, [], NOW).add.map(p => p.name);
    const tabbed = new Uint8Array(await toExcel([['Όνομα', 'Τηλέφωνο'], ['Νίκος, ο μικρός', '69']]).arrayBuffer());
    expect(back(tabbed)).toEqual(['Νίκος, ο μικρός']);
    expect(back(new TextEncoder().encode(toCsv([['Όνομα'], ['Άννα']], ';')))).toEqual(['Άννα']);
    const greek = Uint8Array.from([0xcf, 0xed, 0xef, 0xec, 0xe1, 0x0d, 0x0a, 0xc1, 0xed, 0xed, 0xe1]); // "Ονομα\r\nΑννα" in windows-1253
    expect(back(greek)).toEqual(['Αννα']);
  });

  test('reads English or Greek headings, in any order, with defaults for what is left empty', () => {
    const rows = parseCsv('Συνδρομή;Όνομα;Μέλος από;Έτος γέννησης;Στη δημόσια σελίδα (ναι ή όχι)\n'
      + 'juniors;  Νίκος   Ζερβός ;5/9/2024;2014;ναι\n;Άννα Λάμπρου;;;\nΧωρίς τακτική συνδρομή;Κώστας Ρήγας;2025-02-01;;όχι\n', true);
    const { add, problems } = readMembers(rows, plans, [], NOW);
    expect(problems).toEqual([]);
    expect(add.map(p => [p.name, p.planId, p.joined, p.birthYear, p.listed, p.startRating, p.active])).toEqual([
      ['Νίκος Ζερβός', 'junior', '2024-09-05', 2014, true, 1200, true],
      ['Άννα Λάμπρου', 'adult', NOW, null, false, 1200, true],
      ['Κώστας Ρήγας', null, '2025-02-01', null, false, 1200, true],
    ]);
  });

  test('leaves out those already in the club, and names twice in the file', () => {
    const r = readMembers(parseCsv('Name,Phone\nελενη παππα,1\nNew One,2\nnew  one,3\n', true), plans, [old], NOW);
    expect(r.add.map(p => p.phone)).toEqual(['2']);
    expect(r.known).toEqual(['ελενη παππα', 'new one']);
  });

  test('a line with a mistake is left out and said why; the rest come in', () => {
    const r = readMembers(parseCsv('Name,Year of birth,Joined on,Fee,Rating to start from,On the public page (yes or no)\n'
      + ',,,,,\nA,1850,,,,\nB,,31/02/2026,,,\nC,,,Seniors,,\nD,,,,50,\nE,,,,,maybe\nF,2000,1/1/2020,Adults,1650,yes\n', true), plans, [], NOW);
    expect(r.add.map(p => p.name)).toEqual(['F']);
    expect(r.problems.map(p => [p.line, p.key])).toEqual([
      [3, '“{value}” is not a year of birth.'], [4, '“{value}” is not a date. Write it as 31/12/2026.'],
      [5, 'There is no fee called “{value}”. Add it in Settings, or write one of: {plans}.'],
      [6, '“{value}” is not a rating from 100 to 4000.'], [7, 'Write yes or no for the public page, not “{value}”.'],
    ]);
  });

  test('a file without a name column is refused as a whole', () => {
    const r = readMembers(parseCsv('Phone,Email\n1,a@b.c\n', true), plans, [], NOW);
    expect([r.add.length, r.problems.length]).toEqual([0, 1]);
  });
});
