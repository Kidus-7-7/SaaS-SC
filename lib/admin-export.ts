export type ExportValue = string | number | boolean | null | undefined;
export type ExportColumn = { key: string; label: string };

function csvCell(value: ExportValue): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Stop spreadsheet apps from treating a cell as a formula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadText(filename: string, text: string, mime: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Download the given rows as CSV or JSON. Columns pick and label the fields. */
export function exportRows(
  format: 'csv' | 'json',
  baseName: string,
  columns: ExportColumn[],
  rows: Record<string, ExportValue>[],
) {
  const mapped = rows.map((row) => {
    const item: Record<string, string> = {};
    for (const col of columns) item[col.label] = csvRaw(row[col.key]);
    return item;
  });
  if (format === 'json') {
    downloadText(`${baseName}-${todayStamp()}.json`, JSON.stringify(mapped, null, 2), 'application/json;charset=utf-8');
    return;
  }
  const lines = [columns.map((col) => csvCell(col.label)).join(',')];
  for (const item of mapped) lines.push(columns.map((col) => csvCell(item[col.label])).join(','));
  downloadText(`${baseName}-${todayStamp()}.csv`, '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
}

function csvRaw(value: ExportValue): string {
  return value === null || value === undefined ? '' : String(value);
}
