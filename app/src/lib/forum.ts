'use client';
import {
  collection, doc, getDoc, increment, limit, onSnapshot, orderBy, query, serverTimestamp, writeBatch, type Timestamp, type WriteBatch,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from './firebase';
import { kindOf } from './kinds';
import { newId, report } from './store';
import type { Member, Org } from './types';

/*
 * The forum: the clubs of one kind write to each other, chess clubs with chess clubs.
 * forums/{kind}/topics/{id}, and its replies in topics/{id}/posts/{id}. Unlike the club's own records
 * these are not kept whole on every device (lib/store.ts): they are other clubs' words, read live, a page at a time.
 * Everybody in a club reads; owners and staff write, signed with the club's name and their own.
 * The administrator removes posts and blocks a club from the admin panel (forumBlocks/{org}), and writes there as "Moderator".
 * Every edit and deletion leaves what was there before in forums/{kind}/log, in the same write: only the admin panel reads it.
 * firestore.rules check all of it.
 */

interface Signed {
  orgId: string; club: string; by: string; byId: string; at: Timestamp | null; editedAt: Timestamp | null;
  /** Written by the administrator, from the admin panel: shown as the moderator's, and only changed there. */
  admin?: boolean;
}
export interface Topic extends Signed {
  id: string;
  title: string;
  text: string;
  replies: number;
  lastAt: Timestamp | null;
  lastPostId: string | null;
}
export interface Post extends Signed { id: string; text: string }

export const TOPIC_MAX = 200;
export const TEXT_MAX = 5000;
const PAGE = 30;

const topics = (org: Org) => collection(db, 'forums', kindOf(org), 'topics');
const topicDoc = (org: Org, id: string) => doc(topics(org), id);
const posts = (org: Org, topic: string) => collection(topicDoc(org, topic), 'posts');
/** The rules compare these with the club and the member as they are now. */
const signed = (org: Org, me: Member) => ({ orgId: org.id, club: org.name, by: me.name, byId: me.id });
/**
 * What was there before an edit or a deletion, for the log. The rules compare it with the stored words, field by field.
 * An edit's entry has a new id that the edit names (logId); a deletion's is gone-{topic} or gone-{topic}-{reply}.
 */
function log(b: WriteBatch, org: Org, action: 'edit' | 'delete', topic: string, was: Topic | Post, post: string | null = null): string {
  const id = action === 'edit' ? newId() : ['gone', topic, ...(post ? [post] : [])].join('-');
  b.set(doc(db, 'forums', kindOf(org), 'log', id), {
    action, topic, post, title: 'title' in was ? was.title : null, text: was.text,
    orgId: was.orgId, club: was.club, by: was.by, byId: was.byId, written: was.at, at: serverTimestamp(),
  });
  return id;
}

/** The topics with the latest replies first, `pages` pages of them. `more` says whether there may be others. */
export function useTopics(org: Org, pages: number) {
  const [state, setState] = useState<{ list: Topic[]; ready: boolean; failed: boolean }>({ list: [], ready: false, failed: false });
  const kind = kindOf(org);
  useEffect(() => onSnapshot(query(collection(db, 'forums', kind, 'topics'), orderBy('lastAt', 'desc'), limit(PAGE * pages)),
    s => setState({ list: s.docs.map(d => ({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }) as Topic), ready: true, failed: false }),
    () => setState(old => ({ ...old, ready: true, failed: true }))), [kind, pages]);
  return { ...state, more: state.list.length >= PAGE * pages };
}

/** One topic and its replies, oldest first. `topic` null: not there, or deleted. */
export function useTopic(org: Org, id: string) {
  const [topic, setTopic] = useState<Topic | null | undefined>();
  const [list, setList] = useState<Post[]>([]);
  const kind = kindOf(org);
  useEffect(() => {
    if (!id) { setTopic(null); return; }
    const ref = doc(db, 'forums', kind, 'topics', id);
    const a = onSnapshot(ref, s => setTopic(s.exists() ? ({ ...s.data({ serverTimestamps: 'estimate' }), id: s.id } as Topic) : null), () => setTopic(null));
    const b = onSnapshot(query(collection(ref, 'posts'), orderBy('at'), limit(500)),
      s => setList(s.docs.map(d => ({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }) as Post)), () => setList([]));
    return () => { a(); b(); setTopic(undefined); setList([]); };
  }, [kind, id]);
  return { topic, posts: list };
}

/** Whether the administrator has stopped this club from writing in the forum. */
export function useBlocked(org: Org): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => { void getDoc(doc(db, 'forumBlocks', org.id)).then(s => setBlocked(s.exists()), () => setBlocked(false)); }, [org.id]);
  return blocked;
}

// ── Writing ──────────────────────────────────────────────────────────────
// Like the club's records, nothing waits for the server: a refusal comes back later as a message.

export function startTopic(org: Org, me: Member, title: string, text: string): string {
  const id = newId();
  const b = writeBatch(db);
  b.set(topicDoc(org, id), {
    ...signed(org, me), title: title.trim(), text: text.trim(), replies: 0, lastPostId: null, editedAt: null,
    at: serverTimestamp(), lastAt: serverTimestamp(),
  });
  report(b.commit());
  return id;
}
/** A reply, and the topic's count and latest time with it: the rules want both in one write. */
export function reply(org: Org, me: Member, topic: string, text: string): void {
  const id = newId();
  const b = writeBatch(db);
  b.set(doc(posts(org, topic), id), { ...signed(org, me), text: text.trim(), editedAt: null, at: serverTimestamp() });
  b.update(topicDoc(org, topic), { replies: increment(1), lastAt: serverTimestamp(), lastPostId: id });
  report(b.commit());
}
export function editTopic(org: Org, topic: Topic, title: string, text: string): void {
  const b = writeBatch(db);
  const logId = log(b, org, 'edit', topic.id, topic);
  b.update(topicDoc(org, topic.id), { title: title.trim(), text: text.trim(), editedAt: serverTimestamp(), logId });
  report(b.commit());
}
export function editPost(org: Org, topic: string, post: Post, text: string): void {
  const b = writeBatch(db);
  const logId = log(b, org, 'edit', topic, post, post.id);
  b.update(doc(posts(org, topic), post.id), { text: text.trim(), editedAt: serverTimestamp(), logId });
  report(b.commit());
}
/** Only while nobody has replied: the replies are other people's. */
export function deleteTopic(org: Org, topic: Topic): void {
  const b = writeBatch(db);
  log(b, org, 'delete', topic.id, topic);
  b.delete(topicDoc(org, topic.id));
  report(b.commit());
}
export function deletePost(org: Org, topic: string, post: Post): void {
  const b = writeBatch(db);
  log(b, org, 'delete', topic, post, post.id);
  b.delete(doc(posts(org, topic), post.id));
  b.update(topicDoc(org, topic), { replies: increment(-1), goneId: post.id });
  report(b.commit());
}
