export type ExportCell = string | number | null;
export type ExportRow = Record<string, ExportCell>;

function printable(value: ExportCell) {
  return value == null ? '' : String(value);
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadTxt(filename: string, rows: ExportRow[]) {
  if (!rows.length) return;
  const headings = Object.keys(rows[0]);
  const lines = [
    headings.join('\t'),
    ...rows.map((row) => headings.map((heading) => printable(row[heading]).replaceAll('\t', ' ')).join('\t')),
  ];
  download(filename, lines.join('\n'), 'text/plain;charset=utf-8');
}

function escapeHtml(value: ExportCell) {
  return printable(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * Uses the browser's native PDF printer so the export remains dependency-free
 * and produces a real, selectable table rather than a screenshot.
 */
export function printPdf(title: string, rows: ExportRow[]) {
  if (!rows.length) return;
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Allow pop-ups to export this page as PDF.');
  popup.opener = null;
  const headings = Object.keys(rows[0]);
  popup.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>
    @page { size: A4 landscape; margin: 14mm; }
    body { color: #0f172a; font: 12px Arial, sans-serif; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    p { color: #64748b; margin: 0 0 18px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #cbd5e1; padding: 7px; text-align: left; vertical-align: top; }
    th { background: #eaf1ff; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
  </style></head><body><h1>${escapeHtml(title)}</h1><p>Exported ${escapeHtml(new Date().toLocaleString())}</p><table><thead><tr>${headings.map((heading) => `<th>${escapeHtml(heading)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${headings.map((heading) => `<td>${escapeHtml(row[heading])}</td>`).join('')}</tr>`).join('')}</tbody></table><script>window.onload=()=>{window.print();window.onafterprint=()=>window.close();};<\/script></body></html>`);
  popup.document.close();
}
