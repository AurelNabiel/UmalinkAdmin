'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Spinner, ErrorBox, Modal } from '@/components/ui';
import { Icon } from '@/components/Icons';
import { divisionLabel } from '@/lib/constants';

function timeInfo(a) {
  const now = new Date(), s = new Date(a.start_time), e = a.end_time ? new Date(a.end_time) : s;
  if (now >= s && now <= e) return { label: 'Berlangsung', color: '#22C55E' };
  if (now < s) {
    const d = Math.ceil((s - now) / 86400000);
    return { label: d <= 0 ? 'Hari ini' : `${d} hari lagi`, color: '#5B5FEF' };
  }
  return { label: 'Selesai', color: '#94A3B8' };
}
function fmtJam(d) {
  return new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function KegiatanSayaPage() {
  const [acts, setActs] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    const { data: prof } = await supabase.from('profiles').select('division').eq('id', uid).maybeSingle();
    const myDiv = prof?.division || null;
    const { data, error } = await supabase.from('activities').select('*').order('start_time', { ascending: false }).limit(100);
    if (error) { setErr(error.message); return; }
    const filtered = (data || []).filter((a) => a.division == null || a.division === myDiv);
    setActs(filtered);
  }, []);
  useEffect(() => { load(); }, [load]);

  const groups = useMemo(() => {
    const now = new Date();
    const up = (acts || []).filter((a) => new Date(a.end_time || a.start_time) >= now)
      .sort((x, y) => new Date(x.start_time) - new Date(y.start_time));
    const past = (acts || []).filter((a) => new Date(a.end_time || a.start_time) < now);
    return { up, past };
  }, [acts]);

  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!acts) return <Spinner />;
  if (acts.length === 0) {
    return <div className="card p-10 text-center text-slate-400">Belum ada kegiatan.</div>;
  }

  return (
    <div className="space-y-5 max-w-3xl">
      {groups.up.length > 0 && (
        <Section title="Akan datang">
          {groups.up.map((a) => <ActCard key={a.id} a={a} canLeave />)}
        </Section>
      )}
      {groups.past.length > 0 && (
        <Section title="Selesai">
          {groups.past.map((a) => <ActCard key={a.id} a={a} />)}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="font-semibold text-slate-500 text-sm mb-2">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ActCard({ a, canLeave = false }) {
  const t = timeInfo(a);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className="w-11 h-11 rounded-xl bg-brand-light grid place-items-center shrink-0">
        <Icon.calendar width={20} height={20} color="#5B5FEF" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate">{a.title}</div>
        <div className="text-xs text-slate-400 truncate">
          {divisionLabel(a.division)} · {fmtJam(a.start_time)}
        </div>
        {a.description && <div className="text-xs text-slate-500 mt-0.5 truncate">{a.description}</div>}
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <span className="badge" style={{ background: t.color + '1a', color: t.color }}>{t.label}</span>
        {canLeave && (
          done
            ? <span className="text-[11px] text-green-600 font-semibold">Izin diajukan ✓</span>
            : <button onClick={() => setOpen(true)}
                className="text-[11px] font-semibold text-brand hover:underline">Ajukan izin</button>
        )}
      </div>
      {open && (
        <LeaveModal
          activity={a}
          onClose={() => setOpen(false)}
          onDone={() => { setDone(true); setOpen(false); }}
        />
      )}
    </div>
  );
}

const KINDS = [['izin', 'Izin'], ['sakit', 'Sakit']];

function LeaveModal({ activity, onClose, onDone }) {
  const [kind, setKind] = useState('izin');
  const [reason, setReason] = useState('');
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit() {
    if (!reason.trim()) { setErr('Alasan wajib diisi.'); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('request_leave', {
      p_activity_id: activity.id,
      p_kind: kind,
      p_reason: reason.trim(),
      p_proof_url: proof.trim() || null,
    });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    onDone();
  }

  return (
    <Modal onClose={onClose}>
      <div className="font-bold text-lg">Ajukan Izin</div>
      <div className="text-sm text-slate-500 mt-0.5 mb-4">{activity.title}</div>

      <label className="text-sm font-medium">Jenis</label>
      <div className="flex gap-2 mt-1 mb-3">
        {KINDS.map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition
              ${kind === k ? 'bg-brand text-white border-brand' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
            {l}
          </button>
        ))}
      </div>

      <label className="text-sm font-medium">Alasan</label>
      <textarea className="input mt-1 mb-3 resize-none" rows={3}
        value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tuliskan alasan…" />

      <label className="text-sm font-medium">Link bukti <span className="text-slate-400 font-normal">(opsional)</span></label>
      <input className="input mt-1 mb-4" value={proof} onChange={(e) => setProof(e.target.value)}
        placeholder="https://… (foto surat sakit, dll.)" />

      {err && <p className="text-sm text-red-600 mb-2">{err}</p>}
      <div className="flex gap-2">
        <button onClick={onClose} className="btn-ghost flex-1">Batal</button>
        <button onClick={submit} disabled={busy} className="btn-brand flex-1">{busy ? 'Mengirim…' : 'Kirim'}</button>
      </div>
    </Modal>
  );
}
