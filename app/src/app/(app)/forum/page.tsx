'use client';
import { MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminTag, TopicDialog, when } from '@/components/forum';
import { useSession } from '@/components/session';
import { Panel } from '@/components/ui';
import { useBlocked, useTopics } from '@/lib/forum';
import { t, tn, useLang } from '@/lib/i18n';
import { KINDS, kindOf } from '@/lib/kinds';

export default function Forum() {
  useLang();
  const { org, canEdit } = useSession();
  const router = useRouter();
  const [pages, setPages] = useState(1);
  const { list, ready, failed, more } = useTopics(org, pages);
  const blocked = useBlocked(org);
  const [adding, setAdding] = useState(false);
  const write = canEdit && !blocked;
  return (
    <>
      <div className="head"><h1>{t('Forum')}</h1>
        {write && <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t('New topic')}</button>}</div>
      <p className="muted" style={{ marginBottom: '1rem' }}>{t('Where the clubs of one kind talk to each other: here, every {kind} using the app.', { kind: t(KINDS[kindOf(org)].name).toLowerCase() })}{' '}
        {canEdit ? t('Everybody in those clubs reads what you write.') : t('Only the owner and those who can edit write here.')}</p>
      {blocked && <p className="note err" style={{ marginBottom: '1rem' }}>{t('The administrator has stopped your club from writing in the forum. You can still read it.')}</p>}
      <Panel title={t('Topics')}>
        {!ready ? <p className="empty">{t('Loading…')}</p>
          : failed ? <p className="empty">{t('The forum could not be read. It needs a connection the first time.')}</p>
            : !list.length ? <p className="empty">{t('No topics yet. Start the first one.')}</p>
              : <ul className="list">{list.map(x => (
                <li key={x.id}>
                  <div className="grow"><Link href={`/topic?id=${x.id}`} prefetch={false}><strong>{x.title}</strong></Link>
                    <div className="small muted row">{x.admin && <AdminTag />}{(x.admin ? [when(x.at)] : [x.club, x.by, when(x.at)]).join(', ')}</div></div>
                  <span className="small muted num" title={t('Latest reply')}>{x.replies > 0 && when(x.lastAt)}</span>
                  <span className={`tag ${x.replies ? '' : 'grey'}`}><MessageSquare size={13} aria-hidden style={{ marginRight: '.3rem' }} />{x.replies ? tn(x.replies, 'One reply', '{n} replies') : t('No replies')}</span>
                </li>))}</ul>}
        {more && <div className="body"><button type="button" className="btn" onClick={() => setPages(pages + 1)}>{t('Older topics')}</button></div>}
      </Panel>
      {adding && <TopicDialog onClose={() => setAdding(false)} onDone={id => router.push(`/topic?id=${id}`)} />}
    </>
  );
}
