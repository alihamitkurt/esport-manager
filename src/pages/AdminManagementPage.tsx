import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, LoaderCircle, MailPlus, RefreshCw, ShieldCheck, ShieldMinus, University } from 'lucide-react';
import {
  grantManagedRole,
  listManagedAdmins,
  revokeManagedRole,
  type AdminManagementData,
} from '../repositories/adminManagementRepository';

const emptyData: AdminManagementData = {
  canManageAdmins: false,
  platformAdmins: [],
  universityAdmins: [],
  universities: [],
};

export const AdminManagementPage: React.FC = () => {
  const [data, setData] = useState<AdminManagementData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'university_admin'>('admin');
  const [universityId, setUniversityId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listManagedAdmins();
      setData(result);
      if (!universityId && result.universities.length) setUniversityId(result.universities[0].id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Yönetici listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [universityId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleGrant = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await grantManagedRole({
        email: email.trim(),
        role,
        ...(role === 'university_admin' ? { universityId } : {}),
        reason: reason.trim(),
      });
      setNotice(result.invited
        ? `${result.email} adresine davet gönderildi ve yetki tanımlandı.`
        : `${result.email} hesabına yetki verildi.`);
      setEmail('');
      setReason('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Yetki verilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (
    userId: string,
    targetRole: 'admin' | 'university_admin',
    targetUniversityId?: string,
    targetEmail?: string,
  ) => {
    const targetName = targetEmail || 'bu kullanıcı';
    if (!window.confirm(`${targetName} için bu yönetici yetkisini kaldırmak istediğine emin misin?`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await revokeManagedRole({
        userId,
        role: targetRole,
        ...(targetUniversityId ? { universityId: targetUniversityId } : {}),
      });
      setNotice('Yönetici yetkisi kaldırıldı.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Yetki kaldırılamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">
            <KeyRound className="h-4 w-4" /> Erişim Kontrolü
          </div>
          <h1 className="mt-2 text-2xl font-black text-bozok-text sm:text-3xl">Yönetici Yönetimi</h1>
          <p className="mt-2 max-w-2xl text-sm text-bozok-muted">
            E-posta adresiyle mevcut kullanıcıya yetki ver veya hesabı olmayan kişiye davet gönder.
            Yetki değişiklikleri güvenli sunucu tarafında uygulanır.
          </p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading || saving}
          className="inline-flex items-center gap-2 rounded-lg border border-bozok-border px-3 py-2 text-sm font-semibold text-bozok-text hover:bg-bozok-card disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile
        </button>
      </header>

      {error && <div role="alert" className="rounded-xl border border-bozok-primary/35 bg-bozok-primary/10 px-4 py-3 text-sm text-bozok-primary">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</div>}

      <section className="rounded-2xl border border-bozok-border bg-bozok-card p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><MailPlus className="h-5 w-5" /></span>
          <div>
            <h2 className="font-bold text-bozok-text">Yeni yönetici ekle</h2>
            <p className="text-xs text-bozok-muted">Kullanıcı e-postasını girerek yetki tanımla.</p>
          </div>
        </div>
        <form onSubmit={(event) => void handleGrant(event)} className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold text-bozok-text">
            E-posta adresi
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)}
              placeholder="ornek@universite.edu.tr"
              className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm text-bozok-text outline-none focus:border-bozok-primary" />
          </label>
          <label className="block text-sm font-semibold text-bozok-text">
            Yetki türü
            <select value={role} onChange={(event) => setRole(event.target.value as 'admin' | 'university_admin')}
              className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm text-bozok-text outline-none focus:border-bozok-primary">
              <option value="admin">Yönetici — platform yönetimi</option>
              <option value="university_admin">Üniversite yöneticisi</option>
            </select>
          </label>
          {role === 'university_admin' && (
            <label className="block text-sm font-semibold text-bozok-text md:col-span-2">
              Üniversite
              <select required value={universityId} onChange={(event) => setUniversityId(event.target.value)}
                className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm text-bozok-text outline-none focus:border-bozok-primary">
                {data.universities.map((university) => <option key={university.id} value={university.id}>{university.name}</option>)}
              </select>
            </label>
          )}
          <label className="block text-sm font-semibold text-bozok-text md:col-span-2">
            Not (isteğe bağlı)
            <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300}
              placeholder="Yetki verilme nedeni"
              className="mt-2 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2.5 text-sm text-bozok-text outline-none focus:border-bozok-primary" />
          </label>
          <div className="md:col-span-2">
            <button type="submit" disabled={saving || (role === 'university_admin' && !universityId)}
              className="bozok-button-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
              Yetki ver / davet gönder
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-bozok-border bg-bozok-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-bozok-primary" />
          <h2 className="font-bold text-bozok-text">Platform yöneticileri</h2>
          <span className="rounded-full bg-bozok-bg px-2 py-0.5 text-xs text-bozok-muted">{data.platformAdmins.length}</span>
        </div>
        {loading ? <div className="flex items-center gap-2 py-8 text-sm text-bozok-muted"><LoaderCircle className="h-4 w-4 animate-spin" /> Yöneticiler yükleniyor...</div> :
          data.platformAdmins.length === 0 ? <p className="py-6 text-sm text-bozok-muted">Henüz platform yöneticisi bulunmuyor.</p> :
          <div className="divide-y divide-bozok-border">
            {data.platformAdmins.map((item) => (
              <div key={item.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="break-all text-sm font-semibold text-bozok-text">{item.email}</div>
                  <div className="mt-1 text-xs text-bozok-muted">{item.role === 'super_admin' ? 'Süper Yönetici' : 'Yönetici'} · {new Date(item.grantedAt).toLocaleDateString('tr-TR')}</div>
                  {item.reason && <div className="mt-1 text-xs text-bozok-muted">{item.reason}</div>}
                </div>
                {item.role === 'admin' && <button type="button" disabled={saving}
                  onClick={() => void handleRevoke(item.userId, 'admin', undefined, item.email)}
                  className="inline-flex items-center gap-1 rounded-lg border border-bozok-primary/35 px-3 py-2 text-xs font-semibold text-bozok-primary hover:bg-bozok-primary/10 disabled:opacity-50">
                  <ShieldMinus className="h-4 w-4" /> Yetkiyi kaldır
                </button>}
                {item.role === 'super_admin' && <span className="rounded-lg border border-bozok-primary/30 px-3 py-2 text-xs font-semibold text-bozok-primary">Ana hesap · korunuyor</span>}
              </div>
            ))}
          </div>}
      </section>

      <section className="rounded-2xl border border-bozok-border bg-bozok-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <University className="h-5 w-5 text-bozok-primary" />
          <h2 className="font-bold text-bozok-text">Üniversite yöneticileri</h2>
          <span className="rounded-full bg-bozok-bg px-2 py-0.5 text-xs text-bozok-muted">{data.universityAdmins.filter((item) => item.status === 'active').length}</span>
        </div>
        {loading ? <div className="py-6 text-sm text-bozok-muted">Yükleniyor...</div> :
          data.universityAdmins.length === 0 ? <p className="py-6 text-sm text-bozok-muted">Henüz üniversite yöneticisi atanmadı.</p> :
          <div className="divide-y divide-bozok-border">
            {data.universityAdmins.map((item) => (
              <div key={`${item.userId}-${item.universityId}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="break-all text-sm font-semibold text-bozok-text">{item.email}</div>
                  <div className="mt-1 text-xs text-bozok-muted">{item.universityName} · {item.status === 'active' ? 'Aktif' : 'Askıya alınmış'}</div>
                </div>
                {item.status === 'active' && <button type="button" disabled={saving}
                  onClick={() => void handleRevoke(item.userId, 'university_admin', item.universityId, item.email)}
                  className="inline-flex items-center gap-1 rounded-lg border border-bozok-primary/35 px-3 py-2 text-xs font-semibold text-bozok-primary hover:bg-bozok-primary/10 disabled:opacity-50">
                  <ShieldMinus className="h-4 w-4" /> Yetkiyi kaldır
                </button>}
              </div>
            ))}
          </div>}
      </section>

      <p className="text-xs leading-relaxed text-bozok-muted">
        Süper Yönetici hesabı bu ekrandan kaldırılamaz. Platform yöneticileri platform yönetim alanlarına erişir.
        Üniversite yöneticisi ataması yalnızca seçilen üniversitenin üyelik yetkisini verir; bu hesaba genel /admin
        paneli açılmaz. Üniversiteye özel yönetim arayüzü ayrı olarak devreye alınacaktır.
      </p>
    </div>
  );
};

export default AdminManagementPage;
