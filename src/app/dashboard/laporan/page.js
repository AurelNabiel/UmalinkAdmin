'use client';

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAsync, AsyncBlock } from '@/components/async';
import { DIVISIONS, divisionLabel } from '@/lib/constants';
import { downloadCSV, printReport, deriveColumns } from '@/lib/exportUtils';

// Divisi nyata (tanpa "Umum") untuk filter transaksi kas.
const REAL_DIVS = DIVISIONS.filter(([v]) => v);

const TABS = [
  ['kas', 'Kas per Divisi'],
  ['tx', 'Transaksi Kas'],
  ['poin', 'Keaktifan & Poin'],
  ['anggota', 'Anggota'],
];

export default function LaporanPage() {
  const [tab, setTab] = useState('kas');
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <h2 className="text-lg font-bold">Laporan & Export</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Unduh rekap sebagai CSV (Excel) atau cetak/simpan PDF.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition
                ${tab === k ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {tab === 'kas' && (
        <ReportSection
          title="Kas per Divisi"
          fetcher={() => supabase.rpc('cash_division_summary')}
        />
      )}
      {tab === 'tx' && <TransaksiReport />}
      {tab === 'poin' && (
        <ReportSection
          title="Keaktifan & Poin Anggota"
          fetcher={() => supabase.rpc('admin_points_overview')}
        />
      )}
      {tab === 'anggota' && (
        <ReportSection
          title="Daftar Anggota"
          fetcher={() => supabase.rpc('admin_list_members')}
        />
      )}
    </div>
  );
}

function TransaksiReport() {
  const [division, setDivision] = useState(REAL_DIVS[0]?.[0] || 'dance_cover');
  return (
    <ReportSection
      title={`Transaksi Kas — ${divisionLabel(division)}`}
      meta={`Divisi: ${divisionLabel(division)}`}
      fetcher={() =>
        supabase.rpc('cash_list_transactions', { p_division: division, p_limit: 1000 })}
      deps={[division]}
      filename={`transaksi-kas-${division}`}
      toolbar={
        <select className="input py-1.5 w-auto" value={division}
          onChange={(e) => setDivision(e.target.value)}>
          {REAL_DIVS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      }
    />
  );
}

// Satu bagian laporan: memuat data, tampil tabel generik + tombol export.
function ReportSection({ title, fetcher, deps = [], meta = '', filename, toolbar = null }) {
  const state = useAsync(fetcher, deps);

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <h3 className="font-semibold">{title}</h3>
        <div className="flex items-center gap-2">
          {toolbar}
          <ExportButtons state={state} title={title} meta={meta} filename={filename} />
        </div>
      </div>
      <AsyncBlock state={state}>
        {(rows) => <GenericTable rows={rows} />}
      </AsyncBlock>
    </div>
  );
}

function ExportButtons({ state, title, meta, filename }) {
  const rows = state.data || [];
  const cols = useMemo(() => visibleColumns(rows), [rows]);
  const disabled = !rows.length;
  const base = filename || slug(title);
  return (
    <>
      <button
        disabled={disabled}
        onClick={() => downloadCSV(base, rows, cols)}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition
          ${disabled ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                     : 'bg-brand text-white hover:opacity-90'}`}>
        Export CSV
      </button>
      <button
        disabled={disabled}
        onClick={() => printReport(title, rows, cols, meta)}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition
          ${disabled ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                     : 'border-brand text-brand hover:bg-brand/5'}`}>
        Cetak / PDF
      </button>
    </>
  );
}

function GenericTable({ rows }) {
  const cols = useMemo(() => visibleColumns(rows), [rows]);
  if (!rows || rows.length === 0) {
    return <p className="text-sm text-slate-400">Tidak ada data.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-400 border-b border-slate-100">
            {cols.map((c) => (
              <th key={c.key} className="py-2 pr-4 font-medium whitespace-nowrap">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i} className="border-b border-slate-50">
              {cols.map((c) => (
                <td key={c.key} className="py-2 pr-4 whitespace-nowrap">
                  {fmtCell(c.key, r[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Kolom yang ditampilkan: sembunyikan kolom id/uuid teknis.
function visibleColumns(rows) {
  return deriveColumns(rows).filter(
    (c) => c.key !== 'id' && !/_id$/.test(c.key) && c.key !== 'user_id'
  );
}

// Format nilai sel untuk tampilan (CSV/PDF memakai formatter sendiri di util).
function fmtCell(key, val) {
  if (val == null) return '-';
  const k = key.toLowerCase();
  if (k === 'division' || k === 'divisi') return divisionLabel(val);
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  return String(val);
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
