'use client';
import { Award, Banknote, BarChart3, CalendarDays, ChessKnight, CircleHelp, ClipboardCheck, HandCoins, LayoutDashboard, LogOut, Menu, MessagesSquare, Package, Settings, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useAccounts } from '@/lib/hooks';
import { useRecords } from '@/lib/store';
import { matches, phoneMatches } from '@/lib/text';
import { leaveApp, SupportNotice, useSession } from './session';
import { LangSwitch } from './lang';
import { Publisher } from './publish';
import { ConfirmHost, Toasts } from './ui';
import { t, useLang } from '@/lib/i18n';
import { iconOf, uses, type Module } from '@/lib/kinds';

const watchOnline = (f: () => void) => {
  addEventListener('online', f);
  addEventListener('offline', f);
  return () => { removeEventListener('online', f); removeEventListener('offline', f); };
};
export const useOnline = () => useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);

const PARENT: Record<string, string> = { '/member': '/members', '/event': '/events', '/receipt': '/money', '/topic': '/forum' };

export function Shell({ children }: { children: ReactNode }) {
  useLang();
  const { org } = useSession();
  const icon = iconOf(org);
  // The tab shows the club's kind too. layout.tsx puts the chess one there; only its address changes.
  useEffect(() => { document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach(l => { l.href = icon; }); }, [icon]);
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null); // the page the phone menu was opened on
  const online = useOnline();
  const late = [...useAccounts().values()].filter(a => a.overdue > 0).length;
  const open = openOn === path;
  const all = [
    ['/', 'Overview', LayoutDashboard, 0, null], ['/members', 'Members', Users, 0, null], ['/fees', 'Fees', HandCoins, late, null],
    ['/money', 'Ledger', Banknote, 0, null], ['/reports', 'Reports', BarChart3, 0, null], ['/equipment', 'Equipment', Package, 0, null],
    ['/events', 'Events', CalendarDays, 0, null], ['/attendance', 'Attendance', ClipboardCheck, 0, 'attendance'], ['/grades', 'Grades', Award, 0, 'grades'],
    ['/games', 'Games and ratings', ChessKnight, 0, 'games'], ['/forum', 'Forum', MessagesSquare, 0, null], ['/settings', 'Settings', Settings, 0, null], ['/howto', 'How to', CircleHelp, 0, null],
  ] as const;
  const links = all.filter(([, , , , m]) => !m || uses(org, m as Module));
  const here = PARENT[path] ?? path;
  return (
    <>
      <div className="shell">
        {open && <button type="button" className="scrim" aria-label={t('Close the menu')} onClick={() => setOpenOn(null)} />}
        <nav className={`rail ${open ? 'open' : ''}`} aria-label={t('Main')}>
          <p className="brand"><img src={icon} width={32} height={32} alt="" />{org.name}</p>
          {links.map(([href, label, Icon, count]) => (
            <Link key={href} href={href} aria-current={here === href ? 'page' : undefined} onClick={() => setOpenOn(null)}>
              <Icon size={18} aria-hidden />{t(label)}{count !== 0 && <span className="count" title={t('Members with overdue fees')}>{count}</span>}
            </Link>
          ))}
          <div className="foot"><button type="button" className="out" onClick={() => void leaveApp()}><LogOut size={18} aria-hidden />{t('Sign out')}</button></div>
        </nav>
        <div className="main">
          <SupportNotice />
          <div className="top">
            <button type="button" className="icon menu" aria-label={t('Open the menu')} onClick={() => setOpenOn(path)}><Menu size={20} /></button>
            <Search />
            {!online && <span className="offline" title={t('Changes are kept on this device and sent when you are back online.')}>{t('Offline')}</span>}
            <LangSwitch />
          </div>
          <main className="page">{children}</main>
        </div>
      </div>
      <Publisher /><ConfirmHost /><Toasts />
    </>
  );
}

function Search() {
  const router = useRouter();
  const players = useRecords('players').list;
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const asked = q.trim().length >= 2;
  const found = !asked ? [] : players.filter(p => matches(q, p.name, p.email, p.guardian) || phoneMatches(q, p.phone)).slice(0, 8);
  const go = (id: string) => { setQ(''); router.push(`/member?id=${id}`); };
  return (
    <div className="search">
      <input type="search" placeholder={t('Find a member')} aria-label={t('Find a member')} value={q}
        role="combobox" aria-expanded={asked} aria-controls="found"
        onChange={e => { setQ(e.target.value); setAt(0); }} onBlur={() => setTimeout(() => setQ(''), 200)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setAt(i => Math.max(0, Math.min(found.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          }
          if (e.key === 'Enter' && found[at]) go(found[at].id);
          if (e.key === 'Escape') setQ('');
        }} />
      {asked && <div className="pop" id="found" role="listbox">
        {found.map((p, i) => (
          <button type="button" role="option" aria-selected={i === at} className={i === at ? 'at' : ''} key={p.id}
            onMouseDown={e => e.preventDefault()} onClick={() => go(p.id)}>{p.name} <span className="muted small">{p.phone || p.email}</span></button>
        ))}
        {!found.length && <p className="empty">{t('Nobody by that name, phone or email.')}</p>}
      </div>}
    </div>
  );
}
