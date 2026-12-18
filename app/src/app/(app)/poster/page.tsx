'use client';
import { Download, Printer } from 'lucide-react';
import Link from 'next/link';
import { useSession } from '@/components/session';
import { downloadQr, QrCode } from '@/components/signup';
import { fullDate } from '@/lib/dates';
import { iconOf } from '@/lib/kinds';
import { money } from '@/lib/money';
import { useQuery } from '@/lib/query';
import { isLink, signupUrl } from '@/lib/signup';
import { useRecords } from '@/lib/store';
import { t, useLang } from '@/lib/i18n';

/** A page to print and pin up: the event, and the QR code of its sign-up page. */
export default function PosterPage() {
  useLang();
  const { org } = useSession();
  const id = useQuery().get('id');
  const { byId, ready } = useRecords('events');
  const e = byId.get(id);
  if (!e) return <p className="muted">{ready ? t('This event is not here any more.') : t('Loading…')}</p>;
  if (!isLink(e.link)) return <p>{t('This event has no sign-up link.')} <Link className="link" href={`/event?id=${e.id}`}>{t('Back to the event')}</Link></p>;
  const url = signupUrl(e.link);
  return (
    <>
      <div className="head noprint">
        <h1>{t('Print the QR code')}</h1>
        <Link className="btn" href={`/event?id=${e.id}`}>{t('Back to the event')}</Link>
        <button type="button" className="btn" onClick={() => downloadQr(url, e.title)}><Download size={16} aria-hidden />{t('Download as PNG')}</button>
        <button type="button" className="btn primary" onClick={() => print()}><Printer size={16} aria-hidden />{t('Print')}</button>
      </div>
      <article className="poster">
        <p className="poster-club"><img src={iconOf(org)} width={44} height={44} alt="" />{org.name}</p>
        <h2>{e.title}</h2>
        <p className="poster-when">{[fullDate(e.date), e.time].filter(Boolean).join(', ')}</p>
        {(e.place || e.fee > 0) && <p className="poster-where">{[e.place, e.fee > 0 && t('entry {sum}', { sum: money(e.fee, org.currency) })].filter(Boolean).join(', ')}</p>}
        <QrCode text={url} size="min(11cm, 70vw)" label={t('QR code of the sign-up link')} />
        <p className="poster-call">{t('Scan with your phone’s camera to sign up')}</p>
        <p className="poster-url">{url}</p>
      </article>
    </>
  );
}
