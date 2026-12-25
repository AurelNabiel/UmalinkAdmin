'use client';

import { useEffect, useState } from 'react';

/**
 * Tab sederhana yang menyimpan posisi di URL hash (mis. #izin) agar bisa
 * di-deep-link dari sidebar tanpa butuh Suspense (useSearchParams).
 * tabs: [{ key, label, render: () => ReactNode }]
 */
export function Tabs({ tabs, right = null }) {
  const keys = tabs.map((t) => t.key);
  const [key, setKey] = useState(keys[0]);

  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent((window.location.hash || '').replace('#', ''));
      if (h && keys.includes(h)) setKey(h);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (k) => { setKey(k); try { history.replaceState(null, '', `#${k}`); } catch {} };
  const active = tabs.find((t) => t.key === key) || tabs[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => go(t.key)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition
                ${t.key === active.key
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
              {t.label}
            </button>
          ))}
        </div>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      <div key={active.key}>{active.render()}</div>
    </div>
  );
}
