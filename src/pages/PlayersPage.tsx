import React, { useMemo, useState } from 'react';
import { Edit2, Eye, FileUp, Gamepad2, Plus, Search, Tag, Trash2, Users } from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import { Player, PlayerStatus } from '../types/esports';
import { PlayerStatusBadge } from '../components/StatusBadge';
import { PlayerFormModal } from '../components/PlayerFormModal';
import { PlayerDetailModal } from '../components/PlayerDetailModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { PlayerInput } from '../services/domain';
import { matchesSearch } from '../utils/search';
import { BulkPlayerImportModal } from '../components/BulkPlayerImportModal';

export const PlayersPage: React.FC = () => {
  const { db, handleUpsertPlayer, handleDeletePlayer, handleBulkImportPlayers } = useEsports();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlayerStatus>('all');
  const [gameFilter, setGameFilter] = useState<string>('all');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [viewingPlayer, setViewingPlayer] = useState<Player | null>(null);
  const [deletingPlayer, setDeletingPlayer] = useState<Player | null>(null);

  const gamePlayerCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const player of db.players) {
      const uniqueGameIds = new Set(player.gameProfiles.map((gp) => gp.gameId));
      for (const gId of uniqueGameIds) {
        counts.set(gId, (counts.get(gId) || 0) + 1);
      }
    }
    return counts;
  }, [db.players]);

  const selectedGame = useMemo(
    () => (gameFilter === 'all' ? null : db.games.find((g) => g.id === gameFilter) || null),
    [db.games, gameFilter]
  );

  const selectedGameTotalCount = selectedGame
    ? gamePlayerCounts.get(selectedGame.id) || 0
    : db.players.length;

  const filteredPlayers = useMemo(() => {
    return db.players.filter((player) => {
      if (statusFilter !== 'all' && player.status !== statusFilter) return false;
      if (
        gameFilter !== 'all' &&
        !player.gameProfiles.some((gp) => gp.gameId === gameFilter)
      ) {
        return false;
      }
      if (!search.trim()) return true;

      return matchesSearch(
        [
          player.nickname,
          player.realName,
          player.discord,
          player.generalNotes,
          ...player.gameProfiles.flatMap((gp) => [
            gp.gameNameSnapshot,
            gp.inGameName,
            gp.rank,
            gp.primaryRole,
            gp.secondaryRole,
          ]),
          ...player.customFields.flatMap((cf) => [cf.title, cf.value, cf.note]),
        ],
        search
      );
    });
  }, [db.players, search, statusFilter, gameFilter]);

  const handleSave = (input: PlayerInput, existingId?: string) => {
    handleUpsertPlayer(input, existingId);
  };

  return (
    <div className="arena-admin-list-page arena-players-page space-y-6">
      <div className="arena-page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            Merkezi Oyuncu Havuzu
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Oyuncuları bir kez kaydedin, oyun profillerini ve özel bilgi kutularını tüm turnuvalarda kullanın.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsBulkImportOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <FileUp className="h-4 w-4" />
            Toplu İçe Aktar
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPlayer(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
          >
            <Plus className="h-4 w-4" />
            Yeni Oyuncu Ekle
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="arena-filter-bar grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-[#13151c] p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Oyuncu adı, gerçek ad, Discord, Riot ID, Optimi ID, FACEIT ara..."
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Oyuna göre filtrele"
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
          >
            <option value="all">Tüm Oyunlar ({db.players.length})</option>
            {db.games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({gamePlayerCounts.get(g.id) || 0})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Duruma göre filtrele"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PlayerStatus)}
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
          >
            <option value="all">Tüm Durumlar ({db.players.length})</option>
            <option value="active">
              Aktif ({db.players.filter((p) => p.status === 'active').length})
            </option>
            <option value="passive">
              Pasif ({db.players.filter((p) => p.status === 'passive').length})
            </option>
          </select>
        </div>
      </div>

      {selectedGame && (
        <div
          data-testid="selected-game-player-count"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-bozok-primary/35 bg-bozok-primary/10 px-4 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2 font-semibold text-zinc-100">
            <Gamepad2 className="h-4 w-4 text-bozok-primary" />
            <span>
              {selectedGame.name.toLocaleUpperCase('tr-TR')} — {selectedGameTotalCount} Oyuncu
            </span>
          </div>
          {(search.trim() !== '' || statusFilter !== 'all') && (
            <span className="text-xs text-zinc-400">
              Filtrelenen sonuç: {filteredPlayers.length} oyuncu
            </span>
          )}
        </div>
      )}

      {/* Player List */}
      {filteredPlayers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#13151c] p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-3 text-base font-medium text-zinc-200">
            {db.players.length === 0
              ? 'Oyuncu havuzu henüz boş'
              : 'Arama kriterlerine uygun oyuncu bulunamadı'}
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            {db.players.length === 0
              ? 'İlk oyuncunuzu ekleyerek kulüp havuzunu oluşturmaya başlayın.'
              : 'Arama metnini veya filtreleri değiştirmeyi deneyin.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPlayers.map((player) => (
            <div
              key={player.id}
              className="arena-entity-card flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#13151c] p-4 transition-colors hover:border-zinc-700"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingPlayer(player)}
                        className="truncate text-base font-semibold text-zinc-100 hover:text-bozok-primary"
                      >
                        {player.nickname}
                      </button>
                      <PlayerStatusBadge status={player.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-400">
                      {player.realName && <span>{player.realName}</span>}
                      {player.discord && <span className="font-mono">{player.discord}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingPlayer(player)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Detayları Görüntüle"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlayer(player);
                        setIsFormOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Düzenle"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingPlayer(player)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                      title="Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Game Profiles summary */}
                <div className="mt-3 space-y-1.5">
                  {player.gameProfiles.length === 0 ? (
                    <div className="text-xs text-zinc-500">Oyun profili eklenmemiş</div>
                  ) : (
                    player.gameProfiles.map((gp) => (
                      <div
                        key={gp.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-[#0e1016] px-3 py-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-bozok-primary">
                            {gp.gameNameSnapshot}
                          </span>
                          {gp.inGameName && (
                            <span className="font-mono text-zinc-300">{gp.inGameName}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                          {gp.rank && (
                            <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-medium">
                              {gp.rank}
                            </span>
                          )}
                          {gp.customScore && (
                            <span className="rounded border border-accent-800/50 bg-accent-tint-15 px-1.5 py-0.5 font-medium text-accent-200">
                              Puan: {gp.customScore}
                            </span>
                          )}
                          {gp.primaryRole && (
                            <span className="text-zinc-400">{gp.primaryRole}</span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Custom Fields Pills */}
                {player.customFields.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {player.customFields.map((cf) => (
                      <span
                        key={cf.id}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 text-[11px] text-zinc-300"
                        title={cf.note || cf.title}
                      >
                        <Tag className="h-3 w-3 text-bozok-primary" />
                        <span className="text-zinc-400">{cf.title}:</span>
                        <span className="font-mono text-zinc-100">{cf.value}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PlayerFormModal
        isOpen={isFormOpen}
        games={db.games}
        editingPlayer={editingPlayer}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSave}
      />

      <BulkPlayerImportModal
        isOpen={isBulkImportOpen}
        db={db}
        onClose={() => setIsBulkImportOpen(false)}
        onImport={handleBulkImportPlayers}
      />

      <PlayerDetailModal
        isOpen={Boolean(viewingPlayer)}
        player={viewingPlayer}
        onClose={() => setViewingPlayer(null)}
        onEdit={(p) => {
          setEditingPlayer(p);
          setIsFormOpen(true);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingPlayer)}
        title="Oyuncuyu Havuzdan Sil"
        message={`"${deletingPlayer?.nickname}" oyuncusunu merkezi havuzdan silmek istediğinize emin misiniz? Bu oyuncunun geçmiş turnuvalardaki kayıtları korunacaktır.`}
        onCancel={() => setDeletingPlayer(null)}
        onConfirm={() => {
          if (deletingPlayer) handleDeletePlayer(deletingPlayer.id);
          setDeletingPlayer(null);
        }}
      />
    </div>
  );
};
