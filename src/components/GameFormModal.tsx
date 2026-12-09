import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, ImagePlus, Sparkles, Trash2, X } from 'lucide-react';
import { Game } from '../types/esports';
import { GameInput } from '../services/domain';
import { optimizeBannerImage } from '../utils/optimizeBannerImage';

interface GameFormModalProps {
  isOpen: boolean;
  editingGame?: Game | null;
  onClose: () => void;
  onSave: (input: GameInput, editingId?: string) => void;
}

const OPTIONAL_GAME_PRESETS: Array<{ label: string; preset: GameInput }> = [
  {
    label: 'Valorant',
    preset: {
      name: 'Valorant',
      shortName: 'VAL',
      ranks: ['Demir', 'Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas', 'Yücelik', 'Ölümsüzlük', 'Radyant'],
      roles: ['Duelist', 'Initiator', 'Controller', 'Sentinel', 'Flex'],
      scoreLabel: 'RR',
      ratingLabel: 'Özel Puan',
      notes: '5v5 Taktiksel FPS',
    },
  },
  {
    label: 'CS2',
    preset: {
      name: 'Counter-Strike 2',
      shortName: 'CS2',
      ranks: ['Silver', 'Gold Nova', 'MG', 'DMG', 'LE', 'LEM', 'Supreme', 'Global', 'FACEIT Lv1-10'],
      roles: ['IGL', 'AWPer', 'Entry Fragger', 'Support', 'Lurker', 'Rifler'],
      scoreLabel: 'ELO / Premier',
      ratingLabel: 'HLTV / FACEIT Puan',
      notes: '5v5 Rekabetçi FPS',
    },
  },
  {
    label: 'LoL',
    preset: {
      name: 'League of Legends',
      shortName: 'LoL',
      ranks: ['Demir', 'Bronz', 'Gümüş', 'Altın', 'Platin', 'Zümrüt', 'Elmas', 'Ustalık', 'Üstatlık', 'Şampiyonluk'],
      roles: ['Top', 'Jungle', 'Mid', 'ADC', 'Support'],
      scoreLabel: 'LP',
      ratingLabel: 'Özel Puan',
      notes: '5v5 MOBA',
    },
  },
  {
    label: 'PUBG',
    preset: {
      name: 'PUBG: Battlegrounds',
      shortName: 'PUBG',
      ranks: ['Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas', 'Usta'],
      roles: ['IGL', 'Fragger', 'Support', 'Scout'],
      scoreLabel: 'Placement',
      ratingLabel: 'Kill',
      notes: 'Battle Royale',
    },
  },
  {
    label: 'Rocket League',
    preset: {
      name: 'Rocket League',
      shortName: 'RL',
      ranks: ['Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas', 'Şampiyon', 'Büyük Şampiyon', 'Supersonic Legend'],
      roles: ['Striker', 'Midfielder', 'Defender', 'Flex'],
      scoreLabel: 'MMR',
      ratingLabel: 'Goals',
      notes: '3v3 Rekabetçi',
    },
  },
];

export const GameFormModal: React.FC<GameFormModalProps> = ({
  isOpen,
  editingGame,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [ranksText, setRanksText] = useState('');
  const [rolesText, setRolesText] = useState('');
  const [scoreLabel, setScoreLabel] = useState('');
  const [ratingLabel, setRatingLabel] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isOptimizingBanner, setIsOptimizingBanner] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingGame) {
      setName(editingGame.name);
      setShortName(editingGame.shortName || '');
      setRanksText(editingGame.ranks.join(', '));
      setRolesText(editingGame.roles.join(', '));
      setScoreLabel(editingGame.scoreLabel || '');
      setRatingLabel(editingGame.ratingLabel || '');
      setBannerImage(editingGame.bannerImage || '');
      setNotes(editingGame.notes || '');
    } else {
      setName('');
      setShortName('');
      setRanksText('');
      setRolesText('');
      setScoreLabel('LP / RR / ELO');
      setRatingLabel('Özel Puan');
      setBannerImage('');
      setNotes('');
    }
    setBannerError(null);
    setIsOptimizingBanner(false);
  }, [isOpen, editingGame]);

  if (!isOpen) return null;

  const applyPreset = (preset: GameInput) => {
    setName(preset.name);
    setShortName(preset.shortName || '');
    setRanksText(preset.ranks.join(', '));
    setRolesText(preset.roles.join(', '));
    setScoreLabel(preset.scoreLabel || '');
    setRatingLabel(preset.ratingLabel || '');
    setNotes(preset.notes || '');
    setError(null);
  };

  const handleBannerSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setBannerError(null);
    if (!file) return;

    setIsOptimizingBanner(true);
    try {
      setBannerImage(await optimizeBannerImage(file));
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Görsel işlenemedi.');
    } finally {
      setIsOptimizingBanner(false);
      event.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Oyun adı zorunludur.');
      return;
    }
    const ranks = ranksText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const roles = rolesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave(
      {
        name: name.trim(),
        shortName: shortName.trim() || undefined,
        ranks,
        roles,
        scoreLabel: scoreLabel.trim() || undefined,
        ratingLabel: ratingLabel.trim() || undefined,
        bannerImage: bannerImage || (editingGame ? null : undefined),
        notes: notes.trim() || undefined,
      },
      editingGame?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-800 bg-[#14161d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                {editingGame ? 'Oyunu Düzenle' : 'Yeni Oyun Ekle'}
              </h2>
              <p className="text-xs text-zinc-400">
                Oyuna özel rank, rol ve puan alanlarını istediğiniz gibi tanımlayın.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!editingGame && (
          <div className="mt-4 rounded-lg border border-zinc-800 bg-[#101218] p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 text-bozok-primary" />
              Hızlı Şablon Doldur (isteğe bağlı, sonradan düzenlenebilir):
            </div>
            <div className="flex flex-wrap gap-2">
              {OPTIONAL_GAME_PRESETS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => applyPreset(item.preset)}
                  className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 hover:bg-bozok-primary/10"
                >
                  {item.label} Şablonu
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Oyun Adı <span className="text-bozok-primary">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Valorant, CS2, Rocket League"
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Kısa Ad / Etiket
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="Örn: VAL, CS2"
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Puan / Derece Birimi
              </label>
              <input
                type="text"
                value={scoreLabel}
                onChange={(e) => setScoreLabel(e.target.value)}
                placeholder="Örn: RR, LP, ELO, MMR"
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
              />
            </div>

            <section className="rounded-lg border border-zinc-800 bg-[#101218] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-200">
                    PNG Kart Arka Plan Görseli
                  </h3>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    JPG, PNG veya WebP; en fazla 12 MB. Görsel 1920 px genişliğe göre optimize edilir.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleBannerSelected}
                    className="hidden"
                    aria-label="PNG kart arka plan görseli seç"
                  />
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={isOptimizingBanner}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 disabled:opacity-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {isOptimizingBanner ? 'Görsel hazırlanıyor...' : 'Görsel Yükle'}
                  </button>
                  {bannerImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setBannerImage('');
                        setBannerError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:border-bozok-primary/35 hover:text-bozok-primary"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Görseli Kaldır
                    </button>
                  )}
                </div>
              </div>
              {bannerError && (
                <p role="alert" className="mt-2 text-xs text-bozok-primary">{bannerError}</p>
              )}
              {bannerImage && (
                <img
                  src={bannerImage}
                  alt={`${name || 'Oyun'} PNG kart arka planı önizlemesi`}
                  className="mt-3 h-32 w-full rounded-lg border border-zinc-800 object-cover"
                />
              )}
            </section>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Özel Oyuncu Puanı Etiketi
              </label>
              <input
                type="text"
                value={ratingLabel}
                onChange={(e) => setRatingLabel(e.target.value)}
                placeholder="Örn: Kulüp Puanı, Performans Skoru"
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Önerilen Rank Listesi (virgülle ayırın)
            </label>
            <textarea
              rows={2}
              value={ranksText}
              onChange={(e) => setRanksText(e.target.value)}
              placeholder="Örn: Demir, Bronz, Gümüş, Altın, Platin, Elmas, Yücelik, Ölümsüzlük, Radyant"
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Oyuncu profilinde öneri olarak gösterilir; yine de her rank manuel yazılabilir.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Oyun Rolleri (virgülle ayırın)
            </label>
            <textarea
              rows={2}
              value={rolesText}
              onChange={(e) => setRolesText(e.target.value)}
              placeholder="Örn: Duelist, Initiator, Controller, Sentinel"
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Oyun Notları
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Oyun hakkında kulüp içi notlar..."
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isOptimizingBanner}
              className="rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {editingGame ? 'Değişiklikleri Kaydet' : 'Oyunu Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
