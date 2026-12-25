// Util export tanpa dependency: CSV (Excel-friendly) & cetak/PDF via browser.
// Generic — menerima array objek apa pun dan daftar kolom opsional.

import { fmtIDR, fmtDate, divisionLabel } from './constants';

// Deteksi tipe kolom dari namanya untuk format nilai yang rapi.
function autoFormat(key, val) {
  if (val == null) return '';
  const k = key.toLowerCase();
  if (k === 'division' || k === 'divisi') return divisionLabel(val);
  if (/(amount|nominal|saldo|total|masuk|keluar|terkumpul|tagihan|iuran|nunggak_rp|jumlah_rp)/.test(k)
      && typeof val === 'number') return fmtIDR(val);
  if (/(created_at|updated_at|_at|tanggal|date|deadline|waktu|time)$/.test(k) && typeof val === 'string'
      && /\d{4}-\d{2}-\d{2}/.test(val)) return fmtDate(val);
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  return String(val);
}

// Ubah snake_case / camelCase jadi label terbaca.
export function prettyLabel(key) {
  return String(key)
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Tentukan kolom dari baris pertama bila tidak diberikan.
export function deriveColumns(rows) {
  if (!rows || rows.length === 0) return [];
  return Object.keys(rows[0]).map((key) => ({ key, label: prettyLabel(key) }));
}

function escCSV(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Bangun teks CSV. columns: [{key,label,format?}] atau undefined (auto).
export function toCSV(rows, columns) {
  const cols = columns && columns.length ? columns : deriveColumns(rows);
  const header = cols.map((c) => escCSV(c.label ?? prettyLabel(c.key))).join(',');
  const body = (rows || []).map((r) =>
    cols.map((c) => {
      const raw = r[c.key];
      const val = c.format ? c.format(raw, r) : autoFormat(c.key, raw);
      return escCSV(val);
    }).join(',')
  );
  return [header, ...body].join('\r\n');
}

// Unduh CSV (BOM UTF-8 agar Excel membaca karakter Indonesia dengan benar).
export function downloadCSV(filename, rows, columns) {
  const csv = '﻿' + toCSV(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Cetak / simpan PDF: buka jendela berisi tabel rapi lalu panggil print().
export function printReport(title, rows, columns, meta = '') {
  const cols = columns && columns.length ? columns : deriveColumns(rows);
  const head = cols.map((c) => `<th>${escapeHtml(c.label ?? prettyLabel(c.key))}</th>`).join('');
  const body = (rows || []).map((r) =>
    '<tr>' + cols.map((c) => {
      const raw = r[c.key];
      const val = c.format ? c.format(raw, r) : autoFormat(c.key, raw);
      return `<td>${escapeHtml(val)}</td>`;
    }).join('') + '</tr>'
  ).join('');

  const now = new Date().toLocaleString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; padding: 28px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .meta { color: #64748b; font-size: 12px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #5B5FEF; color: #fff; }
  tr:nth-child(even) td { background: #f8fafc; }
  .foot { margin-top: 16px; color: #94a3b8; font-size: 11px; }
  @media print { body { padding: 0; } th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">Umalink · Dicetak ${now}${meta ? ' · ' + escapeHtml(meta) : ''} · ${rows ? rows.length : 0} baris</div>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
  <div class="foot">Dibuat otomatis oleh panel pengurus Umalink.</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 150); };</script>
</body></html>`;

  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up diblokir. Izinkan pop-up untuk mencetak/PDF.'); return; }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Unduh PDF asli (satu klik) via jsPDF + autotable. Impor dinamis agar hanya
// dimuat saat dipakai & aman untuk SSR. Perlu: npm i jspdf jspdf-autotable
export async function downloadPDF(title, rows, columns, meta = '') {
  const cols = columns && columns.length ? columns : deriveColumns(rows);
  const [{ jsPDF }, autoMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoMod.default || autoMod;

  const doc = new jsPDF({ orientation: cols.length > 5 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const now = new Date().toLocaleString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  doc.setFontSize(14); doc.setTextColor(30, 41, 59);
  doc.text(String(title), 40, 40);
  doc.setFontSize(9); doc.setTextColor(120, 120, 120);
  doc.text(`Umalink · Dicetak ${now}${meta ? ' · ' + meta : ''} · ${rows ? rows.length : 0} baris`, 40, 56);

  autoTable(doc, {
    startY: 70,
    head: [cols.map((c) => c.label ?? prettyLabel(c.key))],
    body: (rows || []).map((r) => cols.map((c) => {
      const raw = r[c.key];
      return String(c.format ? c.format(raw, r) : autoFormat(c.key, raw));
    })),
    styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak' },
    headStyles: { fillColor: [91, 95, 239], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  const base = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  doc.save(`${base || 'laporan'}.pdf`);
}
