'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal yang selalu di tengah viewport & bisa discroll sendiri bila kontennya
 * panjang. Dirender lewat portal ke <body> supaya tidak terpengaruh ancestor
 * yang punya `transform` (mis. animasi fade-up pada <main>) yang membuat
 * `position: fixed` menempel ke halaman, bukan ke layar.
 */
export function Modal({ onClose, children, maxWidth = 'max-w-sm' }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // kunci scroll latar
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 overflow-y-auto overscroll-contain" onClick={onClose}>
      <div className="min-h-full flex items-start sm:items-center justify-center p-4">
        <div
          className={`bg-white rounded-2xl shadow-soft w-full ${maxWidth} p-6 animate-fade-up my-auto`}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Pagination ringkas dengan jendela nomor halaman + elipsis. */
export function Pagination({ page, pageCount, onPage, className = '' }) {
  if (!pageCount || pageCount <= 1) return null;
  const win = [];
  const push = (n) => { if (!win.includes(n) && n >= 1 && n <= pageCount) win.push(n); };
  push(1); push(2);
  for (let n = page - 1; n <= page + 1; n++) push(n);
  push(pageCount - 1); push(pageCount);
  win.sort((a, b) => a - b);

  const items = [];
  let prev = 0;
  for (const n of win) {
    if (n - prev > 1) items.push(`gap-${n}`);
    items.push(n);
    prev = n;
  }

  const base = 'min-w-[34px] h-[34px] px-2 rounded-lg text-sm font-semibold border transition';
  return (
    <div className={`flex items-center justify-center flex-wrap gap-1.5 ${className}`}>
      <button onClick={() => onPage(page - 1)} disabled={page <= 1}
        className={`${base} bg-white border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white`}>‹</button>
      {items.map((it) =>
        typeof it === 'string'
          ? <span key={it} className="px-1 text-slate-400">…</span>
          : (
            <button key={it} onClick={() => onPage(it)}
              className={`${base} ${it === page
                ? 'bg-brand text-white border-brand'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
              {it}
            </button>
          )
      )}
      <button onClick={() => onPage(page + 1)} disabled={page >= pageCount}
        className={`${base} bg-white border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white`}>›</button>
    </div>
  );
}

// Blok skeleton tunggal.
export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />;
}

// Placeholder konten saat memuat - skeleton halus (bukan spinner penuh layar).
export function Spinner() {
  return (
    <div className="space-y-4 animate-fade-up">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
      </div>
      <Skeleton className="h-5 w-40 rounded" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

export function Empty({ children }) {
  return (
    <div className="card p-8 text-center text-slate-400">{children}</div>
  );
}

export function ErrorBox({ children }) {
  return (
    <div className="card p-4 text-red-600 bg-red-50 border-red-100">{children}</div>
  );
}

// Kartu statistik berwarna dengan gradien & ikon.
export function StatCard({ label, value, icon: I, from, to }) {
  return (
    <div className="rounded-2xl p-5 text-white shadow-soft relative overflow-hidden"
         style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
      {I && (
        <div className="w-10 h-10 rounded-xl bg-white/20 grid place-items-center mb-3 relative">
          <I width={20} height={20} />
        </div>
      )}
      <div className="text-3xl font-extrabold relative">{value}</div>
      <div className="text-sm text-white/85 mt-0.5 relative">{label}</div>
    </div>
  );
}

export function Section({ title, action, children }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    pending: 'bg-amber-100 text-amber-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
  };
  const label = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' };
  return <span className={`badge ${map[status] || 'bg-slate-100 text-slate-600'}`}>{label[status] || status}</span>;
}
