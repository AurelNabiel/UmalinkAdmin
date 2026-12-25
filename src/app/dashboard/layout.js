'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import Sidebar from '@/components/Sidebar';
import BottomNav from '@/components/BottomNav';
import LoadingScreen from '@/components/LoadingScreen';
import { MeContext } from '@/lib/me';

const TITLES = {
  '/dashboard': 'Beranda',
  '/dashboard/anggota': 'Kelola Anggota',
  '/dashboard/bulk': 'Import Anggota',
  '/dashboard/analitik': 'Analitik',
  '/dashboard/laporan': 'Laporan & Export',
  '/dashboard/kegiatan': 'Kegiatan',
  '/dashboard/tugas': 'Tugas & Poin',
  '/dashboard/komunitas': 'Komunitas',
  '/dashboard/pengumuman': 'Pengumuman',
  '/dashboard/izin': 'Persetujuan Izin',
  '/dashboard/rsvp': 'Konfirmasi Hadir (RSVP)',
  '/dashboard/stasiun': 'Stasiun Absensi',
  '/dashboard/review': 'Review Tugas',
  '/dashboard/galeri': 'Galeri Dokumentasi',
  '/dashboard/komentar': 'Moderasi Komentar',
  '/dashboard/merch': 'Kelola Merch',
  '/dashboard/penukaran': 'Penukaran Poin',
  '/dashboard/poin': 'Poin & Sertifikat',
  '/dashboard/kas': 'Uang Kas',
  '/dashboard/carousel': 'Carousel & Berita',
  '/dashboard/pengaturan': 'Pengaturan',
  '/dashboard/audit': 'Audit Log',
  '/dashboard/tugas-saya': 'Tugas Saya',
  '/dashboard/kegiatan-saya': 'Kegiatan',
  '/dashboard/keaktifan': 'Keaktifan & Sertifikat',
};

const PREVIEW_ROLES = [
  ['superadmin', 'Superadmin (saya)'],
  ['admin', 'Admin'],
  ['petugas', 'Petugas'],
  ['anggota', 'Anggota'],
];

const flagsFor = (role) => ({
  canAdmin: ['admin', 'superadmin'].includes(role),
  canStaff: ['petugas', 'admin', 'superadmin'].includes(role),
  canSuper: role === 'superadmin',
});

// Halaman khusus superadmin (admin biasa tidak boleh).
// Anggota & Bulk Register ikut: keduanya memakai admin_provision_member (superadmin).
const SUPER_ONLY = ['/dashboard/pengaturan', '/dashboard/audit', '/dashboard/anggota', '/dashboard/bulk'];

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState(null);
  const [checking, setChecking] = useState(true);
  const [open, setOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState(null); // hanya untuk superadmin

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { router.replace('/login'); return; }
      const uid = data.session.user.id;
      const { data: prof } = await supabase
        .from('profiles').select('full_name, role, is_treasurer').eq('id', uid).maybeSingle();
      if (!prof) {
        await supabase.auth.signOut();
        router.replace('/login');
        return;
      }
      const isTreasurer = prof.is_treasurer === true;
      if (active) {
        setMe({ ...prof, email: data.session.user.email, isTreasurer });
        setChecking(false);
      }
    })();
    return () => { active = false; };
  }, [router]);

  // Pulihkan pilihan pratinjau (khusus superadmin).
  useEffect(() => {
    if (!me) return;
    if (me.role !== 'superadmin') { setPreviewRole(null); return; }
    try {
      const v = localStorage.getItem('umalink_preview_role');
      if (v && v !== me.role && PREVIEW_ROLES.some(([r]) => r === v)) setPreviewRole(v);
    } catch {}
  }, [me]);

  const realRole = me?.role;
  const isSuper = realRole === 'superadmin';
  const effRole = (isSuper && previewRole) ? previewRole : realRole;
  const eff = flagsFor(effRole || 'anggota');

  // Objek yang dibagikan ke halaman: role EFEKTIF (ikut pratinjau) + info asli.
  const effMe = me ? {
    ...me,
    role: effRole,
    canAdmin: eff.canAdmin,
    canStaff: eff.canStaff,
    canSuper: eff.canSuper,
    realRole,
    isSuper,
    previewRole: isSuper ? previewRole : null,
  } : null;

  function changePreview(r) {
    const val = (!r || r === realRole) ? null : r;
    setPreviewRole(val);
    try {
      if (val) localStorage.setItem('umalink_preview_role', val);
      else localStorage.removeItem('umalink_preview_role');
    } catch {}
    router.replace('/dashboard'); // mulai dari Ringkasan agar tak terjebak di halaman terlarang
  }

  // Batasi navigasi sesuai role EFEKTIF (agar pratinjau terasa nyata).
  useEffect(() => {
    if (checking || !me) return;
    // Halaman superadmin-only: admin biasa pun ditolak.
    if (!eff.canSuper && SUPER_ONLY.some((r) => path === r || path.startsWith(r + '/'))) {
      router.replace('/dashboard'); return;
    }
    if (eff.canAdmin) return;
    const allowed = ['/dashboard', '/dashboard/tugas-saya', '/dashboard/kegiatan-saya', '/dashboard/keaktifan'];
    if (eff.canStaff) allowed.push('/dashboard/kegiatan', '/dashboard/stasiun', '/dashboard/izin', '/dashboard/rsvp', '/dashboard/review');
    if (me.isTreasurer) allowed.push('/dashboard/kas');
    const ok = allowed.some((r) => path === r || path.startsWith(r + '/'));
    if (!ok) router.replace('/dashboard');
  }, [path, checking, me, eff.canAdmin, eff.canStaff, eff.canSuper, router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (checking) {
    return <LoadingScreen tagline="Menyiapkan panel pengurus…" />;
  }

  const title = TITLES[path] || (path.startsWith('/dashboard/tugas/') ? 'Review Tugas' : 'Dashboard');

  return (
    <div className="flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} onLogout={logout}
        canAdmin={eff.canAdmin} canStaff={eff.canStaff} canSuper={eff.canSuper} isTreasurer={me?.isTreasurer === true} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-10 h-16 bg-white/70 backdrop-blur-xl border-b border-slate-200/70 flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button className="md:hidden p-2 rounded-lg hover:bg-slate-100" onClick={() => setOpen(true)}>
              <span className="block w-5 h-0.5 bg-slate-700 mb-1" />
              <span className="block w-5 h-0.5 bg-slate-700 mb-1" />
              <span className="block w-5 h-0.5 bg-slate-700" />
            </button>
            <img src="/umalink-logo.png" alt="Umalink" className="md:hidden w-8 h-8 rounded-lg object-cover" />
            <div className="flex items-center gap-2.5">
              <span className="hidden md:block w-1.5 h-6 rounded-full" style={{ background: 'linear-gradient(180deg,#5B5FEF,#22D3EE)' }} />
              <h1 className="text-lg font-bold tracking-tight">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isSuper && (
              <label className="flex items-center gap-1.5">
                <span className="hidden md:inline text-[11px] text-slate-400 font-medium">Lihat sebagai</span>
                <select
                  value={previewRole || realRole}
                  onChange={(e) => changePreview(e.target.value)}
                  className={`text-xs font-semibold rounded-lg border px-2 py-1.5 outline-none cursor-pointer transition
                    ${previewRole ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white border-slate-200 text-slate-600'}`}
                >
                  {PREVIEW_ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}
                </select>
              </label>
            )}
            <div className="text-right leading-tight hidden sm:block">
              <div className="text-sm font-semibold">{me?.full_name || 'Admin'}</div>
              <div className="text-[11px] text-slate-400 capitalize">{realRole}</div>
            </div>
            <div className="w-9 h-9 rounded-full grid place-items-center text-white font-bold ring-2 ring-white shadow-md"
                 style={{ background: 'linear-gradient(135deg,#5B5FEF,#22D3EE)' }}>
              {(me?.full_name || 'A').trim().charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {isSuper && previewRole && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-800 text-xs px-4 md:px-6 py-2 flex items-center justify-between gap-3">
            <span className="min-w-0">
              Mode pratinjau — tampil sebagai <b className="capitalize">{previewRole}</b>.
              <span className="hidden sm:inline"> Hanya mengubah menu &amp; tampilan, bukan izin asli Anda.</span>
            </span>
            <button onClick={() => changePreview(null)} className="shrink-0 font-semibold underline hover:no-underline">
              Keluar pratinjau
            </button>
          </div>
        )}

        <main key={`${path}:${effRole}`} className="flex-1 p-4 md:p-6 pb-24 md:pb-6 animate-fade-up">
          <MeContext.Provider value={effMe}>{children}</MeContext.Provider>
        </main>
      </div>
      {eff.canAdmin && <BottomNav canSuper={eff.canSuper} onMore={() => setOpen(true)} />}
    </div>
  );
}
