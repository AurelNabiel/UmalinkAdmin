'use client';

import { useMemo, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { supabase } from '@/lib/supabaseClient';
import { useAsync, AsyncBlock } from '@/components/async';
import { Section, StatCard } from '@/components/ui';
import { Icon } from '@/components/Icons';
import { divisionLabel, fmtIDR } from '@/lib/constants';

const DIV_COLOR = { dance_cover: '#5B5FEF', kasei: '#22C55E', manga: '#F59E0B', '': '#94a3b8' };
const STATUS_COLOR = {
  hadir: '#22C55E', izin: '#F59E0B', alpha: '#EF4444', alfa: '#EF4444',
  terlambat: '#3B82F6', sakit: '#8B5CF6', lainnya: '#94a3b8',
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const RANGES = [['1', '1 bln'], ['3', '3 bln'], ['6', '6 bln'], ['12', '12 bln'], ['all', 'Semua']];
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

export default function AnalitikPage() {
  const [range, setRange] = useState('6');
  const [div, setDiv] = useState(''); // '' = semua divisi (keseluruhan)

  const state = useAsync(async () => {
    const [ac, att, pr, co, cds, po] = await Promise.all([
      supabase.from('activities').select('id, start_time, division').order('start_time', { ascending: true }).limit(2000),
      supabase.from('attendances').select('activity_id, status'),
      supabase.from('profiles').select('division, role'),
      supabase.rpc('cash_overview'),
      supabase.rpc('cash_division_summary'),
      supabase.rpc('admin_points_overview'),
    ]);
    return {
      activities: ac.data || [], atts: att.data || [], profiles: pr.data || [],
      cash: (co.data && co.data[0]) || null, cashDiv: cds.data || [], points: po.data || [],
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold">Analitik</h2>
          <p className="text-sm text-slate-400">Statistik organisasi &amp; tren kehadiran.</p>
        </div>
        <div className="flex gap-1.5">
          {RANGES.map(([k, l]) => (
            <button key={k} onClick={() => setRange(k)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition
                ${range === k ? 'bg-brand text-white border-brand' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <AsyncBlock state={state} skeleton={
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />)}
          </div>
          <div className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      }>
        {(d) => <Dashboard d={d} range={range} div={div} setDiv={setDiv} />}
      </AsyncBlock>
    </div>
  );
}

function Dashboard({ d, range, div = '', setDiv }) {
  const cutoff = useMemo(() => {
    if (range === 'all') return null;
    const c = new Date();
    c.setMonth(c.getMonth() - parseInt(range, 10));
    c.setHours(0, 0, 0, 0);
    return c;
  }, [range]);

  // Daftar divisi (dari kegiatan, profil, & kas) untuk pemilih per-divisi.
  const divisions = useMemo(() => {
    const s = new Set();
    d.activities.forEach((a) => s.add(a.division || ''));
    d.profiles.forEach((p) => s.add(p.division || ''));
    (d.cashDiv || []).forEach((r) => s.add(r.division || ''));
    return [...s].filter((x) => x !== '').sort();
  }, [d]);

  const actTime = useMemo(
    () => Object.fromEntries(d.activities.map((a) => [a.id, a.start_time])),
    [d.activities],
  );
  const actInRange = useMemo(
    () => d.activities.filter((a) =>
      (!cutoff || new Date(a.start_time) >= cutoff) &&
      (!div || (a.division || '') === div)),
    [d.activities, cutoff, div],
  );
  const actIds = useMemo(() => new Set(actInRange.map((a) => a.id)), [actInRange]);
  const attInRange = useMemo(
    () => d.atts.filter((r) => actIds.has(r.activity_id)),
    [d.atts, actIds],
  );

  // KPI (dalam rentang, ikut divisi terpilih)
  const hadir = attInRange.filter((r) => r.status === 'hadir').length;
  const rate = attInRange.length ? Math.round((hadir / attInRange.length) * 100) : 0;
  const members = useMemo(
    () => (div ? d.profiles.filter((p) => (p.division || '') === div).length : d.profiles.length),
    [div, d.profiles],
  );
  // Saldo: keseluruhan dari cash_overview, per-divisi dari cash_division_summary.
  const saldo = useMemo(() => {
    if (!div) return d.cash ? Number(d.cash.saldo || 0) : 0;
    const row = (d.cashDiv || []).find((r) => (r.division || '') === div);
    return row ? Number(row.saldo ?? row.total ?? row.balance ?? 0) : 0;
  }, [div, d.cash, d.cashDiv]);

  // Tren bulanan
  const trend = useMemo(() => {
    const m = {};
    const bucket = (dt) => {
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      if (!m[k]) m[k] = { key: k, label: `${MONTHS[dt.getMonth()]} '${String(dt.getFullYear()).slice(2)}`, kegiatan: 0, hadir: 0, total: 0 };
      return m[k];
    };
    actInRange.forEach((a) => { bucket(new Date(a.start_time)).kegiatan++; });
    attInRange.forEach((r) => {
      const t = actTime[r.activity_id];
      if (!t) return;
      const b = bucket(new Date(t));
      b.total++;
      if (r.status === 'hadir') b.hadir++;
    });
    return Object.values(m)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((x) => ({ ...x, rate: x.total ? Math.round((x.hadir / x.total) * 100) : 0 }));
  }, [actInRange, attInRange, actTime]);

  // Status kehadiran (pie)
  const statusData = useMemo(() => {
    const c = {};
    attInRange.forEach((r) => { const k = r.status || 'lainnya'; c[k] = (c[k] || 0) + 1; });
    return Object.entries(c).map(([k, v]) => ({ name: cap(k), value: v, color: STATUS_COLOR[k] || '#94a3b8' }))
      .sort((a, b) => b.value - a.value);
  }, [attInRange]);

  // Anggota per divisi (bar)
  const divData = useMemo(() => {
    const c = {};
    d.profiles.forEach((p) => { const k = p.division || ''; c[k] = (c[k] || 0) + 1; });
    return Object.entries(c).map(([k, v]) => ({ name: divisionLabel(k), value: v, color: DIV_COLOR[k] || '#5B5FEF' }))
      .sort((a, b) => b.value - a.value);
  }, [d.profiles]);

  // Saldo kas per divisi (bar)
  const cashData = useMemo(() => (d.cashDiv || [])
    .map((r) => ({ name: divisionLabel(r.division), value: Number(r.saldo || 0), color: DIV_COLOR[r.division || ''] || '#5B5FEF' }))
    .sort((a, b) => b.value - a.value), [d.cashDiv]);

  // Peringkat poin
  const topPoints = useMemo(() => {
    const list = d.points || [];
    if (!list.length) return [];
    const keys = Object.keys(list[0]);
    const nameKey = keys.find((k) => /name|nama/i.test(k)) || keys[0];
    const pointKey = keys.find((k) => /(points?|poin|total|skor|score)/i.test(k) && typeof list[0][k] === 'number') || keys[1];
    return [...list].sort((a, b) => Number(b[pointKey] || 0) - Number(a[pointKey] || 0)).slice(0, 10)
      .map((r, i) => ({ i, name: r[nameKey] ?? '-', value: Number(r[pointKey] || 0) }));
  }, [d.points]);

  const rupiah = (v) => fmtIDR(Number(v) || 0);

  // --- Audit uang kas (format Rupiah) ---
  // Kolom uang dideteksi dari nama field numerik pada hasil cash_division_summary.
  const MONEY_RE = /saldo|masuk|keluar|pemasukan|pengeluaran|tagihan|lunas|iuran|nominal|total|kas|balance/i;
  const cashCols = useMemo(() => {
    const rows = d.cashDiv || [];
    if (!rows.length) return [];
    return Object.keys(rows[0]).filter(
      (k) => k !== 'division' && typeof rows[0][k] === 'number' && MONEY_RE.test(k),
    );
  }, [d.cashDiv]);

  const auditRows = useMemo(() => {
    const rows = d.cashDiv || [];
    return div ? rows.filter((r) => (r.division || '') === div) : rows;
  }, [d.cashDiv, div]);

  const auditTotals = useMemo(() => {
    const t = {};
    cashCols.forEach((k) => { t[k] = auditRows.reduce((s, r) => s + (Number(r[k]) || 0), 0); });
    return t;
  }, [auditRows, cashCols]);

  const COL_DESC = {
    saldo: 'Saldo akhir kas divisi = total pemasukan dikurangi pengeluaran.',
    balance: 'Saldo akhir kas divisi.',
    masuk: 'Total uang masuk (pemasukan) kas divisi.',
    pemasukan: 'Total uang masuk (pemasukan) kas divisi.',
    keluar: 'Total uang keluar (pengeluaran) kas divisi.',
    pengeluaran: 'Total uang keluar (pengeluaran) kas divisi.',
    tagihan_belum: 'Nilai iuran yang belum dibayar anggota.',
    tagihan: 'Nilai iuran/tagihan kas.',
    lunas: 'Nilai iuran yang sudah dibayar.',
    total_lunas: 'Total iuran yang sudah dibayar.',
    iuran: 'Nilai iuran kas.',
  };
  const prettyCol = (k) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="space-y-5">
      {/* Pemilih divisi: keseluruhan + per divisi */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-slate-400 mr-1">Tampilan:</span>
        <button onClick={() => setDiv && setDiv('')}
          className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition
            ${!div ? 'bg-brand text-white border-brand' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
          Semua divisi
        </button>
        {divisions.map((c) => (
          <button key={c} onClick={() => setDiv && setDiv(c)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition
              ${div === c ? 'bg-brand text-white border-brand' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
            {divisionLabel(c)}
          </button>
        ))}
      </div>
      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Anggota" value={members} icon={Icon.users} from="#5B5FEF" to="#7C4DFF" />
        <StatCard label="Kegiatan (rentang)" value={actInRange.length} icon={Icon.calendar} from="#F59E0B" to="#F97316" />
        <StatCard label="Rata-rata Kehadiran" value={`${rate}%`} icon={Icon.check} from="#22C55E" to="#16A34A" />
        <StatCard label="Saldo Kas" value={fmtIDR(saldo)} icon={Icon.wallet} from="#EC4899" to="#DB2777" />
      </div>

      {/* Tren kegiatan & kehadiran */}
      <Section title="Tren Kegiatan & Kehadiran per Bulan">
        {trend.length === 0 ? <Empty /> : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gKeg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B5FEF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#5B5FEF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gHad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <Tooltip />
                <Area type="monotone" dataKey="kegiatan" name="Kegiatan" stroke="#5B5FEF" fill="url(#gKeg)" strokeWidth={2} />
                <Area type="monotone" dataKey="hadir" name="Hadir" stroke="#22C55E" fill="url(#gHad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Tren persentase kehadiran */}
        <Section title="Tren Persentase Kehadiran">
          {trend.length === 0 ? <Empty /> : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Line type="monotone" dataKey="rate" name="Kehadiran" stroke="#5B5FEF" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>

        {/* Status kehadiran (donut) */}
        <Section title="Status Kehadiran (rentang)">
          {statusData.length === 0 ? <Empty /> : (
            <div style={{ width: '100%', height: 240 }} className="flex items-center">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                    {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pr-2 space-y-1.5">
                {statusData.map((s) => (
                  <div key={s.name} className="flex items-center gap-2 text-sm">
                    <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
                    <span className="text-slate-600">{s.name}</span>
                    <span className="font-semibold ml-auto">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* Anggota per divisi */}
        <Section title="Anggota per Divisi">
          {divData.length === 0 ? <Empty /> : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={divData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <Tooltip />
                  <Bar dataKey="value" name="Anggota" radius={[6, 6, 0, 0]}>
                    {divData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>

        {/* Saldo kas per divisi */}
        <Section title="Saldo Kas per Divisi">
          {cashData.length === 0 ? <Empty /> : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={cashData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" width={72} tickFormatter={(v) => rupiah(v)} />
                  <Tooltip formatter={(v) => rupiah(v)} />
                  <Bar dataKey="value" name="Saldo" radius={[6, 6, 0, 0]}>
                    {cashData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
      </div>

      {/* Audit uang kas (Rupiah) */}
      <Section title={`Audit Uang Kas (Rupiah)${div ? ` — ${divisionLabel(div)}` : ' — Semua Divisi'}`}>
        {auditRows.length === 0 || cashCols.length === 0 ? <Empty /> : (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">
              Rincian kas dalam Rupiah (Rp). Pilih “Semua divisi” untuk rekap keseluruhan, atau pilih
              satu divisi untuk melihat kasnya saja. Data mengikuti hak akses: superadmin melihat semua
              divisi, sedangkan bendahara hanya divisinya sendiri.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-200">
                    <th className="py-2 pr-3 font-semibold">Divisi</th>
                    {cashCols.map((k) => (
                      <th key={k} className="py-2 px-3 font-semibold text-right whitespace-nowrap">{prettyCol(k)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auditRows.map((r, i) => (
                    <tr key={(r.division || '') + i} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: DIV_COLOR[r.division || ''] || '#5B5FEF' }} />
                          {divisionLabel(r.division)}
                        </span>
                      </td>
                      {cashCols.map((k) => (
                        <td key={k} className="py-2 px-3 text-right tabular-nums whitespace-nowrap">{rupiah(r[k])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {auditRows.length > 1 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 font-bold">
                      <td className="py-2 pr-3">Total</td>
                      {cashCols.map((k) => (
                        <td key={k} className="py-2 px-3 text-right tabular-nums whitespace-nowrap">{rupiah(auditTotals[k])}</td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Penjelasan tiap kolom */}
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="text-xs font-semibold text-slate-500 mb-2">Penjelasan kolom</div>
              <ul className="space-y-1.5 text-sm text-slate-600">
                {cashCols.map((k) => (
                  <li key={k} className="flex gap-2">
                    <span className="font-semibold text-slate-700 shrink-0">{prettyCol(k)}:</span>
                    <span>{COL_DESC[k] || 'Nilai dalam Rupiah.'}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-400 mt-3">
                Catatan: nilai saldo negatif berarti pengeluaran melebihi pemasukan. Semua angka
                mengacu pada data kas terkini di sistem (RPC <code>cash_division_summary</code>).
              </p>
            </div>
          </div>
        )}
      </Section>

      {/* Peringkat poin */}
      <Section title="Peringkat Poin (Top 10)">
        {topPoints.length === 0 ? <Empty /> : (
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            {topPoints.map((r) => (
              <li key={r.i} className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full grid place-items-center text-xs font-bold shrink-0
                  ${r.i < 3 ? 'text-white' : 'text-slate-500 bg-slate-100'}`}
                  style={r.i < 3 ? { background: ['#EAB308', '#94A3B8', '#B45309'][r.i] } : undefined}>
                  {r.i + 1}
                </span>
                <span className="flex-1 truncate text-sm font-medium">{r.name}</span>
                <span className="text-sm font-bold text-brand">{r.value}</span>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </div>
  );
}

function Empty() {
  return <p className="text-sm text-slate-400 py-6 text-center">Belum ada data pada rentang ini.</p>;
}
