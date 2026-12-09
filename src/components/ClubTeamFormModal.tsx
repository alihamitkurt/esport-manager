import React, { useEffect, useMemo, useState } from 'react';
import { Search, Shield, X } from 'lucide-react';
import { ClubTeam, Game, Player } from '../types/esports';
import { ClubTeamInput } from '../services/domain';

interface ClubTeamFormModalProps {
  isOpen: boolean;
  games: Game[];
  players: Player[];
  editingTeam?: ClubTeam | null;
  onClose: () => void;
  onSave: (input: ClubTeamInput, editingId?: string) => void;
}

type PlayerAssignment = '' | 'starter' | 'substitute';

export const ClubTeamFormModal: React.FC<ClubTeamFormModalProps> = ({
  isOpen,
  games,
  players,
  editingTeam,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [gameId, setGameId] = useState('');
  const [captainId, setCaptainId] = useState('');
  const [assignments, setAssignments] = useState<Record<string, PlayerAssignment>>({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(editingTeam?.name || '');
    setTag(editingTeam?.tag || '');
    setGameId(editingTeam?.gameId || '');
    setCaptainId(editingTeam?.captainId || '');
    setAssignments(
      Object.fromEntries([
        ...(editingTeam?.playerIds || []).map((id) => [id, 'starter']),
        ...(editingTeam?.substituteIds || []).map((id) => [id, 'substitute']),
      ]) as Record<string, PlayerAssignment>
    );
    setSearch('');
    setError(null);
  }, [isOpen, editingTeam]);

  const eligiblePlayers = useMemo(() => {
    if (!gameId) return [];
    return players
      .filter((player) => player.gameProfiles.some((profile) => profile.gameId === gameId))
      .filter((player) => {
        const profile = player.gameProfiles.find((item) => item.gameId === gameId);
        const query = search.trim().toLocaleLowerCase('tr-TR');
        return (
          !query ||
          player.nickname.toLocaleLowerCase('tr-TR').includes(query) ||
          profile?.inGameName.toLocaleLowerCase('tr-TR').includes(query) ||
          profile?.rank.toLocaleLowerCase('tr-TR').includes(query) ||
          profile?.primaryRole?.toLocaleLowerCase('tr-TR').includes(query)
        );
      })
      .sort((a, b) => a.nickname.localeCompare(b.nickname, 'tr-TR'));
  }, [gameId, players, search]);

  if (!isOpen) return null;

  const setPlayerAssignment = (playerId: string, assignment: PlayerAssignment) => {
    setAssignments((current) => ({ ...current, [playerId]: assignment }));
    if (captainId === playerId && assignment !== 'starter') setCaptainId('');
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const playerIds = Object.entries(assignments)
      .filter(([, assignment]) => assignment === 'starter')
      .map(([id]) => id);
    const substituteIds = Object.entries(assignments)
      .filter(([, assignment]) => assignment === 'substitute')
      .map(([id]) => id);

    if (!gameId) {
      setError('Takım oluşturmak için oyun seçin.');
      return;
    }
    if (!name.trim()) {
      setError('Takım adı zorunludur.');
      return;
    }
    if (playerIds.length === 0) {
      setError('En az bir as kadro oyuncusu seçin.');
      return;
    }
    if (!captainId || !playerIds.includes(captainId)) {
      setError('Kaptanı as kadro oyuncuları arasından seçin.');
      return;
    }

    onSave({ name, tag, gameId, captainId, playerIds, substituteIds }, editingTeam?.id);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="club-team-form-title"
    >
      <form
        onSubmit={submit}
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#14161d] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent-500/50 bg-accent-tint-15 text-accent-300">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 id="club-team-form-title" className="font-semibold text-zinc-100">
                {editingTeam ? 'Kulüp Takımını Düzenle' : 'Yeni Kulüp Takımı Oluştur'}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Takım yalnızca seçilen oyuna profili olan oyuncuları kabul eder.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Takım formunu kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {error && (
            <div role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">
              {error}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-300">Takım Adı</span>
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-white focus:border-accent-500 focus:outline-none"
                placeholder="Örn. Night Shift"
                required
              />
            </label>
            <label>
              <span className="mb-1 block text-xs font-medium text-zinc-300">Takım Etiketi</span>
              <input
                value={tag}
                onChange={(event) => setTag(event.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-white focus:border-accent-500 focus:outline-none"
                placeholder="Örn. NS"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">Oyun (zorunlu)</span>
            <select
              value={gameId}
              onChange={(event) => {
                setGameId(event.target.value);
                setAssignments({});
                setCaptainId('');
                setError(null);
              }}
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-white focus:border-accent-500 focus:outline-none"
              required
            >
              <option value="">Oyun seçin...</option>
              {games.map((game) => (
                <option key={game.id} value={game.id}>
                  {game.name}
                </option>
              ))}
            </select>
          </label>

          {gameId && (
            <section className="space-y-3 rounded-xl border border-zinc-800 bg-[#101218] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">Oyuncu Kadrosu</h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    As: {Object.values(assignments).filter((value) => value === 'starter').length}
                    {' · '}Yedek: {Object.values(assignments).filter((value) => value === 'substitute').length}
                  </p>
                </div>
                <label className="relative min-w-48 flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] py-2 pl-8 pr-3 text-xs text-zinc-100"
                    placeholder="Oyuncu, IGN, rank veya rol ara"
                    aria-label="Takım oyuncularında ara"
                  />
                </label>
              </div>

              {eligiblePlayers.length === 0 ? (
                <p className="rounded-lg border border-dashed border-zinc-700 p-5 text-center text-sm text-zinc-400">
                  {players.some((player) =>
                    player.gameProfiles.some((profile) => profile.gameId === gameId)
                  )
                    ? 'Aramayla eşleşen oyuncu yok.'
                    : 'Bu oyuna kayıtlı oyun profili olan oyuncu bulunamadı.'}
                </p>
              ) : (
                <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
                  {eligiblePlayers.map((player) => {
                    const profile = player.gameProfiles.find((item) => item.gameId === gameId)!;
                    const assignment = assignments[player.id] || '';
                    return (
                      <div
                        key={player.id}
                        className={`grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_150px_100px] sm:items-center ${
                          assignment
                            ? 'border-accent-700/70 bg-accent-tint-15'
                            : 'border-zinc-800 bg-[#0d0f14]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-zinc-100">
                            {profile.inGameName.trim() || player.nickname}
                          </div>
                          <div className="mt-1 truncate text-[11px] text-zinc-400">
                            {player.nickname}
                            {profile.rank ? ` · ${profile.rank}` : ''}
                            {profile.primaryRole ? ` · ${profile.primaryRole}` : ''}
                          </div>
                        </div>
                        <select
                          value={assignment}
                          onChange={(event) =>
                            setPlayerAssignment(player.id, event.target.value as PlayerAssignment)
                          }
                          className="w-full rounded-md border border-zinc-700 bg-[#080d17] px-2 py-1.5 text-xs text-zinc-200"
                          aria-label={`${player.nickname} kadro rolü`}
                        >
                          <option value="">Takıma ekleme</option>
                          <option value="starter">As Kadro</option>
                          <option value="substitute">Yedek</option>
                        </select>
                        {assignment === 'starter' ? (
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                            <input
                              type="radio"
                              name="club-team-captain"
                              checked={captainId === player.id}
                              onChange={() => setCaptainId(player.id)}
                              className="accent-accent-500"
                            />
                            Kaptan
                          </label>
                        ) : (
                          <span className="text-[11px] text-zinc-600">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
          {!gameId && (
            <p className="rounded-lg border border-dashed border-zinc-700 p-5 text-center text-sm text-zinc-400">
              Oyuncu havuzunu görmek için önce oyun seçin.
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-zinc-800 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            İptal
          </button>
          <button
            type="submit"
            className="rounded-lg bg-accent-700 px-4 py-2 text-sm font-semibold text-white hover:bg-bozok-primary/10"
          >
            {editingTeam ? 'Değişiklikleri Kaydet' : 'Takımı Oluştur'}
          </button>
        </div>
      </form>
    </div>
  );
};
