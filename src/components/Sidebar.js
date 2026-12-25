'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/Icons';

// Navigasi admin — 6 section (tiap halaman digabung jadi tab di dalamnya).
const GROUPS = [
  [null, [
    ['/dashboard', 'Beranda', 'grid'],
    ['/dashboard/anggota', 'Anggota', 'users'],      // superadmin-only (lihat SUPER_ONLY)
    ['/dashboard/kegiatan', 'Kegiatan', 'calendar'],
    ['/dashboard/tugas', 'Tugas & Poin', 'check'],
    ['/dashboard/komunitas', 'Komunitas', 'list'],
    ['/dashboard/kas', 'Kas', 'wallet'],
  ]],
];

// Menu untuk anggota (hanya yang bisa mereka akses di aplikasi).
const MEMBER_GROUPS = [
  [null, [
    ['/dashboard', 'Ringkasan', 'grid'],
    ['/dashboard/tugas-saya', 'Tugas', 'check'],
    ['/dashboard/kegiatan-saya', 'Kegiatan', 'calendar'],
    ['/dashboard/keaktifan', 'Keaktifan & Sertifikat', 'star'],
  ]],
];

// Menu pengurus terbatas untuk petugas (bukan admin): verifikasi & persetujuan.
const STAFF_GROUPS = [
  ['Pengurus', [
    ['/dashboard/kegiatan', 'Kehadiran', 'calendar'],
    ['/dashboard/stasiun', 'Stasiun Absensi', 'grid'],
    ['/dashboard/izin', 'Persetujuan Izin', 'clock'],
    ['/dashboard/rsvp', 'RSVP', 'users'],
    ['/dashboard/review', 'Review Tugas', 'check'],
  ]],
];

// Menu yang hanya untuk superadmin.
const SUPER_ONLY = new Set(['/dashboard/pengaturan', '/dashboard/audit', '/dashboard/anggota', '/dashboard/bulk']);

export default function Sidebar({ open, onClose, onLogout, canAdmin = true, canStaff = false, canSuper = false, isTreasurer = false }) {
  const path = usePathname();

  let groups;
  if (canAdmin) {
    // Admin biasa tidak melihat menu superadmin-only.
    groups = GROUPS
      .map(([label, items]) => [label, items.filter(([href]) => canSuper || !SUPER_ONLY.has(href))])
      .filter(([, items]) => items.length > 0);
  } else {
    groups = JSON.parse(JSON.stringify(MEMBER_GROUPS));
    if (canStaff) groups.push(...JSON.parse(JSON.stringify(STAFF_GROUPS)));
    if (isTreasurer) groups.push(['Keuangan', [['/dashboard/kas', 'Uang Kas', 'wallet']]]);
  }

  return (
    <>
      {/* overlay mobile */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/30 z-20 md:hidden transition ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />
      <aside
        className={`fixed md:sticky top-0 z-30 h-screen w-64 shrink-0 bg-white/85 backdrop-blur-xl border-r border-slate-200/70
                    flex flex-col transition-transform md:translate-x-0
                    ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-200/70 shrink-0">
          <img src="/umalink-logo.png" alt="Umalink" className="w-9 h-9 rounded-xl object-cover shadow-sm" />
          <div className="leading-tight">
            <div className="font-bold tracking-tight">Umalink</div>
            <div className="text-[11px] text-slate-400">Panel Pengurus</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-4">
          {groups.map(([label, items], gi) => (
            <div key={gi} className="space-y-1">
              {label && (
                <div className="px-3 pt-1 pb-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </div>
              )}
              {items.map(([href, text, ic]) => {
                const active = path === href || (href !== '/dashboard' && path.startsWith(href + '/'));
                const I = Icon[ic];
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onClose}
                    className={`group relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all
                      ${active
                        ? 'bg-brand text-white font-semibold shadow-md shadow-brand/30'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'}`}
                    style={active ? { backgroundImage: 'linear-gradient(135deg,#5B5FEF,#4A4FE6)' } : undefined}
                  >
                    {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-white/80" />}
                    {I && <I width={18} height={18} className="shrink-0" />}
                    <span>{text}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 p-3 pt-0 border-t border-slate-200/70 space-y-1 mt-1">
          {canSuper && (() => {
            const active = path === '/dashboard/pengaturan' || path.startsWith('/dashboard/pengaturan/');
            return (
              <Link href="/dashboard/pengaturan" onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition
                  ${active ? 'bg-brand text-white font-semibold' : 'text-slate-600 hover:bg-slate-100/80'}`}
                style={active ? { backgroundImage: 'linear-gradient(135deg,#5B5FEF,#4A4FE6)' } : undefined}>
                <Icon.swap width={18} height={18} className="shrink-0" />
                <span>Pengaturan</span>
              </Link>
            );
          })()}
          <button onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition">
            <Icon.logout width={18} height={18} />
            Keluar
          </button>
        </div>
      </aside>
    </>
  );
}
