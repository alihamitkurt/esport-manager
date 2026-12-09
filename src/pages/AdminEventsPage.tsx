import React, { useCallback, useEffect, useState } from 'react';
import { Archive, CalendarDays, Edit3, ExternalLink, MapPin, Plus, RefreshCw, Save, Users, X } from 'lucide-react';
import {
  archiveManagedEvent,
  listManagedEvents,
  saveManagedEvent,
  type ManagedEvent,
  type ManagedEventInput,
  type ManagedEventStatus,
  type ManagedEventVisibility,
  type ManagedUniversity,
} from '../repositories/eventManagementRepository';

type EventFormState = {
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string;
  capacity: string;
  registrationUrl: string;
  universityId: string;
  visibility: ManagedEventVisibility;
  status: ManagedEventStatus;
};

const emptyForm: EventFormState = {
  title: '',
  description: '',
  startsAt: '',
  endsAt: '',
  location: '',
  capacity: '',
  registrationUrl: '',
  universityId: '',
  visibility: 'private',
  status: 'draft',
};

const statusLabels: Record<ManagedEventStatus, string> = {
  draft: 'Taslak',
  published: 'Yayımlandı',
  cancelled: 'İptal edildi',
  completed: 'Tamamlandı',
};

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Tarih belirtilmedi'
    : date.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
}

function toForm(event: ManagedEvent): EventFormState {
  return {
    title: event.title,
    description: event.description,
    startsAt: toLocalDateTime(event.starts_at),
    endsAt: toLocalDateTime(event.ends_at),
    location: event.location || '',
    capacity: event.capacity === null ? '' : String(event.capacity),
    registrationUrl: event.registration_url || '',
    universityId: event.university_id || '',
    visibility: event.visibility,
    status: event.status,
  };
}

export const AdminEventsPage: React.FC = () => {
  const [events, setEvents] = useState<ManagedEvent[]>([]);
  const [universities, setUniversities] = useState<ManagedUniversity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingEvent, setEditingEvent] = useState<ManagedEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<EventFormState>(emptyForm);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listManagedEvents();
      setEvents(result.events);
      setUniversities(result.universities);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Etkinlikler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const beginCreate = () => {
    setEditingEvent(null);
    setForm(emptyForm);
    setFormOpen(true);
    setError('');
    setNotice('');
  };

  const beginEdit = (event: ManagedEvent) => {
    setEditingEvent(event);
    setForm(toForm(event));
    setFormOpen(true);
    setError('');
    setNotice('');
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingEvent(null);
  };

  const updateForm = <K extends keyof EventFormState>(key: K, value: EventFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const capacity = form.capacity.trim() ? Number(form.capacity) : null;
    if (!form.title.trim()) {
      setError('Etkinlik başlığı zorunludur.');
      return;
    }
    if (!form.startsAt || !form.endsAt) {
      setError('Başlangıç ve bitiş tarihlerini seçmelisin.');
      return;
    }
    if (Number.isNaN(Date.parse(form.startsAt)) || Number.isNaN(Date.parse(form.endsAt)) ||
      Date.parse(form.endsAt) < Date.parse(form.startsAt)) {
      setError('Bitiş tarihi başlangıç tarihinden önce olamaz.');
      return;
    }
    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) {
      setError('Kapasite pozitif bir tam sayı olmalıdır.');
      return;
    }

    const input: ManagedEventInput = {
      ...(editingEvent ? { event_id: editingEvent.id } : {}),
      title: form.title.trim(),
      description: form.description.trim(),
      starts_at: new Date(form.startsAt).toISOString(),
      ends_at: new Date(form.endsAt).toISOString(),
      location: form.location.trim(),
      capacity,
      registration_url: form.registrationUrl.trim(),
      university_id: form.universityId,
      visibility: form.visibility,
      status: form.status,
    };

    setSaving(true);
    try {
      await saveManagedEvent(input);
      setNotice(editingEvent ? 'Etkinlik güncellendi.' : 'Etkinlik oluşturuldu.');
      setFormOpen(false);
      setEditingEvent(null);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Etkinlik kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const archive = async (event: ManagedEvent) => {
    if (!window.confirm(`“${event.title}” etkinliğini arşivlemek istediğine emin misin? Arşivlenen etkinlik herkese açık listeden kaldırılır.`)) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await archiveManagedEvent(event.id);
      setNotice('Etkinlik arşivlendi.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Etkinlik arşivlenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const activeEvents = events.filter((event) => !event.archived_at);
  const archivedEvents = events.filter((event) => Boolean(event.archived_at));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">
            <CalendarDays className="h-4 w-4" /> Topluluk takvimi
          </div>
          <h1 className="mt-2 text-2xl font-black text-bozok-text sm:text-3xl">Etkinlik Yönetimi</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-bozok-muted">
            Kampüs buluşmalarını ve e-spor etkinliklerini oluştur, düzenle, yayımla veya arşivle.
            Yalnızca yayımlanmış ve herkese açık etkinlikler ziyaretçilere gösterilir.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void refresh()} disabled={loading || saving}
            className="inline-flex items-center gap-2 rounded-lg border border-bozok-border px-3 py-2.5 text-sm font-semibold text-bozok-text hover:bg-bozok-card disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile
          </button>
          <button type="button" onClick={beginCreate} disabled={saving}
            className="bozok-button-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50">
            <Plus className="h-4 w-4" /> Etkinlik oluştur
          </button>
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-bozok-primary/35 bg-bozok-primary/10 px-4 py-3 text-sm text-bozok-primary">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</div>}

      {formOpen && (
        <section className="rounded-2xl border border-bozok-primary/30 bg-bozok-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-bozok-text">{editingEvent ? 'Etkinliği düzenle' : 'Yeni etkinlik'}</h2>
              <p className="mt-1 text-xs text-bozok-muted">Taslak olarak kaydedebilir, hazır olduğunda yayımlayabilirsin.</p>
            </div>
            <button type="button" onClick={closeForm} disabled={saving} aria-label="Formu kapat" className="rounded-lg p-2 text-bozok-muted hover:bg-bozok-secondary"><X className="h-5 w-5" /></button>
          </div>
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-semibold text-bozok-text md:col-span-2">
              Etkinlik başlığı
              <input required maxLength={120} value={form.title} onChange={(event) => updateForm('title', event.target.value)}
                placeholder="Örn. Bozok Üniversitesi VALORANT Turnuvası"
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text md:col-span-2">
              Açıklama
              <textarea rows={4} maxLength={5000} value={form.description} onChange={(event) => updateForm('description', event.target.value)}
                placeholder="Etkinlik hakkında kısa bilgi, katılım koşulları ve program..."
                className="mt-2 w-full resize-y rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Başlangıç
              <input type="datetime-local" required value={form.startsAt} onChange={(event) => updateForm('startsAt', event.target.value)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Bitiş
              <input type="datetime-local" required value={form.endsAt} onChange={(event) => updateForm('endsAt', event.target.value)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Üniversite
              <select value={form.universityId} onChange={(event) => updateForm('universityId', event.target.value)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary">
                <option value="">Platform geneli</option>
                {universities.map((university) => <option key={university.id} value={university.id}>{university.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Konum
              <input maxLength={200} value={form.location} onChange={(event) => updateForm('location', event.target.value)}
                placeholder="Örn. Yozgat Bozok Üniversitesi"
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Katılımcı kapasitesi (isteğe bağlı)
              <input type="number" min={1} step={1} value={form.capacity} onChange={(event) => updateForm('capacity', event.target.value)}
                placeholder="Sınırsız"
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Kayıt bağlantısı
              <input type="url" maxLength={500} value={form.registrationUrl} onChange={(event) => updateForm('registrationUrl', event.target.value)}
                placeholder="https://..."
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary" />
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Görünürlük
              <select value={form.visibility} onChange={(event) => updateForm('visibility', event.target.value as ManagedEventVisibility)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary">
                <option value="private">Özel</option>
                <option value="public">Herkese açık</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-bozok-text">
              Yayın durumu
              <select value={form.status} onChange={(event) => updateForm('status', event.target.value as ManagedEventStatus)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm outline-none focus:border-bozok-primary">
                <option value="draft">Taslak</option>
                <option value="published">Yayımla</option>
                <option value="cancelled">İptal edildi</option>
                <option value="completed">Tamamlandı</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-2">
              <button type="button" onClick={closeForm} disabled={saving} className="rounded-lg border border-bozok-border px-4 py-2.5 text-sm font-semibold text-bozok-muted hover:bg-bozok-secondary">Vazgeç</button>
              <button type="submit" disabled={saving} className="bozok-button-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50">
                <Save className="h-4 w-4" /> {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
          <p className="mt-4 text-xs leading-5 text-bozok-muted">
            Ziyaretçilerin etkinliği görmesi için görünürlüğü “Herkese açık”, yayın durumunu “Yayımla” olarak seç.
          </p>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-bozok-text">Etkinlikler</h2>
          <span className="rounded-full bg-bozok-secondary px-2.5 py-1 text-xs text-bozok-muted">{activeEvents.length} aktif kayıt</span>
        </div>
        {loading ? (
          <div className="rounded-xl border border-bozok-border bg-bozok-card p-8 text-center text-sm text-bozok-muted">Etkinlikler yükleniyor...</div>
        ) : activeEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-bozok-border bg-bozok-card/50 p-8 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-bozok-muted" />
            <h3 className="mt-3 font-bold text-bozok-text">Henüz etkinlik oluşturulmadı</h3>
            <p className="mt-1 text-sm text-bozok-muted">İlk kampüs etkinliğini veya turnuva buluşmasını oluşturabilirsin.</p>
          </div>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {activeEvents.map((event) => (
              <article key={event.id} className="rounded-2xl border border-bozok-border bg-bozok-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${event.status === 'published' ? 'bg-emerald-500/10 text-emerald-300' : event.status === 'cancelled' ? 'bg-bozok-primary/10 text-bozok-primary' : 'bg-amber-500/10 text-amber-200'}`}>{statusLabels[event.status]}</span>
                      <span className="rounded-full bg-bozok-secondary px-2 py-1 text-[11px] font-semibold text-bozok-muted">{event.visibility === 'public' ? 'Herkese açık' : 'Özel'}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-bozok-text">{event.title}</h3>
                    <p className="mt-1 text-xs text-bozok-muted">{event.universities?.name || 'Platform geneli'}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => beginEdit(event)} disabled={saving} aria-label={`${event.title} etkinliğini düzenle`}
                      className="rounded-lg border border-bozok-border p-2 text-bozok-muted hover:bg-bozok-secondary hover:text-bozok-text"><Edit3 className="h-4 w-4" /></button>
                    <button type="button" onClick={() => void archive(event)} disabled={saving} aria-label={`${event.title} etkinliğini arşivle`}
                      className="rounded-lg border border-bozok-border p-2 text-bozok-muted hover:border-bozok-primary/35 hover:bg-bozok-primary/10 hover:text-bozok-primary"><Archive className="h-4 w-4" /></button>
                  </div>
                </div>
                {event.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-bozok-muted">{event.description}</p>}
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{formatDate(event.starts_at)}</span>
                  {event.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{event.location}</span>}
                  {event.capacity && <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{event.capacity} kişi</span>}
                  {event.registration_url && <a href={event.registration_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-bozok-primary hover:underline">Kayıt bağlantısı <ExternalLink className="h-3 w-3" /></a>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {archivedEvents.length > 0 && (
        <details className="rounded-xl border border-bozok-border bg-bozok-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-bozok-muted">Arşivlenen etkinlikler ({archivedEvents.length})</summary>
          <div className="mt-4 space-y-2">
            {archivedEvents.map((event) => (
              <div key={event.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-bozok-secondary p-3 text-sm">
                <span className="font-medium text-bozok-text">{event.title}</span>
                <span className="text-xs text-bozok-muted">Arşivlendi</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};
