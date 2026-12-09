import React, { useRef, useState } from 'react';
import { ImagePlus, Upload, X } from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import { AppSettings } from '../types/esports';

const MAX_LOGO_SIZE = 1_000_000;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function readLogo(file: File): Promise<string> {
  if (!LOGO_TYPES.includes(file.type)) {
    return Promise.reject(new Error('Yalnızca PNG, JPEG veya WebP görsel yükleyebilirsiniz.'));
  }
  if (file.size > MAX_LOGO_SIZE) {
    return Promise.reject(new Error('Logo boyutu en fazla 1 MB olabilir.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Logo dosyası okunamadı.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') return reject(new Error('Logo dosyası okunamadı.'));
      const image = new Image();
      image.onload = () => resolve(reader.result as string);
      image.onerror = () => reject(new Error('Seçilen dosya geçerli bir görsel değil.'));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsPage: React.FC = () => {
  const { db, handleUpdateSettings } = useEsports();
  const [logoError, setLogoError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateSettings = (updates: Partial<AppSettings>) => {
    handleUpdateSettings({ ...db.settings, ...updates }, false);
  };

  const handleLogoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError('');
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const profileImageDataUrl = await readLogo(file);
      updateSettings({ profileImageDataUrl });
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'Logo yüklenemedi.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <header>
        <p className="text-xs uppercase tracking-[0.22em] text-amber-300/80">Yönetim / Tercihler</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">Sistem ayarları</h1>
        <p className="mt-2 text-sm text-zinc-400">Organizasyonun adını ve logosunu buradan düzenleyebilirsin.</p>
      </header>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#1a1c22] to-[#111318] shadow-xl shadow-black/10">
        <div className="border-b border-white/8 px-6 py-5">
          <h2 className="text-base font-medium text-zinc-100">Organizasyon kimliği</h2>
          <p className="mt-1 text-sm text-zinc-500">Sitede görünen organizasyon bilgileri.</p>
        </div>

        <div className="grid gap-8 p-6 md:grid-cols-[1fr_280px]">
          <label className="block">
            <span className="mb-2 block text-sm text-zinc-300">Organizasyon adı</span>
            <input
              type="text"
              value={db.settings.clubName}
              onChange={(event) => updateSettings({ clubName: event.target.value })}
              maxLength={60}
              placeholder="Organizasyon adını gir"
              className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-amber-400/50 focus:ring-2 focus:ring-amber-400/10"
            />
            <span className="mt-2 block text-xs text-zinc-500">En fazla 60 karakter.</span>
          </label>

          <div>
            <span className="mb-2 block text-sm text-zinc-300">Organizasyon logosu</span>
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/30">
                {db.settings.profileImageDataUrl ? (
                  <img src={db.settings.profileImageDataUrl} alt="Organizasyon logosu" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-8 w-8 text-zinc-600" />
                )}
              </div>
              <div className="flex flex-col items-start gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3.5 py-2.5 text-sm text-amber-100 transition hover:border-amber-300/50 hover:bg-amber-300/15"
                >
                  <Upload className="h-4 w-4" />
                  Logo ekle
                </button>
                {db.settings.profileImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateSettings({ profileImageDataUrl: '' })}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-zinc-400 transition hover:bg-bozok-primary/10 hover:text-bozok-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                    Logoyu kaldır
                  </button>
                )}
              </div>
            </div>
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoSelected} className="hidden" />
            <p className="mt-3 text-xs text-zinc-500">PNG, JPEG veya WebP · En fazla 1 MB</p>
            {logoError && <p role="alert" className="mt-2 text-xs text-bozok-primary">{logoError}</p>}
          </div>
        </div>
      </section>
    </div>
  );
};
