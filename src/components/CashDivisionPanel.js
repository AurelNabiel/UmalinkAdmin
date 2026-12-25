'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { divisionLabel, fmtIDR } from '@/lib/constants';

const DIV_COLOR = {
  inti: '#5B5FEF', acara: '#F97316', humas: '#22C55E',
  danus: '#EC4899', perlengkapan: '#8B5CF6', media: '#EAB308',
};

/**
 * Saldo kas per divisi. Memanggil RPC cash_division_summary yang sudah
 * dibatasi RLS: superadmin melihat semua divisi, bendahara hanya divisinya.
 * Tidak mengubah logika/izin apa pun — hanya membaca data yang boleh dilihat.
 */
export default function CashDivisionPanel({ title = 'Saldo Kas per Divisi' }) {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.rpc('cash_division_summary');
      if (!active) return;
      setRows(error ? [] : (data || []));
    })();
    return () => { active = false; };
  }, []);

  if (rows === null) {
    return <div className="card p-4 animate-pulse h-28" />;
  }
  if (rows.length === 0) return null; // tak ada divisi yang boleh dilihat

  const total = rows.reduce((s, r) => s + Number(r.saldo ?? r.total ?? r.balance ?? 0), 0);
  const sorted = [...rows].sort(
    (a, b) => Number(b.saldo ?? b.total ?? 0) - Number(a.saldo ?? a.total ?? 0),
  );

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold">{title}</h2>
        <Link href="/dashboard/kas" className="text-xs text-brand font-medium hover:underline">Kelola</Link>
      </div>

      {rows.length > 1 && (
        <div className="rounded-xl bg-slate-50 px-3 py-2 mb-3 flex items-center justify-between">
          <span className="text-xs text-slate-400">Total semua divisi</span>
          <span className="text-lg font-extrabold">{fmtIDR(total)}</span>
        </div>
      )}

      <div className="space-y-2">
        {sorted.map((r, i) => {
          const code = r.division || '';
          const saldo = Number(r.saldo ?? r.total ?? r.balance ?? 0);
          return (
            <div key={code || i} className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: DIV_COLOR[code] || '#5B5FEF' }} />
              <span className="text-sm text-slate-600 flex-1 min-w-0 truncate">{divisionLabel(code)}</span>
              <span className="text-sm font-bold">{fmtIDR(saldo)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
