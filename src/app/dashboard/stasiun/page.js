'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabaseClient';
import { Spinner } from '@/components/ui';
import { fmtDate, divisionLabel } from '@/lib/constants';

const STATUSES = ['hadir', 'izin', 'sakit', 'alpha'];
const SC = { hadir: '#22C55E', izin: '#F59E0B', sakit: '#3B82F6', alpha: '#EF4444', pending: '#94a3b8' };

export default function StasiunPage() {
  const [acts, setActs] = useState(null);
  const [act, setAct] = useState(null);

  useEffect(() => {
    supabase.from('activities')
      .select('id, title, start_time, division')
      .order('start_time', { ascending: false })
      .limit(100)
      .then(({ data }) => setActs(data || []));
  }, []);

  if (!act) return <Picker acts={acts} onPick={setAct} />;
  return <Station act={act} onExit={() => setAct(null)} />;
}

/* --------------------------- Pemilih kegiatan --------------------------- */
function Picker({ acts, onPick }) {
  const [q, setQ] = useState('');
  if (!acts) return <Spinner />;
  const s = q.trim().toLowerCase();
  const shown = s ? acts.filter((a) => (a.title || '').toLowerCase().includes(s)) : acts;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Stasiun Absensi</h2>
        <p className="text-sm text-slate-500">Pilih kegiatan untuk menampilkan QR absen dan memantau kehadiran secara langsung.</p>
      </div>
      <input className="input max-w-sm" placeholder="Cari kegiatan…" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 ? (
        <div className="card p-8 text-center text-slate-400">Tidak ada kegiatan.</div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((a) => (
            <button key={a.id} onClick={() => onPick(a)}
              className="card p-5 text-left hover:-translate-y-0.5 transition">
              <div className="font-bold">{a.title}</div>
              <div className="text-xs text-slate-400 mt-1">{divisionLabel(a.division)} · {fmtDate(a.start_time)}</div>
              <div className="text-xs text-brand font-semibold mt-3">Buka stasiun →</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------- Stasiun ------------------------------- */
function Station({ act, onExit }) {
  const [img, setImg] = useState('');
  const [qrErr, setQrErr] = useState('');
  const [count, setCount] = useState(60);
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [fs, setFs] = useState(false);
  const qrTimer = useRef(null);
  const rosterTimer = useRef(null);

  const refreshQr = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('issue_activity_qr', { p_activity_id: act.id });
      if (error) throw error;
      const url = await QRCode.toDataURL(data, { width: 520, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } });
      setImg(url); setQrErr(''); setCount(60);
    } catch (e) {
      setQrErr(e.message || 'Gagal membuat QR');
    }
  }, [act.id]);

  const loadRoster = useCallback(async () => {
    const { data } = await supabase.rpc('activity_roster', { p_activity_id: act.id });
    setRows(data || []);
  }, [act.id]);

  useEffect(() => {
    refreshQr();
    loadRoster();
    qrTimer.current = setInterval(() => {
      setCount((c) => { if (c <= 1) { refreshQr(); return 60; } return c - 1; });
    }, 1000);
    rosterTimer.current = setInterval(loadRoster, 10000); // roster live saat anggota scan
    return () => { clearInterval(qrTimer.current); clearInterval(rosterTimer.current); };
  }, [refreshQr, loadRoster]);

  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.();
  }

  async function mark(userId, status) {
    setBusyId(userId);
    const { error } = await supabase.rpc('mark_attendance_manual', {
      p_activity_id: act.id, p_user_id: userId, p_status: status,
    });
    setBusyId(null);
    if (error) { alert('Gagal: ' + error.message); return; }
    loadRoster();
  }

  const counts = useMemo(() => {
    const c = { hadir: 0, izin: 0, sakit: 0, alpha: 0, belum: 0 };
    (rows || []).forEach((r) => { if (r.status) c[r.status] = (c[r.status] || 0) + 1; else c.belum++; });
    return c;
  }, [rows]);

  const total = rows ? rows.length : 0;
  const s = q.trim().toLowerCase();
  const shown = (rows || []).filter((r) => (r.full_name || '').toLowerCase().includes(s));

  return (
    <div className="space-y-4">
      {/* Bar atas */}
      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={onExit} className="btn-ghost py-2">← Ganti kegiatan</button>
        <div className="min-w-0">
          <h2 className="text-lg font-bold truncate">{act.title}</h2>
          <div className="text-xs text-slate-400">{divisionLabel(act.division)} · {fmtDate(act.start_time)}</div>
        </div>
        <button onClick={toggleFs} className="btn-ghost py-2 ml-auto">{fs ? 'Keluar layar penuh' : 'Layar penuh'}</button>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 items-start">
        {/* Panel QR */}
        <div className="card p-6 text-center">
          <div className="text-sm font-semibold text-slate-500 mb-4">Pindai untuk absen</div>
          <div className="grid place-items-center">
            {qrErr ? (
              <div className="w-[min(78vw,460px)] aspect-square grid place-items-center text-red-600 text-sm">{qrErr}</div>
            ) : img ? (
              <img src={img} alt="QR" className="w-[min(78vw,460px)] aspect-square rounded-2xl border border-slate-100" />
            ) : (
              <div className="w-[min(78vw,460px)] aspect-square grid place-items-center text-slate-400">Memuat…</div>
            )}
          </div>
          {/* Hitung mundur */}
          <div className="mt-5 max-w-sm mx-auto">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Kode berganti otomatis</span><span className="font-semibold text-brand">{count}s</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-brand transition-all duration-1000 ease-linear"
                style={{ width: `${(count / 60) * 100}%` }} />
            </div>
          </div>
          <button onClick={refreshQr} className="btn-ghost mt-4">Perbarui sekarang</button>
        </div>

        {/* Panel kehadiran */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="text-sm font-semibold text-slate-500">Kehadiran langsung</div>
            <div className="text-xs text-slate-400">{counts.hadir + counts.izin + counts.sakit + counts.alpha}/{total} tercatat</div>
          </div>

          {/* Kartu angka */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-4">
            {STATUSES.map((st) => (
              <div key={st} className="rounded-xl p-3 text-center" style={{ background: SC[st] + '14' }}>
                <div className="text-2xl font-bold" style={{ color: SC[st] }}>{counts[st]}</div>
                <div className="text-[11px] capitalize text-slate-500">{st}</div>
              </div>
            ))}
            <div className="rounded-xl p-3 text-center bg-slate-100">
              <div className="text-2xl font-bold text-slate-500">{counts.belum}</div>
              <div className="text-[11px] text-slate-500">belum</div>
            </div>
          </div>

          <input className="input mb-3" placeholder="Cari anggota…" value={q} onChange={(e) => setQ(e.target.value)} />

          <div className="max-h-[48vh] overflow-y-auto -mx-1 px-1">
            {!rows ? <Spinner /> : shown.length === 0 ? (
              <p className="text-sm text-slate-400 p-4 text-center">Tidak ada anggota.</p>
            ) : shown.map((r) => (
              <div key={r.member_id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm truncate">{r.full_name || '-'}</div>
                  <div className="text-xs" style={{ color: SC[r.status] || '#94a3b8' }}>{r.status || 'belum absen'}</div>
                </div>
                <div className="flex gap-1">
                  {STATUSES.map((st) => (
                    <button key={st} disabled={busyId === r.member_id} onClick={() => mark(r.member_id, st)} title={st}
                      className={`w-8 h-8 rounded-lg text-[10px] font-bold uppercase transition
                        ${r.status === st ? 'text-white' : 'text-slate-500 bg-slate-100 hover:bg-slate-200'}`}
                      style={r.status === st ? { background: SC[st] } : {}}>
                      {st[0]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
