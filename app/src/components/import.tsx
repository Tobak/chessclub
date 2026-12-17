'use client';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useSession } from '@/components/session';
import { Field, Modal, toast } from '@/components/ui';
import { decodeText, download, parseCsv, toExcel } from '@/lib/csv';
import { readMembers, templateRows, type Read } from '@/lib/import';
import { t, tn } from '@/lib/i18n';
import { Changes, useRecords } from '@/lib/store';

/** Adds many members at once from a CSV file, such as the club's old list saved from Excel. */
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { org } = useSession();
  const { list } = useRecords('players');
  const [read, setRead] = useState<Read | null>(null);
  const template = () => download('members-template.csv', toExcel(templateRows()));
  const open = async (file: File | undefined) => {
    setRead(null);
    if (!file) return;
    if (file.size > 2_000_000) { setRead({ add: [], known: [], problems: [{ line: 1, key: 'That file is too big for a list of members.' }] }); return; }
    setRead(readMembers(parseCsv(decodeText(new Uint8Array(await file.arrayBuffer())), true), org.plans, list));
  };
  const save = () => {
    if (!read?.add.length) return;
    // One batch takes at most 500 writes.
    for (let i = 0; i < read.add.length; i += 400) {
      const c = new Changes();
      for (const p of read.add.slice(i, i + 400)) c.create('players', p);
      c.save();
    }
    toast(tn(read.add.length, 'One member added', '{n} members added'));
    onClose();
  };
  const n = read?.add.length ?? 0;
  return (
    <Modal title={t('Import members')} onClose={onClose} onSubmit={save} footer={<>
      <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={!n}>{n ? tn(n, 'Add one member', 'Add {n} members') : t('Add members')}</button></>}>
      <p>{t('Fill in the template in Excel, one member a line, and save it as CSV. Only the name is needed. Leave the fee empty for the first one in Settings, or write “Pays no regular fee”.')}</p>
      <div><button type="button" className="btn" onClick={template}><Download size={16} aria-hidden />{t('Download the template')}</button></div>
      <Field label={t('CSV file')}><input type="file" accept=".csv,text/csv" onChange={e => void open(e.target.files?.[0])} /></Field>
      {read && <>
        {n > 0 && <p className="note">{tn(n, 'One member will be added.', '{n} members will be added.')}</p>}
        {read.known.length > 0 && <p className="muted small">{t('Already members, so left out: {names}.', { names: read.known.join(', ') })}</p>}
        {read.problems.length > 0 && <div className="note err">
          <p>{tn(read.problems.length, 'One line was left out:', '{n} lines were left out:')}</p>
          <ul>{read.problems.slice(0, 20).map((p, i) => <li key={i}>{t('Line {n}', { n: p.line })}: {t(p.key, p.put)}</li>)}</ul>
          {read.problems.length > 20 && <p>{t('and {n} more.', { n: read.problems.length - 20 })}</p>}
        </div>}
        {!n && !read.problems.length && <p className="muted small">{t('There is nobody new in this file.')}</p>}
      </>}
    </Modal>
  );
}
