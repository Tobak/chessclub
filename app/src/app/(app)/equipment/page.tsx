'use client';
import { Download, Plus } from 'lucide-react';
import { useState } from 'react';
import { PlayerLink } from '@/components/bits';
import { EntryView, ItemDialog } from '@/components/forms';
import { useSession } from '@/components/session';
import { useMore } from '@/components/ui';
import { download, toCsv } from '@/lib/csv';
import { longDate, today } from '@/lib/dates';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { useRecords } from '@/lib/store';
import { matches } from '@/lib/text';
import { loansOf, type Entry, type Item } from '@/lib/types';
import { KINDS, kindOf } from '@/lib/kinds';
import { say, t, useLang } from '@/lib/i18n';

export default function Equipment() {
  useLang();
  const { org, canEdit } = useSession();
  const { list, ready } = useRecords('items');
  const ledger = useRecords('money').byId;
  const players = useRecords('players').byId;
  const { get, go } = useQuery();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Item | 'new' | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [kind, show] = [get('kind'), get('show')];
  const k = KINDS[kindOf(org)];
  const kinds = [...k.items, ...new Set(list.map(x => x.kind).filter(x => !(k.items as string[]).includes(x)))];
  const sized = k.sizes || list.some(x => x.size);
  const cost = (x: Item) => { const m = ledger.get(x.entryId ?? ''); return m && !m.void ? m : undefined; };
  const shown = list.filter(x => (!kind || x.kind === kind) && (!show || (show === 'lent' ? loansOf(x).length > 0 : x.condition !== 'Good')) && (!q || matches(q, x.name, x.place, x.notes)))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  const { n, more } = useMore(shown.length, [q, kind, show].join('|'));
  const save = () => download(`equipment-${today()}.csv`, toCsv([
    [t('What it is'), t('Kind'), ...(sized ? [t('Size')] : []), t('How many'), t('Condition'), t('Where it is kept'), t('Lent to'), t('Bought on'), t('Cost')],
    ...shown.map(x => { const m = cost(x); return [x.name, say(x.kind), ...(sized ? [x.size ?? ''] : []), x.qty, say(x.condition), x.place, loansOf(x).map(l => `${players.get(l.to)?.name ?? ''} (${l.qty})`).join('; '), x.boughtOn, m ? (m.cents / 100).toFixed(2) : '']; }),
  ]), 'text/csv');
  return (
    <>
      <div className="head">
        <h1>{t('Equipment')}</h1>
        <button type="button" className="btn" disabled={!shown.length} onClick={save}><Download size={16} aria-hidden />{t('Export')}</button>
        {canEdit && <button type="button" className="btn primary" onClick={() => setOpen('new')}><Plus size={16} aria-hidden />{t('New equipment')}</button>}
      </div>
      <div className="filters">
        <input type="search" placeholder={t('Name or place')} aria-label={t('Search equipment')} value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label={t('Kind')} value={kind} onChange={e => go({ kind: e.target.value })}><option value="">{t('Any kind')}</option>{kinds.map(x => <option key={x} value={x}>{say(x)}</option>)}</select>
        <select aria-label={t('Condition')} value={show} onChange={e => go({ show: e.target.value })}>
          <option value="">{t('Everything')}</option><option value="lent">{t('Lent out')}</option><option value="repair">{t('Worn or broken')}</option></select>
      </div>
      <div className="panel scroll">
        {shown.length ? <table>
          <thead><tr><th>{t('What it is')}</th><th>{t('Kind')}</th>{sized && <th>{t('Size')}</th>}<th className="right">{t('How many')}</th><th>{t('Condition')}</th><th>{t('Where it is kept')}</th><th>{t('Lent to')}</th><th className="right">{t('Cost')}</th></tr></thead>
          <tbody>{shown.slice(0, n).map(x => {
            const m = cost(x);
            return (
              <tr key={x.id}>
                <td><button type="button" className="link" onClick={() => setOpen(x)}>{x.name}</button></td><td>{say(x.kind)}</td>{sized && <td>{x.size}</td>}<td className="right num">{x.qty}</td>
                <td><span className={`tag ${x.condition === 'Good' ? 'green' : x.condition === 'Broken' ? 'red' : 'gold'}`}>{say(x.condition)}</span></td><td>{x.place}</td>
                <td>{loansOf(x).map(l => <div key={l.to}><PlayerLink id={l.to} />{x.qty > 1 && <span className="num"> × {l.qty}</span>}
                  {l.on && <div className="small muted">{t('since {date}', { date: longDate(l.on) })}</div>}</div>)}</td>
                <td className="right num">{m && <button type="button" className="link" onClick={() => setEntry(m)}>{money(m.cents, org.currency)}</button>}</td>
              </tr>
            );
          })}</tbody>
        </table> : <p className="empty">{!ready ? t('Loading…') : list.length ? t('Nothing matches. Try fewer filters.') : t('No equipment yet. Add what the club owns, with what it cost if you are buying it now.')}</p>}
        {more}
      </div>
      {open && <ItemDialog item={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
      {entry && <EntryView entry={entry} onClose={() => setEntry(null)} />}
    </>
  );
}
