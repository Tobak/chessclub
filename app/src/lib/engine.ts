/*
 * Swiss pairings by the FIDE Dutch system, worked out in the browser by BBP Pairings
 * (public/engine, see the README there). It is asked in TRF, the text format FIDE uses for tournament reports.
 */
interface Engine {
  stringToNewUTF8(s: string): number;
  UTF8ToString(p: number): string;
  getValue(p: number, type: string): number;
  _malloc(n: number): number;
  _free(p: number): void;
  _bbp_pair_dutch(input: number, output: number, error: number): number;
  _bbp_free(p: number): void;
}
type Factory = () => Promise<Engine>;

const URL_OF = '/engine/bbp.mjs';
let factory: Factory = async () => (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ URL_OF)).default();
let engine: Promise<Engine> | null = null;
/** For the tests, which have no web server to load it from. */
export function useFactory(f: Factory): void { factory = f; engine = null; }

export class NoPairing extends Error {}

/** Pairs of starting numbers, White first; 0 instead of Black is the bye. */
export async function pairDutch(trf: string): Promise<[number, number][]> {
  engine ??= factory().catch(e => { engine = null; throw e; });
  const e = await engine;
  const input = e.stringToNewUTF8(trf);
  const slots = e._malloc(8);
  const take = (at: number) => {
    const p = e.getValue(at, '*');
    if (!p) return '';
    const s = e.UTF8ToString(p);
    e._bbp_free(p);
    return s;
  };
  try {
    const status = e._bbp_pair_dutch(input, slots, slots + 4);
    const [output, error] = [take(slots), take(slots + 4)];
    if (status === 1) throw new NoPairing(error);
    if (status !== 0) throw new Error(`Pairing engine, ${status}: ${error}`);
    const [count, ...lines] = output.trim().split('\n');
    const pairs = lines.slice(0, Number(count)).map(l => l.trim().split(/\s+/).map(Number) as [number, number]);
    if (pairs.length !== Number(count) || pairs.some(p => p.length !== 2 || !p.every(Number.isInteger))) throw new Error(`Pairing engine: ${output}`);
    return pairs;
  } finally {
    e._free(slots);
    e._free(input);
  }
}
