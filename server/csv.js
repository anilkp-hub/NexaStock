function cell(value) {
  let s = value == null ? '' : String(value);
  // Stop spreadsheet apps from running user text as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function sendCsv(res, filename, columns, rows) {
  const lines = [columns.map((c) => cell(c[0])), ...rows.map((r) => columns.map((c) => cell(typeof c[1] === 'function' ? c[1](r) : r[c[1]])))];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\uFEFF' + lines.map((l) => l.join(',')).join('\r\n') + '\r\n');
}
