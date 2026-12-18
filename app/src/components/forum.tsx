'use client';
import type { Timestamp } from 'firebase/firestore';
import { useState } from 'react';
import { editPost, editTopic, startTopic, TEXT_MAX, TOPIC_MAX, type Post, type Topic } from '@/lib/forum';
import { locale, t } from '@/lib/i18n';
import { Buttons } from './forms';
import { useSession } from './session';
import { Field, Modal, toast } from './ui';

/** When it was written, as people say it: the day and the time. */
export const when = (at: Timestamp | null | undefined) =>
  at ? new Date(at.seconds * 1000).toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

/** "Name, Club, 3 Dec 2026 19:40, edited" */
export const byline = (x: Topic | Post) => [...(x.admin ? [] : [x.by, x.club]), when(x.at), x.editedAt && t('edited')].filter(Boolean).join(', ');

/** The mark on what the administrator wrote, from the admin panel, as the forum's moderator. Nobody else can write with it. */
export const AdminTag = () => <span className="tag gold">{t('Moderator')}</span>;

/** A new topic, or its author changing one. `onDone` gets the topic's id. */
export function TopicDialog({ topic, onClose, onDone }: { topic?: Topic; onClose: () => void; onDone?: (id: string) => void }) {
  const { org, me } = useSession();
  const [title, setTitle] = useState(topic?.title ?? '');
  const [text, setText] = useState(topic?.text ?? '');
  const save = () => {
    if (!title.trim() || !text.trim()) return;
    if (topic) { editTopic(org, topic, title, text); toast(t('Topic saved')); onClose(); return; }
    const id = startTopic(org, me, title, text);
    toast(t('Topic posted'));
    onDone?.(id);
    onClose();
  };
  return (
    <Modal title={topic ? t('Edit topic') : t('New topic')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} save={topic ? t('Save topic') : t('Post topic')} />}>
      {!topic && <p className="small muted">{t('Every club of your kind reads it, signed with your name and your club’s.')}</p>}
      <Field label={t('Title')}><input required maxLength={TOPIC_MAX} value={title} onChange={e => setTitle(e.target.value)} /></Field>
      <Field label={t('Message')}><textarea required maxLength={TEXT_MAX} rows={8} value={text} onChange={e => setText(e.target.value)} /></Field>
    </Modal>
  );
}

export function PostDialog({ topic, post, onClose }: { topic: string; post: Post; onClose: () => void }) {
  const { org } = useSession();
  const [text, setText] = useState(post.text);
  const save = () => {
    if (!text.trim()) return;
    editPost(org, topic, post, text);
    toast(t('Reply saved'));
    onClose();
  };
  return (
    <Modal title={t('Edit reply')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} save={t('Save reply')} />}>
      <Field label={t('Message')}><textarea required maxLength={TEXT_MAX} rows={8} value={text} onChange={e => setText(e.target.value)} /></Field>
    </Modal>
  );
}
