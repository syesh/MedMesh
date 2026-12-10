/**
 * CSV serialization, download trigger, and RFC-4180 compliant parser for imports/exports.
 * Includes spreadsheet formula-injection sanitization (CWE-1236) on exported cells.
 */

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;
const MAX_IMPORT_ROWS = 500;

export function sanitizeFormulaCell(str) {
  if (!str) return '';
  // Guard against Excel/Sheets formula injection while preserving plain negative numbers
  if (/^-\d+(\.\d+)?$/.test(str)) return str;
  return FORMULA_TRIGGER_RE.test(str) ? `'${str}` : str;
}

export function escapeCSVCell(value) {
  if (value === null || value === undefined) return '';
  const safeStr = sanitizeFormulaCell(String(value));
  if (/[",\n\r]/.test(safeStr)) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

export function objectsToCSV(rows, columns) {
  if (!columns || columns.length === 0) return '';
  const header = columns.map((col) => escapeCSVCell(col.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const raw = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
        return escapeCSVCell(raw);
      })
      .join(',')
  );
  return [header, ...lines].join('\r\n');
}

export function downloadCSV(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }

  if (rows.length < 2) return { headers: rows[0] || [], records: [] };

  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1, MAX_IMPORT_ROWS + 1).map((values) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] !== undefined ? values[idx] : '';
    });
    return obj;
  });

  return { headers, records };
}
