import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Eye,
  Filter,
  Search,
  Square,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import { Player, Tournament, TournamentParticipant } from '../../types/esports';
import { findPlayerTeam } from '../../services/domain';
import { matchesSearch } from '../../utils/search';
import { PlayerDetailModal } from '../PlayerDetailModal';
import { ConfirmModal } from '../ConfirmModal';
import { PlayerStatusBadge } from '../StatusBadge';

interface TournamentParticipantsTabProps {
  tournament: Tournament;
}

export const TournamentParticipantsTab: React.FC<TournamentParticipantsTabProps> = ({
  tournament,
}) => {
  const { db, handleAddParticipants, handleRemoveParticipant } = useEsports();

  const [poolSearch, setPoolSearch] = useState('');
  const [onlyMatchingGame, setOnlyMatchingGame] = useState(true);
  const [onlyActivePlayers, setOnlyActivePlayers] = useState(true);
  const [selectedPoolIds, setSelectedPoolIds] = useState<string[]>([]);

  const [participantSearch, setParticipantSearch] = useState('');
  const [viewingDetail, setViewingDetail] = useState<{
    player: Player | null;
    participant: TournamentParticipant | null;
  } | null>(null);
  const [removingParticipant, setRemovingParticipant] =
    useState<TournamentParticipant | null>(null);

  const participantPlayerIds = useMemo(
    () => new Set(tournament.participants.map((p) => p.playerId)),
    [tournament.participants]
  );

  // Available players from central pool
  const filteredPoolPlayers = useMemo(() => {
    return db.players.filter((player) => {
      if (onlyActivePlayers && player.status !== 'active') return false;
      const hasGameProfile = player.gameProfiles.some(
        (gp) => gp.gameId === tournament.gameId
      );
      if (onlyMatchingGame && !hasGameProfile) return false;
      if (!poolSearch.trim()) return true;

      return matchesSearch(
        [
          player.nickname,
          player.realName,
          player.discord,
          ...player.gameProfiles.flatMap((gp) => [
            gp.inGameName,
            gp.rank,
            gp.primaryRole,
            gp.secondaryRole,
          ]),
          ...player.customFields.flatMap((cf) => [cf.title, cf.value]),
        ],
        poolSearch
      );
    });
  }, [db.players, poolSearch, onlyMatchingGame, onlyActivePlayers, tournament.gameId]);

  const selectablePoolIds = useMemo(
    () =>
      filteredPoolPlayers
        .filter((p) => !participantPlayerIds.has(p.id))
        .map((p) => p.id),
    [filteredPoolPlayers, participantPlayerIds]
  );

  const filteredParticipants = useMemo(() => {
    if (!participantSearch.trim()) return tournament.participants;
    return tournament.participants.filter((part) => {
      const s = part.playerSnapshot;
      return matchesSearch(
        [
          s.nickname,
          s.realName,
          s.discord,
          s.gameProfile?.inGameName,
          s.gameProfile?.rank,
          s.gameProfile?.primaryRole,
          s.gameProfile?.secondaryRole,
          ...s.customFields.flatMap((cf) => [cf.title, cf.value]),
        ],
        participantSearch
      );
    });
  }, [tournament.participants, participantSearch]);

  const toggleSelectPoolId = (playerId: string) => {
    setSelectedPoolIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const toggleSelectAllVisible = () => {
    const allSelected =
      selectablePoolIds.length > 0 &&
      selectablePoolIds.every((id) => selectedPoolIds.includes(id));
    if (allSelected) {
      setSelectedPoolIds((prev) => prev.filter((id) => !selectablePoolIds.includes(id)));
    } else {
      setSelectedPoolIds((prev) => Array.from(new Set([...prev, ...selectablePoolIds])));
    }
  };

  const handleBulkAdd = () => {
    const validIds = selectedPoolIds.filter((id) => !participantPlayerIds.has(id));
    if (validIds.length === 0) return;
    handleAddParticipants(tournament.id, validIds);
    setSelectedPoolIds([]);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Central Player Pool Picker */}
      <section className="flex flex-col rounded-xl border border-zinc-800 bg-[#13151c] p-4 xl:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <UserPlus className="h-4 w-4 text-bozok-primary" />
              Merkezi Havuzdan Oyuncu Ekle
            </h3>
            <p className="text-xs text-zinc-400">
              Çoklu seçim yaparak toplu şekilde turnuvaya ekleyin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleBulkAdd}
            disabled={selectedPoolIds.length === 0}
            className="rounded-lg bg-bozok-primary text-[#11100b] px-3 py-1.5 text-xs font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Seçilenleri Ekle ({selectedPoolIds.length})
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={poolSearch}
              onChange={(e) => setPoolSearch(e.target.value)}
              placeholder="Havuzda ara (isim, ID, rank, özel alan)..."
              className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] py-2 pr-3 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#0e1015] px-3 py-2 text-xs">
            <label className="flex items-center gap-1.5 text-zinc-300">
              <input
                type="checkbox"
                checked={onlyMatchingGame}
                onChange={(e) => setOnlyMatchingGame(e.target.checked)}
                className="accent-bozok-primary"
              />
              <Filter className="h-3 w-3 text-bozok-primary" />
              Sadece {tournament.gameSnapshot.name} profili olanlar
            </label>

            <label className="flex items-center gap-1.5 text-zinc-300">
              <input
                type="checkbox"
                checked={onlyActivePlayers}
                onChange={(e) => setOnlyActivePlayers(e.target.checked)}
                className="accent-bozok-primary"
              />
              Sadece Aktifler
            </label>
          </div>

          {selectablePoolIds.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs text-zinc-400">
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="inline-flex items-center gap-1.5 hover:text-zinc-200"
              >
                {selectablePoolIds.every((id) => selectedPoolIds.includes(id)) ? (
                  <CheckSquare className="h-3.5 w-3.5 text-bozok-primary" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
                Eklenebilir Tümünü Seç ({selectablePoolIds.length})
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
          {filteredPoolPlayers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
              {db.players.length === 0
                ? 'Merkezi oyuncu havuzunda henüz oyuncu yok.'
                : 'Filtreye uygun oyuncu bulunamadı. "Sadece bu oyun profili olanlar" filtresini kaldırarak tüm havuzu görebilirsiniz.'}
            </div>
          ) : (
            filteredPoolPlayers.map((player) => {
              const alreadyAdded = participantPlayerIds.has(player.id);
              const isSelected = selectedPoolIds.includes(player.id);
              const gp = player.gameProfiles.find((g) => g.gameId === tournament.gameId);

              return (
                <div
                  key={player.id}
                  onClick={() => !alreadyAdded && toggleSelectPoolId(player.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                    alreadyAdded
                      ? 'cursor-default border-zinc-800/60 bg-[#0d0f14] opacity-60'
                      : isSelected
                        ? 'cursor-pointer border-bozok-primary/35 bg-bozok-primary/10'
                        : 'cursor-pointer border-zinc-800 bg-[#0f1117] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {alreadyAdded ? (
                      <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : isSelected ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-bozok-primary" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-zinc-500" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-zinc-100">
                          {player.nickname}
                        </span>
                        <PlayerStatusBadge status={player.status} />
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                        {gp
                          ? `${gp.inGameName || '-'} • ${gp.rank || 'Ranksız'}${
                              gp.primaryRole ? ` • ${gp.primaryRole}` : ''
                            }`
                          : 'Bu oyun için profil tanımlı değil'}
                      </div>
                    </div>
                  </div>

                  {alreadyAdded ? (
                    <span className="shrink-0 rounded bg-emerald-950/60 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      Turnuvada
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddParticipants(tournament.id, [player.id]);
                      }}
                      className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 hover:border-bozok-primary/35 hover:text-white"
                    >
                      Ekle
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Current Tournament Participants */}
      <section className="flex flex-col rounded-xl border border-zinc-800 bg-[#13151c] p-4 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Users className="h-4 w-4 text-bozok-primary" />
              Turnuva Katılımcıları ({tournament.participants.length})
            </h3>
            <p className="text-xs text-zinc-400">
              Katılım anındaki oyun/rank bilgileri bu turnuvada korunur.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={participantSearch}
              onChange={(e) => setParticipantSearch(e.target.value)}
              placeholder="Katılımcılarda ara..."
              className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] py-1.5 pr-3 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
          {filteredParticipants.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 py-12 text-center text-sm text-zinc-500">
              {tournament.participants.length === 0
                ? 'Henüz bu turnuvaya katılımcı eklenmemiş. Sol panelden oyuncu seçip ekleyebilirsiniz.'
                : 'Aramaya uygun katılımcı bulunamadı.'}
            </div>
          ) : (
            filteredParticipants.map((part) => {
              const snap = part.playerSnapshot;
              const livePlayer = db.players.find((p) => p.id === part.playerId) || null;
              const assigned = findPlayerTeam(tournament, part.playerId);
              const customFields = livePlayer?.customFields.length
                ? livePlayer.customFields
                : snap.customFields;

              return (
                <div
                  key={part.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#0f1117] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingDetail({ player: livePlayer, participant: part })
                        }
                        className="font-semibold text-zinc-100 hover:text-bozok-primary"
                      >
                        {snap.nickname}
                      </button>
                      {assigned ? (
                        <span className="rounded border border-bozok-primary/35 bg-bozok-primary/10 px-2 py-0.5 text-[11px] font-medium text-bozok-primary">
                          {assigned.team.name} ({assigned.role === 'starter' ? 'As' : 'Yedek'})
                        </span>
                      ) : (
                        <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400">
                          Takımsız
                        </span>
                      )}
                      {!livePlayer && (
                        <span className="rounded border border-amber-900/50 bg-amber-950/30 px-2 py-0.5 text-[10px] text-amber-300">
                          Arşiv Kaydı
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                      {snap.gameProfile ? (
                        <>
                          {snap.gameProfile.inGameName && (
                            <span className="font-mono text-zinc-300">
                              {snap.gameProfile.inGameName}
                            </span>
                          )}
                          {snap.gameProfile.rank && (
                            <span>
                              Rank: <strong className="text-zinc-200">{snap.gameProfile.rank}</strong>
                            </span>
                          )}
                          {snap.gameProfile.customScore && (
                            <span>Puan: <strong className="text-zinc-200">{snap.gameProfile.customScore}</strong></span>
                          )}
                          {snap.gameProfile.primaryRole && (
                            <span>Rol: {snap.gameProfile.primaryRole}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-zinc-500">Oyun profili yok</span>
                      )}
                      {snap.discord && <span className="font-mono">{snap.discord}</span>}
                    </div>

                    {customFields.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {customFields.slice(0, 4).map((cf) => (
                          <span
                            key={cf.id}
                            className="inline-flex items-center gap-1 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300"
                          >
                            <Tag className="h-2.5 w-2.5 text-bozok-primary" />
                            {cf.title}: <span className="font-mono">{cf.value}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setViewingDetail({ player: livePlayer, participant: part })
                      }
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Oyuncu Detaylarını Gör"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingParticipant(part)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                      title="Turnuvadan Çıkar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <PlayerDetailModal
        isOpen={Boolean(viewingDetail)}
        player={viewingDetail?.player}
        participantSnapshot={viewingDetail?.participant}
        onClose={() => setViewingDetail(null)}
      />

      <ConfirmModal
        isOpen={Boolean(removingParticipant)}
        title="Katılımcıyı Turnuvadan Çıkar"
        confirmLabel="Turnuvadan Çıkar"
        message={`"${removingParticipant?.playerSnapshot.nickname}" oyuncusunu bu turnuvadan çıkarmak istediğinize emin misiniz? Eğer bir takımdaysa takımdan da çıkarılacaktır.`}
        onCancel={() => setRemovingParticipant(null)}
        onConfirm={() => {
          if (removingParticipant) {
            handleRemoveParticipant(tournament.id, removingParticipant.playerId);
          }
          setRemovingParticipant(null);
        }}
      />
    </div>
  );
};
