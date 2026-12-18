'use client';
import { Pencil, Send, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminTag, byline, PostDialog, TopicDialog } from '@/components/forum';
import { useSession } from '@/components/session';
import { confirm, Panel, toast } from '@/components/ui';
import { deletePost, deleteTopic, reply, TEXT_MAX, useBlocked, useTopic, type Post } from '@/lib/forum';
import { t, tn, useLang } from '@/lib/i18n';
import { useQuery } from '@/lib/query';

export default function TopicPage() {
  useLang();
  const { org, me, canEdit } = useSession();
  const id = useQuery().get('id');
  const router = useRouter();
  const { topic, posts } = useTopic(org, id);
  const blocked = useBlocked(org);
  const [open, setOpen] = useState<'edit' | Post | null>(null);
  const [text, setText] = useState('');
  if (topic === undefined) return <p className="muted">{t('Loading…')}</p>;
  if (!topic) return <p className="muted">{t('This topic is not here any more.')} <Link href="/forum">{t('Back to the forum')}</Link></p>;
  const write = canEdit && !blocked;
  const mine = (x: { byId: string; admin?: boolean }) => write && !x.admin && x.byId === me.id;
  const send = () => {
    if (!text.trim()) return;
    reply(org, me, topic.id, text);
    setText('');
  };
  const dropTopic = async () => {
    if (!await confirm({ title: t('Delete this topic?'), text: t('It is gone for every club. This cannot be undone.'), yes: t('Delete'), danger: true })) return;
    deleteTopic(org, topic.id);
    toast(t('Topic deleted'));
    router.push('/forum');
  };
  const dropPost = async (p: Post) => {
    if (!await confirm({ title: t('Delete this reply?'), text: t('It is gone for every club. This cannot be undone.'), yes: t('Delete'), danger: true })) return;
    deletePost(org, topic.id, p.id);
  };
  return (
    <>
      <div className="head"><h1>{topic.title}</h1>
        {mine(topic) && <button type="button" className="btn" onClick={() => setOpen('edit')}><Pencil size={16} aria-hidden />{t('Edit')}</button>}
        {/* Once others have replied it is theirs too: only the administrator removes it then. */}
        {mine(topic) && topic.replies === 0 && <button type="button" className="btn danger" onClick={() => void dropTopic()}><Trash2 size={16} aria-hidden />{t('Delete')}</button>}
      </div>
      <article className="panel post" style={{ marginBottom: '1rem' }}>
        <p className="small muted row">{topic.admin && <AdminTag />}{byline(topic)}</p>
        <p className="pre">{topic.text}</p>
      </article>
      <Panel title={tn(posts.length, 'One reply', '{n} replies')}>
        {posts.length ? <ul className="list posts">{posts.map(p => (
          <li key={p.id}>
            <div className="grow"><p className="small muted row">{p.admin && <AdminTag />}{byline(p)}</p><p className="pre">{p.text}</p></div>
            {mine(p) && <>
              <button type="button" className="icon" aria-label={t('Edit reply')} title={t('Edit reply')} onClick={() => setOpen(p)}><Pencil size={16} /></button>
              <button type="button" className="icon" aria-label={t('Delete reply')} title={t('Delete reply')} onClick={() => void dropPost(p)}><Trash2 size={16} /></button></>}
          </li>))}</ul>
          : <p className="empty">{t('No replies yet.')}</p>}
        {write && <form className="body stack" onSubmit={e => { e.preventDefault(); send(); }}>
          <label className="field"><span>{t('Your reply')}</span>
            <textarea required maxLength={TEXT_MAX} rows={4} value={text} onChange={e => setText(e.target.value)} /></label>
          <div><button className="btn primary"><Send size={16} aria-hidden />{t('Reply')}</button></div>
        </form>}
      </Panel>
      {open === 'edit' && <TopicDialog topic={topic} onClose={() => setOpen(null)} />}
      {open !== null && typeof open === 'object' && <PostDialog topic={topic.id} post={open} onClose={() => setOpen(null)} />}
    </>
  );
}
