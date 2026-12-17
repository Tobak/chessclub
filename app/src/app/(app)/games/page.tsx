'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { PlayerLink } from '@/components/bits';
import { GameDialog } from '@/components/forms';
import { GameTable } from '@/components/games';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { useRatings } from '@/lib/hooks';
import { inOrder } from '@/lib/rating';
import { useRecords } from '@/lib/store';
import type { Game } from '@/lib/types';
import { t, useLang } from '@/lib/i18n';

export default function Games() {
  useLang();
  const { canEdit } = useSession();
  const players = useRecords('players').list;
  const games = [...useRecords('games').list].sort((a, b) => inOrder(b, a));
  const { table } = useRatings();
  const [open, setOpen] = useState<Game | 'new' | null>(null);
  const ranking = players.filter(p => p.active).map(p => ({ id: p.id, name: p.name, ...table.get(p.id)! })).filter(r => r.games > 0)
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  return (
    <>
      <div className="head"><h1>{t('Games and ratings')}</h1>{canEdit && <button type="button" className="btn primary" onClick={() => setOpen('new')}><Plus size={16} aria-hidden />{t('New result')}</button>}</div>
      <div className="gamecols">
        <Panel title={t('Ranking')}>{ranking.length ? <div className="scroll"><table>
          <thead><tr><th>#</th><th>{t('Member')}</th><th className="right">{t('Rating')}</th><th className="right">{t('Won, drawn, lost')}</th></tr></thead>
          <tbody>{ranking.map((r, i) => <tr key={r.id}><td className="num muted">{i + 1}</td><td><PlayerLink id={r.id} /></td><td className="right num"><strong>{r.rating}</strong></td><td className="right num">{r.won} / {r.drawn} / {r.lost}</td></tr>)}</tbody>
        </table></div> : <p className="empty">{t('Members appear here after their first rated game.')}</p>}</Panel>
        <Panel title={t('Results')}><GameTable list={games} onOpen={setOpen} /></Panel>
      </div>
      {open && <GameDialog game={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </>
  );
}
