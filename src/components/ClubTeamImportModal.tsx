import React from 'react';
import { AlertTriangle, Check, Download, X } from 'lucide-react';
import { ClubTeam, EsportsDatabase, Tournament } from '../types/esports';

interface ClubTeamImportModalProps {
  isOpen: boolean;
  tournament: Tournament;
  games: EsportsDatabase['games'];
  clubTeams: ClubTeam[];
  onClose: () => void;
  onImport: (clubTeamId: string) => void;
}

export const ClubTeamImportModal: React.FC<ClubTeamImportModalProps> = ({
  isOpen,
  tournament,
  games,
  clubTeams,
  onClose,
  onImport,
}) => {
  if (!isOpen) return null;

  const tournamentGame = games.find((game) => game.id === tournament.gameId);
  const sortedTeams = [...clubTeams].sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="club-team-import-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#14161d] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent-500/50 bg-accent-tint-15 text-accent-300">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 id="club-team-import-title" className="font-semibold text-zinc-100">
                Kayıtlı Takımlardan Aktar
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                {tournament.name} · Turnuva oyunu: {tournamentGame?.name || 'Bilinmeyen oyun'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Takım aktarım penceresini kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto p-5">
          {sortedTeams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-700 p-8 text-center text-sm text-zinc-400">
              Henüz aktarılabilecek kayıtlı kulüp takımı yok.
            </div>
          ) : (
            sortedTeams.map((team) => {
              const game = games.find((item) => item.id === team.gameId);
              const sameGame = team.gameId === tournament.gameId;
              const alreadyImported = tournament.teams.some(
                (tournamentTeam) => tournamentTeam.clubTeamId === team.id
              );
              const conflictsWithTournamentRoster =
                sameGame &&
                [...team.playerIds, ...team.substituteIds].some((playerId) =>
                  tournament.teams.some(
                    (tournamentTeam) =>
                      tournamentTeam.starters.includes(playerId) ||
                      tournamentTeam.substitutes.includes(playerId)
                  )
                );
              const disabled = !sameGame || alreadyImported || conflictsWithTournamentRoster;

              return (
                <div
                  key={team.id}
                  className={`flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                    disabled
                      ? 'border-zinc-800 bg-[#0d0f14] opacity-70'
                      : 'border-zinc-700 bg-[#10141d] hover:border-accent-700/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-zinc-100">
                        {team.name}
                        {team.tag ? ` [${team.tag}]` : ''}
                      </span>
                      <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                        {game?.name || 'Bilinmeyen oyun'}
                      </span>
                      {alreadyImported && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-700/70 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <Check className="h-3 w-3" />
                          Turnuvada Mevcut
                        </span>
                      )}
                      {!sameGame && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-800/70 bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          <AlertTriangle className="h-3 w-3" />
                          Farklı Oyun
                        </span>
                      )}
                      {conflictsWithTournamentRoster && !alreadyImported && (
                        <span className="rounded-md border border-amber-800/70 bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          Oyuncu başka takımda
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      As kadro {team.playerIds.length} · Yedek {team.substituteIds.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onImport(team.id)}
                    className="shrink-0 rounded-lg bg-accent-700 px-3 py-2 text-xs font-semibold text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    Turnuvaya Aktar
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end border-t border-zinc-800 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
