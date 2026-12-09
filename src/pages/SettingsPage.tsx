import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ImagePlus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import { downloadTextFile, exportTournamentBackupJson } from '../services/exportService';
import { parseAndValidateBackup } from '../services/storage';
import { AppSettings, EsportsDatabase } from '../types/esports';
import { ConfirmModal } from '../components/ConfirmModal';
import { formatDateTimeReadable, getTodayIsoDate } from '../utils/date';
import { THEMES } from '../themes/themes';
import { Link } from 'react-router-dom';

const MAX_PROFILE_IMAGE_SIZE = 1_000_000;
const PROFILE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function readProfileImage(file: File): Promise<string> {
  if (!PROFILE_IMAGE_TYPES.includes(file.type)) {
    return Promise.reject(new Error('Yalnızca PNG, JPEG veya WebP görsel yükleyebilirsiniz.'));
  }
  if (file.size > MAX_PROFILE_IMAGE_SIZE) {
    return Promise.reject(new Error('Görsel boyutu en fazla 1 MB olabilir.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel dosyası okunamadı.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Görsel dosyası okunamadı.'));
        return;
      }
      const image = new Image();
      image.onload = () => resolve(reader.result as string);
      image.onerror = () => reject(new Error('Seçilen dosya geçerli bir görsel değil.'));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsPage: React.FC = () => {
  const {
    db,
    lastSavedAt,
    supabaseEnabled,
    canMigrateLocalData,
    handleMigrateLocalData,
    handleUpdateSettings,
    handleRestoreDatabase,
    handleResetDatabase,
    notify,
  } = useEsports();

  const [winPoints, setWinPoints] = useState(String(db.settings.defaultWinPoints));
  const [drawPoints, setDrawPoints] = useState(String(db.settings.defaultDrawPoints));
  const [lossPoints, setLossPoints] = useState(String(db.settings.defaultLossPoints));

  const [pendingRestore, setPendingRestore] = useState<{
    database: EsportsDatabase;
    fileName: string;
    exportedAt?: string;
  } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [migrationError, setMigrationError] = useState('');
  const [migrating, setMigrating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWinPoints(String(db.settings.defaultWinPoints));
    setDrawPoints(String(db.settings.defaultDrawPoints));
    setLossPoints(String(db.settings.defaultLossPoints));
  }, [
    db.settings.defaultWinPoints,
    db.settings.defaultDrawPoints,
    db.settings.defaultLossPoints,
  ]);

  const updatePersonalization = (updates: Partial<AppSettings>) => {
    handleUpdateSettings({ ...db.settings, ...updates }, false);
  };

  const handleProfileImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imageDataUrl = await readProfileImage(file);
      updatePersonalization({ profileImageDataUrl: imageDataUrl });
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Görsel yüklenemedi.');
    } finally {
      if (profileFileInputRef.current) profileFileInputRef.current.value = '';
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(winPoints);
    const d = Number(drawPoints);
    const l = Number(lossPoints);
    handleUpdateSettings({
      ...db.settings,
      defaultWinPoints: Number.isFinite(w) ? w : 3,
      defaultDrawPoints: Number.isFinite(d) ? d : 1,
      defaultLossPoints: Number.isFinite(l) ? l : 0,
    });
  };

  const handleExportJson = () => {
    const content = exportTournamentBackupJson(db);
    const filename = `esports-manager-yedek-${getTodayIsoDate()}.json`;
    downloadTextFile(filename, content, 'application/json;charset=utf-8');
    notify('JSON yedeği indirildi.');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      setPendingRestore({
        database: parsed.database,
        fileName: file.name,
        exportedAt: parsed.exportedAt,
      });
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Yedek dosyası doğrulanamadı.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Ayarlar
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Kişiselleştirme, kulüp puanlama ayarları ve JSON yedekleme.
        </p>
      </div>

      {/* Auto-save status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/50 bg-emerald-950/20 px-4 py-3 text-sm">
        <div className="flex items-center gap-2.5 text-emerald-200">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <span>
            {supabaseEnabled
              ? 'Otomatik kayıt aktif. Değişiklikler Supabase kulüp çalışma alanına kaydedilir.'
              : 'Yerel otomatik kayıt aktif. Değişiklikler diskteki yerel veritabanına kaydedilir.'}
          </span>
        </div>
        <span className="text-xs text-zinc-400">
          Son kayıt: {formatDateTimeReadable(lastSavedAt)}
        </span>
      </div>

      <section className="space-y-5 rounded-xl border border-zinc-800 bg-[#13151c] p-5">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Organizasyon Kimliği</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Organizasyon adı ve logosu esports-manager platform markasından bağımsızdır.
          </p>
          <Link to="/admin/organization" className="mt-3 inline-flex text-xs font-semibold text-rose-300 hover:text-rose-200">
            Organizasyon profiline git
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">
                Organizasyon adı
              </span>
              <input
                type="text"
                value={db.settings.clubName}
                onChange={(e) => updatePersonalization({ clubName: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-rose-700 focus:outline-none"
                maxLength={60}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Kısa açıklama / slogan</span>
              <input
                type="text"
                value={db.settings.clubSlogan}
                onChange={(e) => updatePersonalization({ clubSlogan: e.target.value })}
                placeholder="Örn. Birlikte daha güçlüyüz"
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-rose-700 focus:outline-none"
                maxLength={100}
              />
            </label>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-zinc-300">Organizasyon logosu</div>
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-700 bg-[#0d0f14]">
                {db.settings.profileImageDataUrl ? (
                  <img
                    src={db.settings.profileImageDataUrl}
                    alt="Kulüp logosu"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus className="h-7 w-7 text-zinc-500" />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Görsel Yükle / Değiştir
                </button>
                {db.settings.profileImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => updatePersonalization({ profileImageDataUrl: '' })}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    <X className="h-3.5 w-3.5" />
                    Kaldır
                  </button>
                )}
                <input
                  ref={profileFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleProfileImageSelected}
                  className="hidden"
                />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-zinc-500">PNG, JPEG veya WebP · En fazla 1 MB · Kare önizleme</p>
            {profileError && (
              <p role="alert" className="mt-2 text-xs text-rose-300">{profileError}</p>
            )}
          </div>
        </div>

        {supabaseEnabled && canMigrateLocalData && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-900/70 bg-sky-950/20 p-4">
            <div>
              <div className="text-sm font-semibold text-sky-100">Yerel kayıt bulundu</div>
              <p className="mt-1 text-xs text-zinc-400">
                Bu cihazdaki oyunları, oyuncuları, takımları ve turnuvaları aktif kulüp hesabına aktarın.
              </p>
            </div>
            <button
              type="button"
              disabled={migrating}
              onClick={() => {
                setMigrationError('');
                setMigrating(true);
                void handleMigrateLocalData()
                  .catch((error: unknown) => {
                    setMigrationError(
                      error instanceof Error ? error.message : 'Yerel veriler aktarılamadı.'
                    );
                  })
                  .finally(() => setMigrating(false));
              }}
              className="rounded-lg bg-sky-800 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:cursor-wait disabled:opacity-60"
            >
              {migrating ? 'Aktarılıyor...' : 'Yerel Verileri Bu Hesaba Aktar'}
            </button>
            {migrationError && (
              <p role="alert" className="w-full text-xs text-rose-300">{migrationError}</p>
            )}
          </div>
        )}

        <div>
          <div className="mb-3 text-xs font-medium text-zinc-300">Renk Teması</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {THEMES.map((theme) => {
              const selected = db.settings.themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => updatePersonalization({ themeId: theme.id })}
                  aria-pressed={selected}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'border-rose-500 bg-rose-950/30 text-zinc-100'
                      : 'border-zinc-800 bg-[#0d0f14] text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.swatch }}
                  />
                  {theme.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General Settings */}
        <section className="rounded-xl border border-zinc-800 bg-[#13151c] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Settings className="h-5 w-5 text-rose-400" />
            <h2 className="text-base font-semibold text-zinc-100">Turnuva Puanlama Ayarları</h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Galibiyet Puanı
                </label>
                <input
                  type="number"
                  value={winPoints}
                  onChange={(e) => setWinPoints(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-rose-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Beraberlik Puanı
                </label>
                <input
                  type="number"
                  value={drawPoints}
                  onChange={(e) => setDrawPoints(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-rose-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Mağlubiyet Puanı
                </label>
                <input
                  type="number"
                  value={lossPoints}
                  onChange={(e) => setLossPoints(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-rose-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-rose-800 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
              >
                <Save className="h-4 w-4" />
                Ayarları Kaydet
              </button>
            </div>
          </form>
        </section>

        {/* Backup & Restore */}
        <section className="space-y-4 rounded-xl border border-zinc-800 bg-[#13151c] p-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              JSON Tam Yedekleme ve Geri Yükleme
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Tüm oyunları, oyuncuları, özel bilgi kutularını, turnuvaları, takımları, notları ve fikstürü tek bir JSON dosyasına yedekleyin.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#0e1015] p-3.5 text-xs text-zinc-300">
            Mevcut Veri Özeti:{' '}
            <strong>{db.games.length}</strong> oyun •{' '}
            <strong>{db.players.length}</strong> oyuncu •{' '}
            <strong>{db.tournaments.length}</strong> turnuva
          </div>

          {restoreError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{restoreError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-lg bg-rose-800 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
            >
              <Download className="h-4 w-4" />
              JSON Yedek İndir
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800">
              <Upload className="h-4 w-4" />
              JSON Yedekten Geri Yükle
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
            </label>
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-rose-300 uppercase">
                  Tehlikeli Bölge
                </div>
                <p className="text-xs text-zinc-400">
                  {supabaseEnabled
                    ? 'Aktif kulüp hesabındaki tüm verileri kalıcı olarak temizler. Önce JSON yedeği almanız önerilir.'
                    : 'Tüm yerel verileri kalıcı olarak temizler. Önce JSON yedeği almanız önerilir.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-900 bg-rose-950/50 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-900/70"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Tüm Verileri Sıfırla
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingRestore)}
        variant="warning"
        title="Yedek Dosyasını Geri Yükle"
        confirmLabel="Evet, Yedeği Yükle"
        message={
          pendingRestore
            ? `"${pendingRestore.fileName}" yedeği yüklenecek (${pendingRestore.database.games.length} oyun, ${pendingRestore.database.players.length} oyuncu, ${pendingRestore.database.tournaments.length} turnuva). Mevcut verilerinizin üzerine yazılacaktır. Devam edilsin mi?`
            : ''
        }
        onCancel={() => setPendingRestore(null)}
        onConfirm={() => {
          if (pendingRestore) {
            handleRestoreDatabase(pendingRestore.database);
          }
          setPendingRestore(null);
        }}
      />

      <ConfirmModal
        isOpen={confirmReset}
        title="Tüm Verileri Sıfırla"
        confirmLabel="Evet, Her Şeyi Sil"
        message="Tüm oyunlar, oyuncular, turnuvalar, takımlar ve notlar silinecektir. Bu işlem geri alınamaz! Emin misiniz?"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          handleResetDatabase();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
