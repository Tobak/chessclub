'use client';
import { Plus, Printer, Trash2, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { by, cancelCharge, cancelEntry } from '@/lib/actions';
import { addDays, isYmd, longDate, today } from '@/lib/dates';
import { useAccounts } from '@/lib/hooks';
import { fromCents, money, toCents } from '@/lib/money';
import { START } from '@/lib/rating';
import { Changes, create, remove, update, useRecords } from '@/lib/store';
import { matches } from '@/lib/text';
import { CONDITIONS, EXPENSES, FEES, INCOME, MOVE, REFUND, type Charge, type ClubEvent, type Entry, type Game, type Item, type Loan, loansOf, type Player, type Purse, type Result } from '@/lib/types';
import { PlayerLink } from './bits';
import { DateField } from './date';
import { useSession } from './session';
import { confirm, Field, Modal, toast, useForm } from './ui';
import { say, t, tn } from '@/lib/i18n';
import { groupsOf, KINDS, kindOf, uses, withCurrent } from '@/lib/kinds';

export const Buttons = ({ onClose, onDelete, save }: { onClose: () => void; onDelete?: () => void; save: string }) => <>
  {onDelete && <button type="button" className="btn danger left" onClick={onDelete}><Trash2 size={16} aria-hidden />{t('Delete')}</button>}
  <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
  <button className="btn primary">{save}</button>
</>;
export const Options = ({ of }: { of: readonly string[] }) => <>{of.map(x => <option key={x} value={x}>{say(x)}</option>)}</>;

/** Chooses a member. Those who left are offered only where they are already chosen. */
export function PlayerSelect({ label, value, onChange, required = false, none = t('Choose a member'), except, left = false }: {
  label: string; value: string | null; onChange: (id: string | null) => void; required?: boolean; none?: string; except?: string | null; /** Offer those who left too */ left?: boolean;
}) {
  const list = useRecords('players').list.filter(p => (left || p.active || p.id === value) && p.id !== except).sort((a, b) => a.name.localeCompare(b.name));
  return <Field label={label}><select required={required} value={value ?? ''} onChange={e => onChange(e.target.value || null)}>
    <option value="">{none}</option>{list.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>;
}
const Amount = ({ label, bind, zero = false }: { label?: string; bind: object; zero?: boolean }) => {
  const { org } = useSession();
  return <Field label={label ?? t('Amount ({currency})', { currency: org.currency })}><input type="number" inputMode="decimal" min={zero ? 0 : 0.01} max={1000000} step="0.01" required={!zero} {...bind} /></Field>;
};

// ── Member ───────────────────────────────────────────────────────────────
export function PlayerDialog({ player, onClose, onSaved }: { player?: Player; onClose: () => void; onSaved?: (id: string) => void }) {
  const { org } = useSession();
  const { f, put, bind } = useForm(() => {
    const p = player ?? { name: '', email: '', phone: '', birthYear: null, guardian: '', joined: today(), active: true, planId: org.plans[0]?.id ?? null, startRating: START, listed: false, notes: '', groups: [] };
    return { ...p, birthYear: String(p.birthYear ?? ''), startRating: String(p.startRating), groups: p.groups ?? [] };
  });
  const child = Number(f.birthYear) > 0 && Number(today().slice(0, 4)) - Number(f.birthYear) <= 18;
  const games = uses(org, 'games');
  const groups = uses(org, 'attendance') ? groupsOf(org) : [];
  const save = () => {
    if (!f.name.trim() || !isYmd(f.joined)) return;
    const data = {
      name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), birthYear: Number(f.birthYear) || null, guardian: f.guardian.trim(), joined: f.joined,
      active: f.active, planId: f.planId || null, startRating: Math.round(Number(f.startRating)) || START, listed: f.listed, notes: f.notes,
      ...(uses(org, 'attendance') || player?.groups ? { groups: f.groups } : {}),
    };
    const id = player ? (update('players', player.id, data), player.id) : create('players', data);
    toast(player ? t('Member saved') : t('Member added'));
    onClose();
    onSaved?.(id);
  };
  return (
    <Modal title={player ? t('Edit member') : t('New member')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} save={player ? t('Save member') : t('Add member')} />}>
      <Field label={t('Name')}><input required maxLength={200} {...bind('name')} /></Field>
      <div className="two">
        <Field label={t('Phone')}><input type="tel" maxLength={60} {...bind('phone')} /></Field>
        <Field label={t('Email')}><input type="email" maxLength={200} {...bind('email')} /></Field>
        <Field label={t('Year of birth')}><input type="number" min={1900} max={2100} {...bind('birthYear')} /></Field>
        <DateField label={t('Joined on')} required value={f.joined} onChange={joined => put({ joined })} />
      </div>
      {(child || f.guardian) && <Field label={t('Parent or guardian, and how to reach them')}><input maxLength={300} {...bind('guardian')} /></Field>}
      <div className="two">
        <Field label={t('Fee')}><select value={f.planId ?? ''} onChange={e => put({ planId: e.target.value || null })}>
          <option value="">{t('Pays no regular fee')}</option>{org.plans.map(p => <option key={p.id} value={p.id}>{p.name}, {money(p.cents, org.currency)}</option>)}</select></Field>
        {games && <Field label={t('Rating to start from')}><input type="number" min={100} max={4000} step={1} required {...bind('startRating')} /></Field>}
      </div>
      {groups.length > 0 && <div className="field"><span>{t('Groups')}</span><div className="row">{groups.map(g => <label key={g.id} className="row">
        <input type="checkbox" checked={f.groups.includes(g.id)} onChange={e => put({ groups: e.target.checked ? [...f.groups, g.id] : f.groups.filter(x => x !== g.id) })} />{g.name}</label>)}</div></div>}
      {games && <label className="row"><input type="checkbox" checked={f.listed} onChange={e => put({ listed: e.target.checked })} /><span className="grow">{t('Show their name and rating on the public page')}</span></label>}
      {games && child && f.listed && <p className="note">{t('This member is a child. Ask a parent or guardian before showing their name.')}</p>}
      {player && <label className="row"><input type="checkbox" checked={f.active} onChange={e => put({ active: e.target.checked })} />{t('Is a member now')}</label>}
      <Field label={t('Notes')}><textarea maxLength={5000} {...bind('notes')} /></Field>
    </Modal>
  );
}

// ── Money ────────────────────────────────────────────────────────────────
export function EntryDialog({ kind, start, onClose }: { kind: Entry['kind']; start?: Partial<Entry>; onClose: () => void }) {
  const { org, me } = useSession();
  const all = useAccounts();
  const { f, put, bind } = useForm(() => ({
    date: today(), category: (kind === 'in' ? FEES : kind === 'out' ? EXPENSES[0] : MOVE) as string, text: '', party: '', ref: '', purse: 'cash' as Purse,
    playerId: null as string | null, paidBy: null as string | null, ...start, cents: fromCents(start?.cents ?? 0),
  }));
  const [payer, setPayer] = useState<'club' | 'member'>('club');
  const withMember = f.category === FEES || f.category === REFUND;
  const owed = withMember && f.playerId ? all.get(f.playerId)?.owed ?? 0 : 0;
  const own = kind === 'out' && !withMember && payer === 'member';
  const save = () => {
    const cents = toCents(f.cents);
    if (cents <= 0 || !isYmd(f.date) || (withMember && !f.playerId) || (own && !f.paidBy)) return;
    create('money', {
      kind, cents, date: f.date, category: f.category, text: f.text.trim(), party: withMember ? '' : f.party.trim(), ref: f.ref.trim(), purse: f.purse,
      playerId: withMember ? f.playerId : null, paidBy: own ? f.paidBy : null, refundedOn: null, ...by(me),
    });
    toast(kind === 'in' ? t('Income recorded') : kind === 'out' ? t('Expense recorded') : t('Transfer recorded'));
    onClose();
  };
  return (
    <Modal title={kind === 'in' ? (f.category === FEES ? t('Record a payment') : t('Record income')) : kind === 'out' ? t('Record an expense') : t('Move money')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} save={t('Record it')} />}>
      {kind !== 'move' && <Field label={t('Category')}><select {...bind('category')}><Options of={kind === 'in' ? INCOME : EXPENSES} /></select></Field>}
      {withMember && <PlayerSelect left label={t('Member')} required value={f.playerId} onChange={playerId => {
        const owes = all.get(playerId ?? '')?.owed ?? 0;
        put({ playerId, ...(!f.cents && kind === 'in' && owes > 0 ? { cents: fromCents(owes) } : {}) });
      }} />}
      {withMember && f.playerId && <p className="small muted">{owed > 0 ? t('Owes {sum}', { sum: money(owed, org.currency) }) : owed < 0 ? t('Has paid {sum} ahead', { sum: money(-owed, org.currency) }) : t('Owes nothing')}</p>}
      <div className="two">
        <Amount bind={bind('cents')} />
        <DateField label={t('Date')} required value={f.date} onChange={date => put({ date })} />
      </div>
      {kind === 'out' && !withMember && <Field label={t('Who paid')}><select value={payer} onChange={e => setPayer(e.target.value as 'club' | 'member')}>
        <option value="club">{t('The club')}</option><option value="member">{t('A member, out of their own pocket')}</option></select></Field>}
      {own && <PlayerSelect label={t('Member to pay back')} required value={f.paidBy} onChange={paidBy => put({ paidBy })} />}
      <Field label={kind === 'move' ? t('Direction') : own ? t('They will be paid back from') : t('Cash or bank')}><select value={f.purse} onChange={e => put({ purse: e.target.value as Purse })}>
        <option value="cash">{kind === 'move' ? t('Cash to bank') : t('Cash')}</option><option value="bank">{kind === 'move' ? t('Bank to cash') : t('Bank')}</option></select></Field>
      {kind !== 'move' && !withMember && <Field label={kind === 'in' ? t('From whom') : t('Shop or supplier')}><input maxLength={200} {...bind('party')} /></Field>}
      <div className="two">
        <Field label={t('What for')}><input maxLength={500} {...bind('text')} /></Field>
        <Field label={t('Receipt or transfer number')}><input maxLength={100} {...bind('ref')} /></Field>
      </div>
    </Modal>
  );
}

const Facts = ({ rows }: { rows: [string, ReactNode][] }) =>
  <dl className="facts">{rows.filter(([, v]) => v).flatMap(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={`${k}:`}>{v}</dd>])}</dl>;

/** A line of the ledger as it was written. It can be cancelled, not changed. */
export function EntryView({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { org, me, canEdit } = useSession();
  const now = useRecords('money').byId.get(entry.id) ?? entry;
  const [cancelling, setCancelling] = useState(false);
  if (cancelling) return <CancelDialog what={t('Cancel this entry')} onClose={() => setCancelling(false)} onYes={why => { cancelEntry(now, me, why); toast(t('Entry cancelled')); onClose(); }} />;
  const purse = now.purse === 'cash' ? t('Cash') : t('Bank');
  return (
    <Modal title={say(now.category)} onClose={onClose} footer={<>
      {canEdit && !now.void && <button type="button" className="btn danger left" onClick={() => setCancelling(true)}>{t('Cancel this entry')}</button>}
      {!now.void && now.kind === 'in' && <Link className="btn" href={`/receipt?id=${now.id}`}><Printer size={16} aria-hidden />{t('Receipt')}</Link>}
      <button type="button" className="btn" onClick={onClose}>{t('Close')}</button></>}>
      <Facts rows={[
        [t('Amount'), <strong key="a" className="num">{money(now.cents, org.currency)}</strong>], [t('Date'), longDate(now.date)],
        [t('Member'), now.playerId && <PlayerLink id={now.playerId} />], [now.kind === 'in' ? t('From whom') : t('Shop or supplier'), now.party], [t('What for'), now.text],
        [t('Receipt or transfer number'), now.ref],
        [t('Cash or bank'), now.kind === 'move' ? (now.purse === 'cash' ? t('Cash to bank') : t('Bank to cash')) : !now.paidBy || now.refundedOn ? purse : ''],
        [t('Paid by'), now.paidBy && <PlayerLink id={now.paidBy} />], [t('Paid back on'), now.refundedOn && longDate(now.refundedOn)],
        [t('Entered by'), now.byName], [t('Cancelled by'), now.void && now.voidBy], [t('Reason'), now.void && now.voidReason],
      ]} />
      {canEdit && !now.void && now.paidBy && (now.refundedOn
        ? <div><button type="button" className="btn" onClick={() => update('money', now.id, { refundedOn: null })}><Undo2 size={16} aria-hidden />{t('Not paid back after all')}</button></div>
        : <div className="note stack"><p>{t('This member paid for the club and has not been paid back. Pay them from: {purse}.', { purse })}</p>
          <div><button type="button" className="btn primary" onClick={() => { update('money', now.id, { refundedOn: today() }); toast(t('Marked as paid back today')); }}>{t('Paid back today')}</button></div></div>)}
    </Modal>
  );
}

export function CancelDialog({ what, onClose, onYes }: { what: string; onClose: () => void; onYes: (reason: string) => void }) {
  const [why, setWhy] = useState('');
  return (
    <Modal title={what} onClose={onClose} onSubmit={() => { if (why.trim()) onYes(why.trim()); }} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Back')}</button><button className="btn danger">{what}</button></>}>
      <p>{t('It stays in the books, crossed out, and no longer counts. This cannot be undone: to correct a mistake, cancel it and enter it again.')}</p>
      <Field label={t('Reason')}><input required maxLength={300} value={why} onChange={e => setWhy(e.target.value)} /></Field>
    </Modal>
  );
}

/** Asks one or more members for money: an entry fee, a share of the bus. */
export function ChargeDialog({ start, onClose }: { start?: { who?: string[]; text?: string; cents?: number }; onClose: () => void }) {
  const { org, me } = useSession();
  const players = useRecords('players').list.filter(p => p.active || start?.who?.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const { f, put, bind } = useForm(() => ({ text: start?.text ?? '', cents: fromCents(start?.cents ?? 0), due: addDays(today(), org.dueDays), find: '' }));
  const [who, setWho] = useState(() => new Set(start?.who ?? []));
  const shown = players.filter(p => !f.find || matches(f.find, p.name));
  const tick = (id: string, on: boolean) => setWho(old => { const next = new Set(old); if (on) next.add(id); else next.delete(id); return next; });
  const save = () => {
    const cents = toCents(f.cents);
    if (!who.size) return toast(t('Choose at least one member.'), 'bad');
    if (cents <= 0 || !f.text.trim() || !isYmd(f.due)) return;
    const ids = [...who];
    for (let i = 0; i < ids.length; i += 400) {
      const c = new Changes();
      for (const id of ids.slice(i, i + 400)) c.create('charges', { playerId: id, text: f.text.trim(), cents, date: today(), due: f.due, planId: null, period: null, ...by(me) });
      c.save();
    }
    toast(tn(who.size, 'One member charged', '{n} members charged'));
    onClose();
  };
  return (
    <Modal title={t('Charge members')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} save={t('Charge {n}', { n: who.size })} />}>
      <Field label={t('What for')}><input required maxLength={300} {...bind('text')} /></Field>
      <div className="two">
        <Amount label={t('Amount for each ({currency})', { currency: org.currency })} bind={bind('cents')} />
        <DateField label={t('To pay by')} required value={f.due} onChange={due => put({ due })} />
      </div>
      <div className="row"><strong className="small grow">{t('Who')}</strong>
        <button type="button" className="link small" onClick={() => setWho(new Set([...who, ...shown.map(p => p.id)]))}>{t('Choose all')}</button>
        <button type="button" className="link small" onClick={() => setWho(new Set())}>{t('Clear')}</button></div>
      {players.length > 12 && <input type="search" placeholder={t('Find a member')} aria-label={t('Find a member')} {...bind('find')} />}
      <div className="picks">{shown.map(p => <label key={p.id}><input type="checkbox" checked={who.has(p.id)} onChange={e => tick(p.id, e.target.checked)} />{p.name}</label>)}
        {!shown.length && <p className="empty">{t('No members to show.')}</p>}</div>
    </Modal>
  );
}
export function ChargeCancel({ charge, onClose }: { charge: Charge; onClose: () => void }) {
  const { me } = useSession();
  return <CancelDialog what={t('Cancel this charge')} onClose={onClose} onYes={why => { cancelCharge(charge, me, why); toast(t('Charge cancelled')); onClose(); }} />;
}

// ── Equipment ────────────────────────────────────────────────────────────
export function ItemDialog({ item, onClose }: { item?: Item; onClose: () => void }) {
  const { org, me, canEdit } = useSession();
  const kinds = KINDS[kindOf(org)];
  const { f, put, bind } = useForm(() => {
    const x = item ?? { name: '', kind: kinds.items[0] as string, qty: 1, place: '', condition: CONDITIONS[0] as string, boughtOn: today() as string | null, notes: '', size: '' };
    return { name: x.name, kind: x.kind, place: x.place, condition: x.condition, boughtOn: x.boughtOn, notes: x.notes, qty: String(x.qty), size: x.size ?? '', price: '', party: '', ref: '', purse: 'cash' as Purse, payer: '',
      loans: (item ? loansOf(item) : []).map(l => ({ to: l.to as string | null, qty: String(l.qty) })) };
  });
  const members = useRecords('players');
  const qty = Math.max(0, Math.round(Number(f.qty)) || 0);
  // One line a member: the same member twice is one loan of both.
  const loans: Loan[] = [];
  for (const l of f.loans) {
    const n = Math.max(0, Math.round(Number(l.qty)) || 0);
    if (!l.to || !n) continue;
    const had = loans.find(x => x.to === l.to);
    if (had) had.qty += n;
    else loans.push({ to: l.to, qty: n, on: (item && loansOf(item).find(x => x.to === l.to)?.on) || today() });
  }
  const lent = loans.reduce((n, l) => n + l.qty, 0);
  const putLoan = (i: number, more: Partial<(typeof f.loans)[number]>) => put({ loans: f.loans.map((l, j) => (i === j ? { ...l, ...more } : l)) });
  const sized = kinds.sizes || !!item?.size;
  const [buying, setBuying] = useState(!item);
  const save = () => {
    if (!f.name.trim() || !canEdit) return;
    if (lent > qty) return toast(t('{n} are lent out, more than the club has.', { n: lent }), 'bad');
    const data = {
      name: f.name.trim(), kind: f.kind, qty, place: f.place.trim(), condition: f.condition, boughtOn: f.boughtOn || null,
      lentTo: null, lentOn: null, loans, notes: f.notes,
      ...(sized ? { size: f.size.trim() } : {}),
    };
    const c = new Changes();
    if (item) c.update('items', item.id, data);
    else {
      // The thing and what it cost, together or not at all.
      const cents = buying ? toCents(f.price) : 0;
      const entryId = cents > 0 ? c.create('money', {
        kind: 'out', cents, date: data.boughtOn ?? today(), category: 'Equipment', text: `${data.qty} × ${data.name}`, party: f.party.trim(), ref: f.ref.trim(), purse: f.purse,
        playerId: null, paidBy: f.payer || null, refundedOn: null, ...by(me),
      }) : null;
      c.create('items', { ...data, entryId });
    }
    c.save();
    toast(item ? t('Equipment saved') : t('Equipment added'));
    onClose();
  };
  const del = async () => {
    if (!item || !await confirm({ title: t('Delete {name}?', { name: item.name }), text: t('What it cost stays in the ledger.'), yes: t('Delete'), danger: true })) return;
    remove('items', item.id);
    onClose();
  };
  return (
    <Modal title={item ? t('Equipment') : t('New equipment')} onClose={onClose} onSubmit={save}
      footer={<Buttons onClose={onClose} onDelete={item && canEdit ? del : undefined} save={t('Save equipment')} />}>
      <Field label={t('What it is')}><input required maxLength={200} {...bind('name')} /></Field>
      <div className="three">
        <Field label={t('Kind')}><select {...bind('kind')}><Options of={withCurrent(kinds.items, item?.kind)} /></select></Field>
        <Field label={t('How many')}><input type="number" min={0} max={100000} step={1} required {...bind('qty')} /></Field>
        <Field label={t('Condition')}><select {...bind('condition')}><Options of={CONDITIONS} /></select></Field>
      </div>
      <div className={sized ? 'three' : 'two'}>
        {sized && <Field label={t('Size')}><input maxLength={40} {...bind('size')} /></Field>}
        <Field label={t('Where it is kept')}><input maxLength={200} {...bind('place')} /></Field>
        <DateField label={t('Bought on')} value={f.boughtOn ?? ''} onChange={d => put({ boughtOn: d || null })} />
      </div>
      {!item && <label className="row"><input type="checkbox" checked={buying} onChange={e => setBuying(e.target.checked)} />{t('Record what it cost as an expense')}</label>}
      {!item && buying && <>
        <div className="two">
          <Amount label={t('Cost of all together ({currency})', { currency: org.currency })} bind={bind('price')} />
          <Field label={t('Cash or bank')}><select value={f.purse} onChange={e => put({ purse: e.target.value as Purse })}><option value="cash">{t('Cash')}</option><option value="bank">{t('Bank')}</option></select></Field>
          <Field label={t('Shop or supplier')}><input maxLength={200} {...bind('party')} /></Field>
          <Field label={t('Receipt or transfer number')}><input maxLength={100} {...bind('ref')} /></Field>
        </div>
        <PlayerSelect label={t('Who paid')} none={t('The club')} value={f.payer || null} onChange={id => put({ payer: id ?? '' })} />
      </>}
      {item && <div className="stack loans">
        <div className="row"><strong className="small grow">{t('Lent to')}</strong>
          {lent > 0 && <span className={`small ${lent > qty ? 'bad' : 'muted'}`}>{t('{n} of {all} lent out', { n: lent, all: qty })}</span>}</div>
        {f.loans.map((l, i) => {
          const who = members.list.filter(p => p.active || p.id === l.to).sort((a, b) => a.name.localeCompare(b.name));
          return <div className="row" key={i} style={{ flexWrap: 'nowrap' }}>
            <select className="grow" aria-label={t('Lent to')} value={l.to ?? ''} onChange={e => putLoan(i, { to: e.target.value || null })}>
              <option value="">{t('Choose a member')}</option>{who.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <input type="number" min={1} max={100000} step={1} style={{ width: '6rem' }} aria-label={t('How many')} value={l.qty} onChange={e => putLoan(i, { qty: e.target.value })} />
            <button type="button" className="icon" aria-label={t('Remove {name}', { name: members.byId.get(l.to ?? '')?.name ?? '' })} onClick={() => put({ loans: f.loans.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
          </div>;
        })}
        {!f.loans.length && <p className="small muted">{t('Nobody')}</p>}
        <div><button type="button" className="btn" disabled={f.loans.length >= 100 || lent >= qty} onClick={() => put({ loans: [...f.loans, { to: null, qty: String(Math.max(1, qty - lent)) }] })}>
          <Plus size={16} aria-hidden />{t('Lend to a member')}</button></div>
      </div>}
      <Field label={t('Notes')}><textarea maxLength={5000} {...bind('notes')} /></Field>
    </Modal>
  );
}

// ── Events and games ─────────────────────────────────────────────────────
export function EventDialog({ event, onClose, onDeleted }: { event?: ClubEvent; onClose: () => void; onDeleted?: () => void }) {
  const { org } = useSession();
  const games = useRecords('games').list;
  const kinds = KINDS[kindOf(org)].events;
  const signups = uses(org, 'signups');
  const { f, put, bind } = useForm(() => {
    const e = event ?? { title: '', kind: kinds[0] as string, date: today(), time: '19:00', place: '', fee: 0, open: true, notes: '', places: 0 };
    return { ...e, fee: fromCents(e.fee), places: String(e.places ?? 0) };
  });
  const save = () => {
    if (!isYmd(f.date)) return;
    const data = {
      title: f.title.trim() || say(f.kind), kind: f.kind, date: f.date, time: f.time, place: f.place.trim(), fee: toCents(f.fee), open: f.open, notes: f.notes,
      ...(signups ? { places: Math.min(10000, Math.max(0, Math.round(Number(f.places)) || 0)) } : {}),
    };
    if (event) update('events', event.id, data); else create('events', data);
    toast(event ? t('Event saved') : t('Event added'));
    onClose();
  };
  const del = async () => {
    if (!event) return;
    if (games.some(g => g.eventId === event.id)) return toast(t('There are games in this event. Delete them first.'), 'bad');
    if (!await confirm({ title: t('Delete {name}?', { name: event.title }), yes: t('Delete'), danger: true })) return;
    remove('events', event.id);
    onClose();
    onDeleted?.();
  };
  return (
    <Modal title={event ? t('Edit event') : t('New event')} onClose={onClose} onSubmit={save} footer={<Buttons onClose={onClose} onDelete={event && del} save={t('Save event')} />}>
      <div className="two">
        <Field label={t('Kind')}><select {...bind('kind')}><Options of={withCurrent(kinds, event?.kind)} /></select></Field>
        <Field label={t('Title')}><input maxLength={300} placeholder={say(f.kind)} {...bind('title')} /></Field>
        <DateField label={t('Date')} required value={f.date} onChange={date => put({ date })} />
        <Field label={t('Starts at')}><input type="time" {...bind('time')} /></Field>
        <Field label={t('Place')}><input maxLength={300} {...bind('place')} /></Field>
        <Amount zero label={t('Entry fee ({currency})', { currency: org.currency })} bind={bind('fee')} />
        {signups && <Field label={t('Places (0 for no limit)')}><input type="number" min={0} max={10000} step={1} {...bind('places')} /></Field>}
      </div>
      <label className="row"><input type="checkbox" checked={f.open} onChange={e => put({ open: e.target.checked })} />{t('Show it on the public page')}</label>
      <Field label={t('Notes, only for the team')}><textarea maxLength={5000} {...bind('notes')} /></Field>
    </Modal>
  );
}

export const RESULTS: Record<Result, string> = { '1-0': '1 – 0', '1/2': '½ – ½', '0-1': '0 – 1', '0-0': '0 – 0' };
/** A result as an arbiter writes it: + and − for a game won or lost without being played. */
export type Mark = '' | '1-0' | '1/2' | '0-1' | 'f1' | 'f2' | 'f0';
export const MARKS: [Mark, string][] = [['', ''], ['1-0', '1 – 0'], ['1/2', '½ – ½'], ['0-1', '0 – 1'], ['f1', '+ – −'], ['f2', '− – +'], ['f0', '− – −']];
export const markOf = (g?: Game): Mark => (!g ? '' : g.forfeit ? (g.result === '1-0' ? 'f1' : g.result === '0-1' ? 'f2' : 'f0') : g.result === '0-0' ? 'f0' : g.result);
export const resultText = (g: Game) => MARKS.find(m => m[0] === markOf(g))![1];
export function GameDialog({ game, eventId = null, onClose }: { game?: Game; eventId?: string | null; onClose: () => void }) {
  const events = useRecords('events').list;
  const fixed = !!game?.round; // paired in a tournament: the players and the event stay as they are
  const { f, put } = useForm(() => game ?? { whiteId: '', blackId: '', result: '1-0' as Result, date: events.find(e => e.id === eventId)?.date ?? today(), eventId, rated: true });
  const save = (again: boolean) => {
    if (fixed) { update('games', game.id, { result: f.result, rated: f.rated && !game.forfeit, date: f.date }); toast(t('Result saved')); return onClose(); }
    if (!f.whiteId || !f.blackId || f.whiteId === f.blackId || !isYmd(f.date)) return toast(t('Choose both players and a date.'), 'bad');
    const data = { whiteId: f.whiteId, blackId: f.blackId, result: f.result, date: f.date, eventId: f.eventId || null, rated: f.rated };
    if (game) update('games', game.id, data); else create('games', data);
    toast(t('Result saved'));
    if (again) put({ whiteId: '', blackId: '', result: '1-0' }); else onClose();
  };
  const del = async () => {
    if (fixed) return toast(t('Clear the result in the event instead.'), 'bad');
    if (!game || !await confirm({ title: t('Delete this game?'), text: t('Every rating after it is worked out again.'), yes: t('Delete'), danger: true })) return;
    remove('games', game.id);
    onClose();
  };
  return (
    <Modal title={game ? t('Game') : t('New result')} onClose={onClose} onSubmit={() => save(false)} footer={<>
      {game && <button type="button" className="btn danger left" onClick={() => void del()}><Trash2 size={16} aria-hidden />{t('Delete')}</button>}
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
      {!game && <button type="button" className="btn" onClick={() => save(true)}>{t('Save and enter another')}</button>}
      <button className="btn primary">{t('Save result')}</button></>}>
      {fixed ? <p><PlayerLink id={f.whiteId} /> – <PlayerLink id={f.blackId} /><br /><span className="small muted">{t('Round {n} of the tournament. Who played whom is changed in the event.', { n: game.round! })}</span></p>
        : <div className="two">
        <PlayerSelect label={t('White')} required value={f.whiteId} except={f.blackId} onChange={id => put({ whiteId: id ?? '' })} />
        <PlayerSelect label={t('Black')} required value={f.blackId} except={f.whiteId} onChange={id => put({ blackId: id ?? '' })} />
      </div>}
      {game?.forfeit ? <p className="small muted">{t('Won without being played: {result}. Change it in the event.', { result: resultText(game) })}</p>
      : <div className="field"><span>{t('Result')}</span><div className="btns" role="group" aria-label={t('Result')}>{(Object.keys(RESULTS) as Result[]).filter(r => r !== '0-0').map(r =>
        <button type="button" key={r} className={`btn ${f.result === r ? 'on' : ''}`} aria-pressed={f.result === r} onClick={() => put({ result: r })}>{RESULTS[r]}</button>)}</div></div>}
      <div className="two">
        <DateField label={t('Date')} required value={f.date} onChange={date => put({ date })} />
        {!fixed && <Field label={t('Event')}><select value={f.eventId ?? ''} onChange={e => put({ eventId: e.target.value || null })}>
          <option value="">{t('No event')}</option>{[...events].sort((a, b) => b.date.localeCompare(a.date)).map(e => <option key={e.id} value={e.id}>{e.title}, {longDate(e.date)}</option>)}</select></Field>}
      </div>
      {!game?.forfeit && <label className="row"><input type="checkbox" checked={f.rated} onChange={e => put({ rated: e.target.checked })} />{t('Counts for the rating')}</label>}
    </Modal>
  );
}
