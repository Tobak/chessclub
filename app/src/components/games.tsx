'use client';
import { Pencil } from 'lucide-react';
import { longDate } from '@/lib/dates';
import { useRatings } from '@/lib/hooks';
import type { Game } from '@/lib/types';
import { PlayerLink } from './bits';
import { resultText } from './forms';
import { useSession } from './session';
import { useMore } from './ui';
import { t } from '@/lib/i18n';

const Moved = ({ by }: { by?: number }) =>
  (by === undefined ? null : <span className={`small num ${by > 0 ? 'good' : by < 0 ? 'bad' : 'muted'}`}> {by > 0 ? '+' : ''}{by}</span>);

/** Results, with what each did to the ratings. */
export function GameTable({ list, onOpen }: { list: Game[]; onOpen: (g: Game) => void }) {
  const { canEdit } = useSession();
  const { changes } = useRatings();
  const { n, more } = useMore(list.length, '');
  if (!list.length) return <p className="empty">{t('No games yet.')}</p>;
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>{t('Date')}</th><th>{t('White')}</th><th>{t('Result')}</th><th>{t('Black')}</th>{canEdit && <th />}</tr></thead>
        <tbody>{list.slice(0, n).map(g => (
          <tr key={g.id}>
            <td className="num">{longDate(g.date)}</td>
            <td><PlayerLink id={g.whiteId} /><Moved by={changes.get(g.id)?.white} /></td>
            <td className="num" style={{ whiteSpace: 'nowrap' }}>{resultText(g)}</td>
            <td><PlayerLink id={g.blackId} /><Moved by={changes.get(g.id)?.black} /></td>
            {canEdit && <td className="right"><button type="button" className="icon" aria-label={t('Edit')} title={t('Edit')} onClick={() => onOpen(g)}><Pencil size={16} /></button></td>}
          </tr>
        ))}</tbody>
      </table>
      {more}
    </div>
  );
}
