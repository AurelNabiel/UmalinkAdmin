'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/Icons';

/**
 * Bottom navigation untuk mobile (admin/superadmin). Tombol "Lainnya"
 * membuka drawer sidebar penuh lewat onMore().
 */
export default function BottomNav({ canSuper = false, onMore }) {
  const path = usePathname();

  const items = [
    ['/dashboard', 'Beranda', 'grid'],
    ['/dashboard/kegiatan', 'Kegiatan', 'calendar'],
    canSuper
      ? ['/dashboard/anggota', 'Anggota', 'users']
      : ['/dashboard/tugas', 'Tugas', 'check'],
    ['/dashboard/kas', 'Kas', 'wallet'],
  ];

  const isActive = (href) =>
    path === href || (href !== '/dashboard' && path.startsWith(href + '/'));

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 backdrop-blur-xl border-t border-slate-200/70 flex">
      {items.map(([href, label, ic]) => {
        const I = Icon[ic];
        const active = isActive(href);
        return (
          <Link key={href} href={href}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium transition
              ${active ? 'text-brand' : 'text-slate-500'}`}>
            {I && <I width={20} height={20} />}
            <span>{label}</span>
          </Link>
        );
      })}
      <button onClick={onMore}
        className="flex-1 flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium text-slate-500">
        <Icon.list width={20} height={20} />
        <span>Lainnya</span>
      </button>
    </nav>
  );
}
