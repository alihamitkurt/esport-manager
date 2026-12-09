import React, { useCallback, useEffect, useState } from 'react';
import { CheckCheck, Flag, RefreshCw, ShieldAlert } from 'lucide-react';
import { Card, EmptyState, LoadingState } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useEsports } from '../context/EsportsContext';

type ReportStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';
interface ReportRow {
  id: string;
  target_type: string;
  category: string;
  description: string;
  status: ReportStatus;
  resolution: string | null;
  created_at: string;
  target_snapshot: Record<string, unknown>;
  profile_id: string | null;
  team_id: string | null;
  tournament_id: string | null;
  event_id: string | null;
}

const statusLabels: Record<ReportStatus, string> = {
  pending: 'Bekliyor',
  reviewing: 'İnceleniyor',
  resolved: 'Çözüldü',
  rejected: 'Reddedildi',
};

function targetLabel(report: ReportRow): string {
  if (report.category === 'community_post') return 'Topluluk gönderisi';
  return ({ profile: 'Oyuncu profili', team: 'Takım', tournament: 'Turnuva', event: 'Etkinlik' } as Record<string, string>)[report.target_type] || 'İçerik';
}

export const AdminReportsPage: React.FC = () => {
  const { authUser } = useEsports();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [filter, setFilter] = useState<'all' | ReportStatus>('pending');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError('Supabase bağlantısı yapılandırılmamış.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const query = supabase.from('reports').select('id,target_type,category,description,status,resolution,created_at,target_snapshot,profile_id,team_id,tournament_id,event_id').order('created_at', { ascending: false }).limit(100);
    const { data, error: loadError } = await query;
    if (loadError) setError(loadError.message);
    else {
      const items = (data || []) as ReportRow[];
      setReports(items);
      setDrafts(Object.fromEntries(items.map((item) => [item.id, item.resolution || ''])));
    }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const updateReport = async (report: ReportRow, status: ReportStatus) => {
    if (!supabase || !authUser) return;
    setSavingId(report.id);
    setError('');
    setNotice('');
    const resolution = (drafts[report.id] || '').trim();
    const resolved = status === 'resolved' || status === 'rejected';
    const { error: updateError } = await supabase.from('reports').update({
      status,
      resolution: resolution || null,
      assignee_id: status === 'pending' ? null : authUser.id,
      resolved_at: resolved ? new Date().toISOString() : null,
    }).eq('id', report.id);
    if (updateError) setError(updateError.message);
    else {
      setNotice('Şikâyet durumu güncellendi.');
      await refresh();
    }
    setSavingId('');
  };

  const filtered = reports.filter((report) => filter === 'all' || report.status === filter);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-bozok-primary"><ShieldAlert className="h-4 w-4" /> Güven ve moderasyon</div>
          <h1 className="mt-2 text-2xl font-black text-bozok-text sm:text-3xl">Şikâyet yönetimi</h1>
          <p className="mt-2 max-w-2xl text-sm text-bozok-muted">Oyuncu, takım, turnuva ve topluluk içerikleri hakkındaki bildirimleri incele.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-bozok-border px-3 py-2 text-sm font-semibold text-bozok-text hover:bg-bozok-secondary disabled:opacity-50"><RefreshCw className="h-4 w-4" /> Yenile</button>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['pending','reviewing','resolved','rejected'] as const).map((status) => <Card key={status} className="p-4"><p className="text-xs text-bozok-muted">{statusLabels[status]}</p><p className="mt-1 text-2xl font-black text-bozok-text">{reports.filter((report) => report.status === status).length}</p></Card>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {(['pending','reviewing','resolved','rejected','all'] as const).map((value) => <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-lg border px-3 py-2 text-xs font-bold ${filter === value ? 'border-bozok-primary/50 bg-bozok-primary/10 text-bozok-primary' : 'border-bozok-border text-bozok-muted hover:text-bozok-text'}`}>{value === 'all' ? 'Tümü' : statusLabels[value]}</button>)}
      </div>
      {error && <p role="alert" className="rounded-xl border border-bozok-primary/35 bg-bozok-primary/10 p-3 text-sm text-bozok-primary">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-3 text-sm text-emerald-200">{notice}</p>}
      {loading ? <LoadingState label="Şikâyetler yükleniyor..." /> : filtered.length === 0 ? <EmptyState title="Bu filtrede şikâyet yok" description="Yeni bildirimler geldiğinde burada listelenecek." /> : (
        <div className="space-y-3">
          {filtered.map((report) => {
            const snapshot = report.target_snapshot || {};
            const postBody = typeof snapshot.post_body === 'string' ? snapshot.post_body : '';
            return (
              <Card key={report.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2"><Flag className="h-4 w-4 text-bozok-primary" /><span className="text-sm font-bold text-bozok-text">{targetLabel(report)}</span><span className="rounded-md border border-bozok-border px-2 py-1 text-[10px] text-bozok-muted">{report.category}</span></div>
                  <span className="text-xs text-bozok-muted">{new Date(report.created_at).toLocaleString('tr-TR')}</span>
                </div>
                {postBody && <blockquote className="mt-3 rounded-lg border-l-2 border-bozok-primary/60 bg-bozok-secondary p-3 text-sm text-bozok-muted">{postBody}</blockquote>}
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-bozok-text">{report.description}</p>
                <label className="mt-4 block text-xs font-bold text-bozok-muted">İnceleme notu / çözüm</label>
                <textarea value={drafts[report.id] || ''} onChange={(event) => setDrafts((current) => ({ ...current, [report.id]: event.target.value.slice(0, 1000) }))} rows={2} maxLength={1000} placeholder="Alınan aksiyonu veya ret gerekçesini yaz..." className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text outline-none focus:border-bozok-primary" />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-bozok-muted">Durum: {statusLabels[report.status]}</span>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={savingId === report.id} onClick={() => void updateReport(report,'reviewing')} className="rounded-lg border border-bozok-border px-3 py-2 text-xs font-bold text-bozok-text hover:bg-bozok-secondary">İncelemeye al</button>
                    <button type="button" disabled={savingId === report.id} onClick={() => void updateReport(report,'resolved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-900/40 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"><CheckCheck className="h-3.5 w-3.5" /> Çözüldü</button>
                    <button type="button" disabled={savingId === report.id} onClick={() => void updateReport(report,'rejected')} className="rounded-lg border border-bozok-primary/35 px-3 py-2 text-xs font-bold text-bozok-primary hover:bg-bozok-primary/10">Reddet</button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
