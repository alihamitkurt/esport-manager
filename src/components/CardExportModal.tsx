import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  ImagePlus,
  LocateFixed,
  LoaderCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import {
  CARD_EXPORT_DIMENSIONS,
  CardExportFormat,
  createCardFilename,
  ExportCard,
  getCoverImageRect,
  renderPngCard,
} from '../services/cardExport';
import { getThemeDefinition } from '../themes/themes';
import { optimizeBannerImage } from '../utils/optimizeBannerImage';

interface CardExportModalProps {
  card: ExportCard | null;
  onClose: () => void;
}

export const CardExportModal: React.FC<CardExportModalProps> = ({ card, onClose }) => {
  const { db, diskStatus, handleUpdateGame } = useEsports();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  const [format, setFormat] = useState<CardExportFormat>('portrait');
  const [isRendering, setIsRendering] = useState(false);
  const [readyKey, setReadyKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [panX, setPanX] = useState(0);
  const [bgOpacity, setBgOpacity] = useState(35);
  const [bannerImageOverride, setBannerImageOverride] = useState<string | undefined>();
  const [isOptimizingBanner, setIsOptimizingBanner] = useState(false);
  const [bannerDimensions, setBannerDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const theme = getThemeDefinition(db.settings.themeId);
  const game = card
    ? db.games.find((item) => item.id === card.tournament.gameId) ||
      db.games.find(
        (item) =>
          item.name.trim().toLocaleLowerCase('tr-TR') ===
          card.tournament.gameSnapshot.name.trim().toLocaleLowerCase('tr-TR')
      )
    : undefined;
  const bannerImage =
    bannerImageOverride !== undefined ? bannerImageOverride : game?.bannerImage || '';
  const renderKey = `${card?.kind || ''}:${card?.tournament.id || ''}:${
    card ? (card.kind === 'roster' ? card.team.id : card.match.id) : ''
  }:${format}:${panX}:${bgOpacity}:${db.updatedAt}`;
  const { width, height } = CARD_EXPORT_DIMENSIONS[format];
  const panRect = bannerDimensions
    ? getCoverImageRect(bannerDimensions.width, bannerDimensions.height, width, height)
    : null;
  const canPan = Boolean(panRect && panRect.overflowX > 1);
  const isReady = Boolean(card && readyKey === renderKey && !isRendering);

  useEffect(() => {
    setPanX(0);
    setBgOpacity(35);
    setReadyKey('');
    setBannerImageOverride(undefined);
  }, [card]);

  useEffect(() => {
    setBannerDimensions(null);
    if (!bannerImage) return;
    const image = new Image();
    image.onload = () =>
      setBannerDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => setBannerDimensions(null);
    image.src = bannerImage;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [bannerImage]);

  useEffect(() => {
    if (!card) return;
    const currentRequest = ++requestId.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsRendering(true);
    setReadyKey('');
    setError(null);
    void renderPngCard(canvas, card, format, {
      settings: db.settings,
      theme,
      gameBannerImage: bannerImage || undefined,
      panX: panX / 100,
      bgOpacity: bgOpacity / 100,
    })
      .then(() => {
        if (requestId.current === currentRequest) setReadyKey(renderKey);
      })
      .catch((renderError: unknown) => {
        if (requestId.current === currentRequest) {
          setError(renderError instanceof Error ? renderError.message : 'PNG kartı oluşturulamadı.');
        }
      })
      .finally(() => {
        if (requestId.current === currentRequest) setIsRendering(false);
      });

    return () => {
      requestId.current += 1;
    };
  }, [card, db.settings, format, bannerImage, theme, panX, bgOpacity, renderKey]);

  if (!card) return null;

  const title = card.kind === 'roster' ? 'PNG Kadro Kartı' : 'PNG Maç Kartı';

  const updateGameBanner = (image: string | null) => {
    if (!game) {
      setError('Bu karta bağlı oyun bulunamadığı için arka plan kaydedilemiyor.');
      return;
    }
    try {
      handleUpdateGame(game.id, {
        name: game.name,
        shortName: game.shortName,
        ranks: game.ranks,
        roles: game.roles,
        scoreLabel: game.scoreLabel,
        ratingLabel: game.ratingLabel,
        bannerImage: image,
        notes: game.notes,
      });
      setError(null);
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? `Arka plan kaydedilemedi: ${updateError.message}`
          : 'Arka plan kaydedilemedi.'
      );
    }
  };

  const handleBannerSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsOptimizingBanner(true);
    try {
      const optimizedImage = await optimizeBannerImage(file);
      setBannerImageOverride(optimizedImage);
      updateGameBanner(optimizedImage);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Görsel işlenemedi.');
    } finally {
      setIsOptimizingBanner(false);
      event.target.value = '';
    }
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !isReady || readyKey !== renderKey) return;
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          setError('PNG dosyası oluşturulamadı. Lütfen tekrar deneyin.');
          return;
        }
        try {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = createCardFilename(card, format);
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          setError(null);
        } catch (downloadError) {
          setError(
            downloadError instanceof Error
              ? `PNG indirilemedi: ${downloadError.message}`
              : 'PNG indirilemedi.'
          );
        }
      }, 'image/png');
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? `PNG oluşturulamadı: ${downloadError.message}`
          : 'PNG oluşturulamadı.'
      );
    }
  };

  const formatButtonClass = (selected: boolean) =>
    `flex-1 rounded-lg border px-3 py-2 text-left transition-colors ${
      selected
        ? 'border-accent-500 bg-accent-950/40 text-zinc-100'
        : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
    }`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-export-title"
    >
      <div className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#14161d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-700/50 bg-accent-950/40 text-accent-300">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 id="card-export-title" className="text-sm font-semibold text-zinc-100">
                {title}
              </h2>
              <p className="text-xs text-zinc-500">PNG • yüksek çözünürlüklü dışa aktarım</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Kart önizlemesini kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Kart boyutu
            </legend>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                aria-pressed={format === 'portrait'}
                onClick={() => setFormat('portrait')}
                className={formatButtonClass(format === 'portrait')}
              >
                <span className="block text-xs font-semibold">Dikey Sosyal Medya</span>
                <span className="mt-1 block text-[11px] text-zinc-500">1080 × 1350 px</span>
              </button>
              <button
                type="button"
                aria-pressed={format === 'landscape'}
                onClick={() => setFormat('landscape')}
                className={formatButtonClass(format === 'landscape')}
              >
                <span className="block text-xs font-semibold">Yatay Yayın / Banner</span>
                <span className="mt-1 block text-[11px] text-zinc-500">1920 × 1080 px</span>
              </button>
            </div>
          </fieldset>

          <div className="relative mt-4 flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-[#090b0f] p-3">
            <canvas
              ref={canvasRef}
              aria-label={`${title} ${width} × ${height} piksel önizlemesi`}
              className="max-h-[55vh] max-w-full object-contain shadow-2xl"
              style={{ width: 'auto', height: 'auto', aspectRatio: `${width} / ${height}` }}
            />
            {isRendering && (
              <div className="absolute flex items-center gap-2 rounded-lg bg-black/75 px-3 py-2 text-xs text-zinc-200">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Önizleme hazırlanıyor
              </div>
            )}
          </div>
          {bannerImage && (
            <div className="mt-2 flex items-center gap-2">
              <input
                id="card-background-pan"
                type="range"
                min={-100}
                max={100}
                step={1}
                value={panX}
                disabled={!canPan}
                onChange={(event) => setPanX(Number(event.target.value))}
                aria-label="Arka plan yatay konumu"
                className="w-full accent-bozok-primary disabled:opacity-40"
              />
              <button
                type="button"
                onClick={() => setPanX(0)}
                disabled={!canPan || panX === 0}
                className="shrink-0 rounded-lg border border-zinc-700 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Arka planı ortala"
                title="Ortala"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
            </div>
          )}
          <p className="mt-2 text-center text-[11px] text-zinc-500">
            Gerçek indirme çözünürlüğü: {width} × {height} piksel
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-xs text-bozok-primary">
              {error}
            </p>
          )}
          {diskStatus === 'offline' && (
            <p role="alert" className="mt-3 rounded-lg border border-amber-900/70 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
              Disk veritabanı çevrimdışı; görsel değişiklikleri kaydedilemeyebilir.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 border-t border-zinc-800 px-4 py-3.5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-1">
            <div className="flex flex-wrap items-center gap-2">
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
                disabled={!game || isOptimizingBanner}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isOptimizingBanner ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                {isOptimizingBanner
                  ? 'Görsel hazırlanıyor...'
                  : bannerImage
                    ? 'Görseli Değiştir'
                    : 'Görsel Yükle'}
              </button>
              {bannerImage && (
                <button
                  type="button"
                  onClick={() => {
                    setBannerImageOverride('');
                    setBannerDimensions(null);
                    setPanX(0);
                    updateGameBanner(null);
                  }}
                  disabled={!game || isOptimizingBanner}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-bozok-primary/35 hover:text-bozok-primary disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Görseli Kaldır
                </button>
              )}
              {!game && (
                <span className="text-[11px] text-zinc-500">
                  Oyun kaydı bulunmadığından görsel değiştirilemiyor.
                </span>
              )}
            </div>
            {bannerImage && (
              <div className="w-full max-w-sm">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="card-background-opacity" className="text-xs font-semibold text-zinc-300">
                    Opacity
                  </label>
                  <output htmlFor="card-background-opacity" className="text-xs tabular-nums text-zinc-400">
                    {bgOpacity}%
                  </output>
                </div>
                <input
                  id="card-background-opacity"
                  type="range"
                  min={10}
                  max={100}
                  step={1}
                  value={bgOpacity}
                  onChange={(event) => setBgOpacity(Number(event.target.value))}
                  aria-label="Arka plan görünürlüğü"
                  className="w-full accent-bozok-primary"
                />
              </div>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={downloadPng}
              disabled={!isReady || isRendering}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent-700 px-4 py-2 text-xs font-semibold text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRendering ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              PNG İndir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
