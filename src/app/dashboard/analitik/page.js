'use client';

import { useMemo } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useAsync, AsyncBlock, ListSkeleton } from '@/components/async';
import { Section, StatCard } from '@/components/ui';
import { Icon } from '@/components/Icons';
import { divisionLabel, fmtIDR } from '@/lib/constants';

const DIV_COLOR = {
  dance_cover: '#5B5FEF', kasei: '#22C55E', manga: '#F59E0B', '': '#94a3b8',
};
const STATUS_COLOR = {
  hadir: '#22C55E', izin: '#F59E0B', alpha: '#EF4444', alfa: '#EF4444',
  terlambat: '#3B82F6', sakit: '#8B5CF6',
};

export default function AnalitikPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Analitik</h2>
        <p className="text-sm text-slate-400">Ringkasan statistik organisasi.</p>
      </div>
      <KpiRow />
      <div className="grid lg:grid-cols-2 gap-5">
        <MembersPerDivision />
        <AttendanceBreakdown />
        <CashPerDivision />
        <PointsLeaderboard />
      </div>
    </div>
  );
}

// ---- KPI utama (gabungan beberapa sumber) ----
function KpiRow() {
  const state = useAsync(async () => {
    const [pr, ac, att, co] = await Promise.all([
      supabase.from('profiles').select('division'),
      supabase.from('activities').select('id'),
      supabase.from('attendances').select('status'),
      supabase.rpc('cash_overview'),
    ]);
    const members = (pr.data || []).length;
    const activities = (ac.data || []).length;
    const atts = att.data || [];
    const hadir = atts.filter((r) => r.status === 'hadir').length;
    const rate = atts.length ? Math.round((hadir / atts.length) * 100) : 0;
    const saldo = co.data && co.data[0] ? co.data[0].saldo : 0;
    return { members, activities, rate, saldo };
  }, []);

  return (
    <AsyncBlock state={state} skeleton={<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />)}
    </div>}>
      {(k) => (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Anggota" value={k.members} icon={Icon.users} from="#5B5FEF" to="#7C4DFF" />
          <StatCard label="Total Kegiatan" value={k.activities} icon={Icon.calendar} from="#F59E0B" to="#F97316" />
          <StatCard label="Rata-rata Kehadiran" value={`${k.rate}%`} icon={Icon.check} from="#22C55E" to="#16A34A" />
          <StatCard label="Saldo Kas" value={fmtIDR(k.saldo)} icon={Icon.wallet} from="#EC4899" to="#DB2777" />
        </div>
      )}
    </AsyncBlock>
  );
}

// ---- Anggota per divisi ----
function MembersPerDivision() {
  const state = useAsync(() => supabase.from('profiles').select('division'), []);
  return (
    <Section title="Anggota per Divisi">
      <AsyncBlock state={state} skeleton={<ListSkeleton rows={3} />}>
        {(rows) => {
          const counts = {};
          (rows || []).forEach((r) => { const k = r.division || ''; counts[k] = (counts[k] || 0) + 1; });
          const items = Object.entries(counts)
            .map(([k, v]) => ({ label: divisionLabel(k), value: v, color: DIV_COLOR[k] || '#5B5FEF' }))
            .sort((a, b) => b.value - a.value);
          return <BarList items={items} />;
        }}
      </AsyncBlock>
    </Section>
  );
}

// ---- Status kehadiran ----
function AttendanceBreakdown() {
  const state = useAsync(() => supabase.from('attendances').select('status'), []);
  return (
    <Section title="Status Kehadiran">
      <AsyncBlock state={state} skeleton={<ListSkeleton rows={3} />}>
        {(rows) => {
          const counts = {};
          (rows || []).forEach((r) => { const k = r.status || 'lainnya'; counts[k] = (counts[k] || 0) + 1; });
          const items = Object.entries(counts)
            .map(([k, v]) => ({ label: cap(k), value: v, color: STATUS_COLOR[k] || '#94a3b8' }))
            .sort((a, b) => b.value - a.value);
          return <BarList items={items} suffix=" kali" />;
        }}
      </AsyncBlock>
    </Section>
  );
}

// ---- Saldo kas per divisi ----
function CashPerDivision() {
  const state = useAsync(() => supabase.rpc('cash_division_summary'), []);
  return (
    <Section title="Saldo Kas per Divisi">
      <AsyncBlock state={state} skeleton={<ListSkeleton rows={3} />}>
        {(rows) => {
          const items = (rows || [])
            .map((r) => ({ label: divisionLabel(r.division), value: Number(r.saldo || 0), color: DIV_COLOR[r.division || ''] || '#5B5FEF' }))
            .sort((a, b) => b.value - a.value);
          return <BarList items={items} money />;
        }}
      </AsyncBlock>
    </Section>
  );
}

// ---- Leaderboard poin (adaptif thd kolom RPC) ----
function PointsLeaderboard() {
  const state = useAsync(() => supabase.rpc('admin_points_overview'), []);
  return (
    <Section title="Peringkat Poin (Top 10)">
      <AsyncBlock state={state} skeleton={<ListSkeleton rows={5} />}>
        {(rows) => {
          const list = rows || [];
          if (!list.length) return <Empty />;
          const keys = Object.keys(list[0]);
          const nameKey = keys.find((k) => /name|nama/i.test(k)) || keys[0];
          const pointKey = keys.find((k) => /(points?|poin|total|skor|score)/i.test(k) && typeof list[0][k] === 'number') || keys[1];
          const top = [...list]
            .sort((a, b) => Number(b[pointKey] || 0) - Number(a[pointKey] || 0))
            .slice(0, 10);
          return (
            <ol className="space-y-2">
              {top.map((r, i) => (
                <li key={r.id || i} className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full grid place-items-center text-xs font-bold shrink-0
                    ${i < 3 ? 'text-white' : 'text-slate-500 bg-slate-100'}`}
                    style={i < 3 ? { background: ['#EAB308', '#94A3B8', '#B45309'][i] } : undefined}>
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate text-sm font-medium">{r[nameKey] ?? '-'}</span>
                  <span className="text-sm font-bold text-brand">{Number(r[pointKey] || 0)}</span>
                </li>
              ))}
            </ol>
          );
        }}
      </AsyncBlock>
    </Section>
  );
}

// ---- Komponen bar sederhana (tanpa dependency) ----
function BarList({ items, money = false, suffix = '' }) {
  if (!items || items.length === 0) return <Empty />;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="space-y-3">
      {items.map((it, idx) => (
        <div key={idx}>
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-slate-600">{it.label}</span>
            <span className="font-semibold">{money ? fmtIDR(it.value) : it.value}{!money ? suffix : ''}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full transition-all"
              style={{ width: `${Math.max((it.value / max) * 100, 2)}%`, background: it.color || '#5B5FEF' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Empty() {
  return <p className="text-sm text-slate-400">Belum ada data.</p>;
}

function cap(s) {
  return String(s).charAt(0).toUpperCase() + String(s).slice(1);
}
