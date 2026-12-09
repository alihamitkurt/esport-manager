import React, { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Shield, Trash2, Users } from 'lucide-react';
import { ClubTeam, Tournament, TournamentParticipant, TournamentTeam } from '../types/esports';
import { useEsports } from '../context/EsportsContext';
import { createPlayerSnapshotForTournament } from '../services/domain';
import { generateId } from '../utils/id';
import { CardExportModal } from '../components/CardExportModal';
import { ClubTeamFormModal } from '../components/ClubTeamFormModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { ExportCard } from '../services/cardExport';
import { ClubTeamInput } from '../services/domain';

export const ClubTeamsPage: React.FC = () => {
  const {
    db,
    handleCreateClubTeam,
    handleUpdateClubTeam,
    handleDeleteClubTeam,
    notify,
  } = useEsports();
  const [gameFilter, setGameFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<ClubTeam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClubTeam | null>(null);
  const [exportCard, setExportCard] = useState<ExportCard | null>(null);

  const visibleTeams = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('tr-TR');
    return db.clubTeams
      .filter((team) => gameFilter === 'all' || team.gameId === gameFilter)
      .filter((team) => {
        if (!query) return true;
        const gameName = db.games.find((game) => game.id === team.gameId)?.name || '';
        const playerNames = [...team.playerIds, ...team.substituteIds]
          .map((id) => db.players.find((player) => player.id === id)?.nickname || '')
          .join(' ');
        return [team.name, team.tag || '', gameName, playerNames]
          .join(' ')
          .toLocaleLowerCase('tr-TR')
          .includes(query);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
  }, [db.clubTeams, db.games, db.players, gameFilter, search]);

  const openCreateForm = () => {
    setEditingTeam(null);
    setFormOpen(true);
  };

  const openEditForm = (team: ClubTeam) => {
    setEditingTeam(team);
    setFormOpen(true);
  };

  const saveTeam = (input: ClubTeamInput, editingId?: string) => {
    try {
      if (editingId) {
        handleUpdateClubTeam(editingId, input);
      } else {
        handleCreateClubTeam(input);
      }
      setFormOpen(false);
      setEditingTeam(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Takım kaydedilemedi.', 'error');
    }
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    try {
      handleDeleteClubTeam(deleteTarget.id);
      setDeleteTarget(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Takım silinemedi.', 'error');
    }
  };

  const buildRosterExport = (clubTeam: ClubTeam) => {
    const game = db.games.find((item) => item.id === clubTeam.gameId);
    if (!game) {
      notify('Bu takımın oyunu bulunamadı; PNG kartı oluşturulamadı.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const participantIds = [...clubTeam.playerIds, ...clubTeam.substituteIds];
    const participants: TournamentParticipant[] = participantIds.flatMap((playerId) => {
      const player = db.players.find((item) => item.id === playerId);
      if (!player) return [];
      return [{
        id: generateId('participant'),
        playerId,
        addedAt: now,
        playerSnapshot: createPlayerSnapshotForTournament(player, game.id, game.name),
      }];
    });
    const tournamentTeam: TournamentTeam = {
      id: generateId('team'),
      clubTeamId: clubTeam.id,
      name: clubTeam.name,
      description: clubTeam.tag ? `Takım etiketi: ${clubTeam.tag}` : undefined,
      starters: [...clubTeam.playerIds],
      substitutes: [...clubTeam.substituteIds],
      captainPlayerId: clubTeam.captainId,
      notes: '',
      createdAt: clubTeam.createdAt,
      updatedAt: clubTeam.updatedAt,
    };
    const tournament: Tournament = {
      id: `club-preview-${clubTeam.id}`,
      name: `${clubTeam.name} Kadro Kartı`,
      category: 'internal',
      visibility: 'private',
      gameId: game.id,
      gameSnapshot: {
        id: game.id,
        name: game.name,
        shortName: game.shortName,
        scoreLabel: game.scoreLabel,
        ratingLabel: game.ratingLabel,
      },
      date: now.slice(0, 10),
      status: 'planned',
      generalNotes: '',
      participants,
      teams: [tournamentTeam],
      matches: [],
      bracketRounds: [],
      externalResults: [],
      createdAt: now,
      updatedAt: now,
    };
    setExportCard({ kind: 'roster', tournament, team: tournamentTeam });
  };

  return (
    <div className="arena-admin-list-page arena-teams-page space-y-6">
      <header className="arena-page-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-accent-700/50 bg-accent-tint-15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent-300">
            <Shield className="h-3.5 w-3.5" />
            Kulüp Kadroları
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Takımlar</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Turnuvalardan bağımsız, kalıcı kulüp kadrolarınızı yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          disabled={db.games.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent-700 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_16px_rgba(var(--theme-rgb),0.25)] transition hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          <Plus className="h-4 w-4" />
          Yeni Takım Oluştur
        </button>
      </header>

      {db.games.length === 0 && (
        <div className="rounded-xl border border-amber-900/60 bg-amber-950/30 p-4 text-sm text-amber-200">
          Takım oluşturmak için önce Oyun Yönetimi bölümünden en az bir oyun ekleyin.
        </div>
      )}

      <section className="arena-filter-bar flex flex-col gap-3 rounded-xl border border-zinc-800 bg-surface-card p-3 sm:flex-row">
        <label className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Takım, etiket, oyun veya oyuncu ara"
            className="w-full rounded-lg border border-zinc-700 bg-[#090d16] py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-accent-600 focus:outline-none"
            aria-label="Kulüp takımlarında ara"
          />
        </label>
        <select
          value={gameFilter}
          onChange={(event) => setGameFilter(event.target.value)}
          className="rounded-lg border border-zinc-700 bg-[#090d16] px-3 py-2.5 text-sm text-zinc-200"
          aria-label="Oyuna göre filtrele"
        >
          <option value="all">Tüm Oyunlar</option>
          {db.games.map((game) => (
            <option key={game.id} value={game.id}>
              {game.name}
            </option>
          ))}
        </select>
      </section>

      {visibleTeams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-surface-card px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-zinc-500">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="font-semibold text-zinc-200">
            {db.clubTeams.length ? 'Aramanızla eşleşen takım bulunamadı' : 'Henüz kulüp takımı yok'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">
            Kalıcı takımınızı oluşturup uygun oyun turnuvalarına kopyalayabilirsiniz.
          </p>
          {db.games.length > 0 && !db.clubTeams.length && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent-700 px-4 py-2 text-sm font-semibold text-white hover:bg-bozok-primary/10"
            >
              <Plus className="h-4 w-4" />
              İlk Takımı Oluştur
            </button>
          )}
        </div>
      ) : (
        <div className="arena-entity-grid grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTeams.map((team) => {
            const game = db.games.find((item) => item.id === team.gameId);
            const captain = db.players.find((player) => player.id === team.captainId);
            const starterNames = team.playerIds
              .map((id) => db.players.find((player) => player.id === id)?.nickname)
              .filter((name): name is string => Boolean(name));
            const substituteNames = team.substituteIds
              .map((id) => db.players.find((player) => player.id === id)?.nickname)
              .filter((name): name is string => Boolean(name));
            return (
              <article
                key={team.id}
                className="group overflow-hidden rounded-xl border border-zinc-800 bg-surface-card transition hover:border-accent-700/60 hover:shadow-[0_0_22px_rgba(var(--theme-rgb),0.12)]"
              >
                <div className="border-b border-zinc-800 bg-gradient-to-r from-accent-950/50 to-transparent p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {team.tag && (
                          <span className="rounded border border-accent-700/60 bg-accent-tint-15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent-300">
                            {team.tag}
                          </span>
                        )}
                        <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                          {game?.name || 'Oyun bulunamadı'}
                        </span>
                      </div>
                      <h2 className="mt-2 truncate text-lg font-bold text-white" title={team.name}>
                        {team.name}
                      </h2>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(team)}
                        className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        aria-label={`${team.name} takımını düzenle`}
                        title="Düzenle"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(team)}
                        className="rounded-lg p-2 text-zinc-500 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                        aria-label={`${team.name} takımını sil`}
                        title="Sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 p-4">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-500">Kaptan</span>
                    <span className="truncate font-medium text-zinc-200">
                      {captain?.nickname || 'Kaptan bulunamadı'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-zinc-800 bg-[#0b0f18] p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        As Kadro · {team.playerIds.length}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-300">
                        {starterNames.join(', ') || 'Oyuncu bulunamadı'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 bg-[#0b0f18] p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Yedek · {team.substituteIds.length}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-300">
                        {substituteNames.join(', ') || 'Yedek yok'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => buildRosterExport(team)}
                    disabled={!game}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-accent-800/70 bg-accent-tint-15 px-3 py-2 text-xs font-semibold text-accent-200 hover:bg-accent-tint-25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG Kadro Kartı Oluştur
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ClubTeamFormModal
        isOpen={formOpen}
        games={db.games}
        players={db.players}
        editingTeam={editingTeam}
        onClose={() => {
          setFormOpen(false);
          setEditingTeam(null);
        }}
        onSave={saveTeam}
      />
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Kulüp Takımını Sil"
        message={`"${deleteTarget?.name || ''}" kulüp takımı kalıcı olarak silinsin mi? Turnuvalara daha önce aktarılmış kopyalar etkilenmez.`}
        confirmLabel="Takımı Sil"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        variant="danger"
      />
      <CardExportModal card={exportCard} onClose={() => setExportCard(null)} />
    </div>
  );
};
