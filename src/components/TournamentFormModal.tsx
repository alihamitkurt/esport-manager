import React, { useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import {
  Game,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUSES,
  Tournament,
  TournamentCategory,
  TournamentStatus,
  TournamentVisibility,
} from '../types/esports';
import { TournamentInput } from '../services/domain';
import { getTodayIsoDate } from '../utils/date';

interface TournamentFormModalProps {
  isOpen: boolean;
  games: Game[];
  editingTournament?: Tournament | null;
  onClose: () => void;
  onSave: (input: TournamentInput, editingId?: string) => void;
}

export const TournamentFormModal: React.FC<TournamentFormModalProps> = ({
  isOpen,
  games,
  editingTournament,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [gameId, setGameId] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [startTime, setStartTime] = useState('20:00');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TournamentStatus>('planned');
  const [visibility, setVisibility] = useState<TournamentVisibility>('private');
  const [category, setCategory] = useState<TournamentCategory>('internal');
  const [organizer, setOrganizer] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingTournament) {
      setName(editingTournament.name);
      setGameId(editingTournament.gameId);
      setDate(editingTournament.date);
      setStartTime(editingTournament.startTime || '');
      setDescription(editingTournament.description || '');
      setStatus(editingTournament.status);
      setVisibility(editingTournament.visibility);
      setCategory(editingTournament.category || 'internal');
      setOrganizer(editingTournament.organizer || '');
    } else {
      setName('');
      setGameId(games[0]?.id || '');
      setDate(getTodayIsoDate());
      setStartTime('20:00');
      setDescription('');
      setStatus('planned');
      setVisibility('private');
      setCategory('internal');
      setOrganizer('');
    }
  }, [isOpen, editingTournament, games]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Turnuva adı zorunludur.');
      return;
    }
    if (!gameId && !editingTournament) {
      setError('Bir oyun seçmelisiniz.');
      return;
    }
    if (!date) {
      setError('Turnuva tarihi zorunludur.');
      return;
    }

    onSave(
      {
        name: name.trim(),
        category,
        organizer: category === 'external' ? organizer.trim() || undefined : undefined,
        gameId,
        gameNameOverride: editingTournament?.gameSnapshot.name,
        date,
        startTime: startTime.trim() || undefined,
        description: description.trim() || undefined,
        status,
        visibility,
      },
      editingTournament?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-zinc-800 bg-[#14161d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                {editingTournament ? 'Turnuvayı Düzenle' : 'Yeni Turnuva Oluştur'}
              </h2>
              <p className="text-xs text-zinc-400">
                Turnuva temel bilgilerini belirleyin.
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Turnuva Adı <span className="text-bozok-primary">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Valorant Kulüp Kupası #4"
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className="mb-1 block text-xs font-medium text-zinc-300">
                Turnuva Türü <span className="text-bozok-primary">*</span>
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TournamentCategory)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                required
              >
                <option value="internal">İç Saha Turnuvası</option>
                <option value="external">Dış Saha Turnuvası</option>
              </select>
            </label>
            {category === 'external' && (
              <label>
                <span className="mb-1 block text-xs font-medium text-zinc-300">
                  Düzenleyen Kurum / Platform (İsteğe Bağlı)
                </span>
                <input
                  type="text"
                  value={organizer}
                  onChange={(e) => setOrganizer(e.target.value)}
                  placeholder="Örn. Optimi.gg"
                  className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Oyun <span className="text-bozok-primary">*</span>
              </label>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              >
                {editingTournament &&
                  !games.some((g) => g.id === editingTournament.gameId) && (
                    <option value={editingTournament.gameId}>
                      {editingTournament.gameSnapshot.name} (Silinmiş Oyun)
                    </option>
                  )}
                {games.length === 0 && !editingTournament && (
                  <option value="">Önce Oyun Yönetimi'nden oyun ekleyin</option>
                )}
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Turnuva Durumu
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              >
                {TOURNAMENT_STATUSES.map((tournamentStatus) => (
                  <option key={tournamentStatus} value={tournamentStatus}>
                    {TOURNAMENT_STATUS_LABELS[tournamentStatus]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Görünürlük
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as TournamentVisibility)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              >
                <option value="private">Özel</option>
                <option value="public">Herkese açık</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Tarih <span className="text-bozok-primary">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Başlangıç Saati (İsteğe Bağlı)
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Açıklama
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Turnuva formatı, ödül, katılım kuralları vb."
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
              disabled={games.length === 0 && !editingTournament}
              className="rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingTournament ? 'Güncelle' : 'Turnuvayı Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
