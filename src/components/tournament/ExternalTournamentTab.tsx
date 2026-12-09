import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import { ClubTeam, Tournament, TournamentParticipant, TournamentTeam } from '../../types/esports';
import { createPlayerSnapshotForTournament } from '../../services/domain';
import { ExportCard } from '../../services/cardExport';
import { CardExportModal } from '../CardExportModal';
import { generateId } from '../../utils/id';

interface ExternalTournamentTabProps {
  tournament: Tournament;
}

const placements = [
  '🏆 Şampiyon (1.)',
  '🥈 Finalist (2.)',
  '🥉 3. Sırada',
  'Yarı Final',
  'Çeyrek Final',
  'Grup Aşaması',
];

export const ExternalTournamentTab: React.FC<ExternalTournamentTabProps> = ({ tournament }) => {
  const { db, handleSetExternalTournamentTeam, handleUpdateExternalTournamentResult, notify } = useEsports();
  const [exportCard, setExportCard] = useState<ExportCard | null>(null);
  const includedIds = useMemo(
    () => new Set((tournament.externalResults || []).map((result) => result.teamId)),
    [tournament.externalResults]
  );
  const eligibleTeams = useMemo(
    () => db.clubTeams.filter((team) => team.gameId === tournament.gameId).sort((a, b) => a.name.localeCompare(b.name, 'tr-TR')),
    [db.clubTeams, tournament.gameId]
  );
  const teamMap = useMemo(() => new Map(db.clubTeams.map((team) => [team.id, team])), [db.clubTeams]);

  const toggleTeam = (teamId: string, included: boolean) => {
    try {
      handleSetExternalTournamentTeam(tournament.id, teamId, included);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Takım kaydedilemedi.', 'error');
    }
  };

  const saveResult = (teamId: string, key: 'placement' | 'notes', value: string) => {
    try {
      handleUpdateExternalTournamentResult(tournament.id, teamId, { [key]: value });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Turnuva sonucu kaydedilemedi.', 'error');
    }
  };

  const buildRosterExport = (clubTeam: ClubTeam) => {
    const game = db.games.find((item) => item.id === clubTeam.gameId);
    if (!game) {
      notify('Bu takımın oyunu bulunamadı; PNG kadro kartı oluşturulamadı.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const participants: TournamentParticipant[] = [...clubTeam.playerIds, ...clubTeam.substituteIds]
      .flatMap((playerId) => {
        const player = db.players.find((item) => item.id === playerId);
        return player
          ? [{
              id: generateId('participant'),
              playerId,
              addedAt: now,
              playerSnapshot: createPlayerSnapshotForTournament(player, game.id, game.name),
            }]
          : [];
      });
    const team: TournamentTeam = {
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
    const exportTournament: Tournament = {
      id: `external-roster-${tournament.id}-${clubTeam.id}`,
      name: `${tournament.name} · ${clubTeam.name}`,
      category: 'external',
      visibility: 'private',
      gameId: game.id,
      gameSnapshot: {
        id: game.id,
        name: game.name,
        shortName: game.shortName,
        scoreLabel: game.scoreLabel,
        ratingLabel: game.ratingLabel,
      },
      date: tournament.date,
      status: tournament.status,
      generalNotes: '',
      participants,
      teams: [team],
      matches: [],
      bracketRounds: [],
      externalResults: [],
      createdAt: now,
      updatedAt: now,
    };
    setExportCard({ kind: 'roster', tournament: exportTournament, team });
  };

  return (
    <div className="space-y-5">
      <header>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Temsil & Sonuçlar</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Aynı oyundaki bağımsız kulüp takımlarınızı bu dış organizasyona ekleyin.
            </p>
          </div>
          {tournament.organizer && (
            <span className="rounded-full border border-sky-800/70 bg-sky-950/40 px-3 py-1 text-xs text-sky-200">
              Düzenleyen: {tournament.organizer}
            </span>
          )}
        </div>
      </header>

      <section className="rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <h3 className="mb-3 text-sm font-semibold text-zinc-200">Katılabilecek Kulüp Takımları</h3>
        {eligibleTeams.length === 0 ? (
          <p className="text-sm text-zinc-400">Bu oyuna uygun kulüp takımı yok. Önce Takımlar bölümünden kadro oluşturun.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {eligibleTeams.map((team) => {
              const isIncluded = includedIds.has(team.id);
              return (
                <button
                  type="button"
                  key={team.id}
                  onClick={() => toggleTeam(team.id, !isIncluded)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    isIncluded
                      ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-200'
                      : 'border-zinc-700 bg-[#0d0f14] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {isIncluded ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {team.name}{team.tag ? ` [${team.tag}]` : ''}
                  {isIncluded ? ' · Eklendi' : ''}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">Katılan Takımlarımız</h3>
        {(tournament.externalResults || []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-700 bg-[#13151c] p-8 text-center text-sm text-zinc-400">
            Henüz bu dış turnuvaya takım eklenmedi.
          </div>
        ) : (
          (tournament.externalResults || []).map((result) => {
            const team = teamMap.get(result.teamId);
            return (
              <article key={result.teamId} className="rounded-xl border border-zinc-800 bg-[#13151c] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                  <div>
                    <h4 className="font-semibold text-zinc-100">{team?.name || 'Silinmiş kulüp takımı'}</h4>
                    {team?.tag && <span className="mt-0.5 text-xs text-zinc-500">[{team.tag}]</span>}
                  </div>
                  {team && (
                    <button
                      type="button"
                      onClick={() => buildRosterExport(team)}
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 hover:text-bozok-primary"
                    >
                      <Download className="h-4 w-4" /> PNG Kadro Kartı Oluştur
                    </button>
                  )}
                </div>
                <div className="grid gap-4 pt-4 md:grid-cols-2">
                  <label className="text-xs font-medium text-zinc-300">
                    Derece / Sıralama
                    <input
                      type="text"
                      value={result.placement}
                      onChange={(event) => saveResult(result.teamId, 'placement', event.target.value)}
                      placeholder="Serbest metin: ör. Grup 2.'si"
                      className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100"
                    />
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {placements.map((placement) => (
                        <button
                          type="button"
                          key={placement}
                          onClick={() => saveResult(result.teamId, 'placement', placement)}
                          className={`rounded-full border px-2 py-1 text-[11px] ${
                            result.placement === placement
                              ? 'border-amber-700 bg-amber-950/50 text-amber-200'
                              : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {placement}
                        </button>
                      ))}
                    </span>
                  </label>
                  <label className="text-xs font-medium text-zinc-300">
                    Turnuva Özeti / Maç Notları
                    <textarea
                      rows={3}
                      value={result.notes}
                      onChange={(event) => saveResult(result.teamId, 'notes', event.target.value)}
                      placeholder="Örn. Gruptan 3-0 çıktık, yarı finalde 2-1 mağlup olduk."
                      className="mt-1 w-full resize-y rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100"
                    />
                  </label>
                </div>
              </article>
            );
          })
        )}
      </section>
      <CardExportModal card={exportCard} onClose={() => setExportCard(null)} />
    </div>
  );
};
