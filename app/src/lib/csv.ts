/** Reads CSV text. Finds the separator itself, because Excel writes ; in half of Europe.
 *  With `blank`, empty lines stay, so that a row's place is its line number in the spreadsheet. */
export function parseCsv(text: string, blank = false): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const head = src.slice(0, src.search(/[\r\n]|$/));
  const sep = [',', ';', '\t'].map(s => [s, head.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(x => x.trim().replace(/^'(?=[=@+\-])/, ''))).filter(r => blank || r.some(x => x !== ''));
}

/** Writes CSV. A cell a spreadsheet would run as a formula is defused with a leading quote; a phone number is left alone. */
/** With `quoteAll`, every cell is in quotes, so that it stays whole whatever separators the spreadsheet is told to split on. */
export function toCsv(rows: (string | number | null | undefined)[][], sep: ',' | ';' | '\t' = ',', quoteAll = false): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? '' : String(v);
    if (/^[=@\t]/.test(s) || /^[+-](?![\d\s().-]*$)/.test(s)) s = `'${s}`;
    return quoteAll || /[",;\r\n\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + rows.map(r => r.map(cell).join(sep)).join('\r\n') + '\r\n';
}

export function download(name: string, content: string | Blob, type = 'text/plain'): void {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file every Excel splits into columns, whatever the list separator of the computer: tabs, in UTF-16 with its mark.
 *  Each cell is in quotes, as LibreOffice splits on whatever was ticked last time in its import dialog, spaces too. */
export function toExcel(rows: (string | number | null | undefined)[][]): Blob {
  const text = toCsv(rows, '\t', true);
  const out = new Uint16Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return new Blob([new Uint8Array(out.buffer)], { type: 'text/csv' }); // little-endian on every machine a browser runs on
}

/** The text of a file from Excel: UTF-16 as toExcel writes it, UTF-8, or the old Greek code page of "CSV" without UTF-8. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1253').decode(bytes); }
}
