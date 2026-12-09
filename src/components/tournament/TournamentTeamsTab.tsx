import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Crown,
  Download,
  Edit2,
  Eye,
  GripVertical,
  Plus,
  Search,
  Shield,
  Shuffle,
  StickyNote,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import {
  Player,
  TeamRoleType,
  Tournament,
  TournamentParticipant,
  TournamentTeam,
} from '../../types/esports';
import { getUnassignedParticipants } from '../../services/domain';
import { copyToClipboard, formatAllTeamsDiscord, formatSingleTeamDiscord } from '../../services/exportService';
import { matchesSearch } from '../../utils/search';
import { ConfirmModal } from '../ConfirmModal';
import { CardExportModal } from '../CardExportModal';
import { PlayerDetailModal } from '../PlayerDetailModal';
import {
  createNewRandomTeamDistribution,
  createRandomTeamDistribution,
  createSnakeDraftDistribution,
  getDraftScore,
  RandomTeamRoster,
} from '../../services/teamDistribution';
import { ExportCard } from '../../services/cardExport';
import { ClubTeamImportModal } from '../ClubTeamImportModal';

interface TournamentTeamsTabProps {
  tournament: Tournament;
}

interface DragPayload {
  playerId: string;
  sourceTeamId?: string;
  sourceRole?: TeamRoleType;
}

interface DropIndicator {
  teamId: string;
  role: TeamRoleType;
  index: number;
}

type TeamDistributionMode = 'random' | 'snake';

export const TournamentTeamsTab: React.FC<TournamentTeamsTabProps> = ({ tournament }) => {
  const {
    db,
    notify,
    handleCreateTeam,
    handleUpdateTeam,
    handleDeleteTeam,
    handleReplaceTournamentTeams,
    handleAssignPlayerToTeam,
    handleRemovePlayerFromTeam,
    handleSetTeamCaptain,
    handleUpdateTeamNotes,
    handleImportClubTeamToTournament,
  } = useEsports();

  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showClubTeamImport, setShowClubTeamImport] = useState(false);
  const [showRandomizer, setShowRandomizer] = useState(false);
  const [randomTeamCount, setRandomTeamCount] = useState(
    Math.max(2, tournament.teams.length, Math.ceil(tournament.participants.length / 6))
  );
  const [randomStarterCount, setRandomStarterCount] = useState(5);
  const [randomSubstituteCount, setRandomSubstituteCount] = useState(1);
  const [distributionMode, setDistributionMode] = useState<TeamDistributionMode>('random');
  const [defaultDraftScore, setDefaultDraftScore] = useState('0');
  const [randomPreview, setRandomPreview] = useState<RandomTeamRoster[] | null>(null);
  const [randomError, setRandomError] = useState<string | null>(null);

  const [editingTeam, setEditingTeam] = useState<TournamentTeam | null>(null);
  const [editTeamName, setEditTeamName] = useState('');
  const [editTeamDesc, setEditTeamDesc] = useState('');

  const [deletingTeam, setDeletingTeam] = useState<TournamentTeam | null>(null);
  const [exportCard, setExportCard] = useState<ExportCard | null>(null);
  const [poolSearch, setPoolSearch] = useState('');

  // Modal for picking a player directly into a team (from participants OR central pool)
  const [pickerTarget, setPickerTarget] = useState<{
    teamId: string;
    role: TeamRoleType;
  } | null>(null);
  const [pickerSource, setPickerSource] = useState<'unassigned' | 'central'>('unassigned');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerOnlyGame, setPickerOnlyGame] = useState(false);

  // Team notes expand toggle
  const [expandedNotesTeamIds, setExpandedNotesTeamIds] = useState<Record<string, boolean>>({});

  // Player detail modal
  const [viewingDetail, setViewingDetail] = useState<{
    player: Player | null;
    participant: TournamentParticipant | null;
  } | null>(null);

  // Drag & drop visual highlight
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [draggingPlayer, setDraggingPlayer] = useState<DragPayload | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator | null>(null);

  const participantMap = useMemo(() => {
    const map = new Map<string, TournamentParticipant>();
    for (const p of tournament.participants) {
      map.set(p.playerId, p);
    }
    return map;
  }, [tournament.participants]);

  const getPlayerDraftScore = (playerId: string): number => {
    const participant = participantMap.get(playerId);
    if (!participant) return Number(defaultDraftScore);
    return getDraftScore(participant, Number(defaultDraftScore));
  };

  const getTeamScoreSummary = (team: RandomTeamRoster) => {
    const scores = [...team.starters, ...team.substitutes].map(getPlayerDraftScore);
    const total = scores.reduce((sum, score) => sum + score, 0);
    return {
      total,
      average: scores.length > 0 ? total / scores.length : 0,
      count: scores.length,
    };
  };

  const unassignedParticipants = useMemo(
    () => getUnassignedParticipants(tournament),
    [tournament]
  );

  const filteredUnassigned = useMemo(() => {
    if (!poolSearch.trim()) return unassignedParticipants;
    return unassignedParticipants.filter((p) => {
      const s = p.playerSnapshot;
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
        poolSearch
      );
    });
  }, [unassignedParticipants, poolSearch]);

  // Central pool players not currently in ANY team in this tournament
  const assignedInAnyTeam = useMemo(() => {
    const set = new Set<string>();
    for (const tm of tournament.teams) {
      tm.starters.forEach((id) => set.add(id));
      tm.substitutes.forEach((id) => set.add(id));
    }
    return set;
  }, [tournament.teams]);

  const pickerList = useMemo(() => {
    if (pickerSource === 'unassigned') {
      return unassignedParticipants
        .filter((p) => {
          const s = p.playerSnapshot;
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
            pickerSearch
          );
        })
        .map((p) => ({
          playerId: p.playerId,
          nickname: p.playerSnapshot.nickname,
          subtitle: p.playerSnapshot.gameProfile
            ? `${p.playerSnapshot.gameProfile.rank || 'Ranksız'}${
                p.playerSnapshot.gameProfile.primaryRole
                  ? ` • ${p.playerSnapshot.gameProfile.primaryRole}`
                  : ''
              }`
            : 'Oyun profili yok',
          inTournament: true,
        }));
    }

    return db.players
      .filter((p) => !assignedInAnyTeam.has(p.id))
      .filter((p) =>
        pickerOnlyGame
          ? p.gameProfiles.some((gp) => gp.gameId === tournament.gameId)
          : true
      )
      .filter((p) =>
        matchesSearch(
          [
            p.nickname,
            p.realName,
            p.discord,
            ...p.gameProfiles.flatMap((g) => [
              g.gameNameSnapshot,
              g.inGameName,
              g.rank,
              g.primaryRole,
              g.secondaryRole,
            ]),
            ...p.customFields.flatMap((cf) => [cf.title, cf.value]),
          ],
          pickerSearch
        )
      )
      .map((p) => {
        const gp = p.gameProfiles.find((g) => g.gameId === tournament.gameId);
        return {
          playerId: p.id,
          nickname: p.nickname,
          subtitle: gp
            ? `${gp.rank || 'Ranksız'}${gp.primaryRole ? ` • ${gp.primaryRole}` : ''}`
            : 'Bu oyunda profil yok',
          inTournament: participantMap.has(p.id),
        };
      });
  }, [
    pickerSource,
    pickerSearch,
    pickerOnlyGame,
    unassignedParticipants,
    db.players,
    assignedInAnyTeam,
    tournament.gameId,
    participantMap,
  ]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    handleCreateTeam(tournament.id, newTeamName, newTeamDesc);
    setNewTeamName('');
    setNewTeamDesc('');
    setShowCreateForm(false);
  };

  const handleImportClubTeam = (clubTeamId: string) => {
    try {
      handleImportClubTeamToTournament(tournament.id, clubTeamId);
      setShowClubTeamImport(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Kulüp takımı aktarılamadı.', 'error');
    }
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeam || !editTeamName.trim()) return;
    handleUpdateTeam(tournament.id, editingTeam.id, editTeamName, editTeamDesc);
    setEditingTeam(null);
  };

  const generateRandomPreview = () => {
    setRandomError(null);
    try {
      const options = {
        teamCount: randomTeamCount,
        startersPerTeam: randomStarterCount,
        substitutesPerTeam: randomSubstituteCount,
      };
      const teams =
        distributionMode === 'snake'
          ? createSnakeDraftDistribution(
              tournament.participants,
              options,
              Number(defaultDraftScore)
            )
          : randomPreview
            ? createNewRandomTeamDistribution(
                tournament.participants,
                options,
                randomPreview
              )
            : createRandomTeamDistribution(tournament.participants, options);
      setRandomPreview(
        teams.map((team, index) => ({
          ...team,
          name: randomPreview?.[index]?.name || team.name,
        }))
      );
    } catch (error) {
      setRandomPreview(null);
      setRandomError(error instanceof Error ? error.message : 'Takım dağılımı oluşturulamadı.');
    }
  };

  const confirmRandomDistribution = () => {
    if (!randomPreview) return;
    try {
      handleReplaceTournamentTeams(tournament.id, randomPreview);
      setRandomPreview(null);
      setShowRandomizer(false);
      setRandomError(null);
    } catch (error) {
      setRandomError(error instanceof Error ? error.message : 'Dağılım kaydedilemedi.');
    }
  };

  const onDragStartPlayer = (
    e: React.DragEvent,
    playerId: string,
    sourceTeamId?: string,
    sourceRole?: TeamRoleType
  ) => {
    const payload: DragPayload = { playerId, sourceTeamId, sourceRole };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingPlayer(payload);
  };

  const clearDragState = () => {
    setDraggingPlayer(null);
    setDropIndicator(null);
    setDragOverTarget(null);
  };

  const parseDragPayload = (e: React.DragEvent): DragPayload | null => {
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (raw) return JSON.parse(raw) as DragPayload;
    } catch {
      // ignore and fall back to state
    }
    return draggingPlayer;
  };

  const onDropOnTeamZone = (
    e: React.DragEvent,
    teamId: string,
    role: TeamRoleType
  ) => {
    e.preventDefault();
    const payload = parseDragPayload(e);
    clearDragState();
    if (!payload) return;
    handleAssignPlayerToTeam(tournament.id, teamId, payload.playerId, role);
  };

  const onDropOnPlayerRow = (
    e: React.DragEvent,
    teamId: string,
    role: TeamRoleType,
    rowIndex: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const isTopHalf = e.clientY - rect.top < rect.height / 2;
    const targetSlot = isTopHalf ? rowIndex : rowIndex + 1;
    const payload = parseDragPayload(e);
    clearDragState();
    if (!payload) return;
    handleAssignPlayerToTeam(tournament.id, teamId, payload.playerId, role, targetSlot);
  };

  const onDropOnUnassignedPool = (e: React.DragEvent) => {
    e.preventDefault();
    const payload = parseDragPayload(e);
    clearDragState();
    if (!payload || !payload.sourceTeamId) return;
    handleRemovePlayerFromTeam(tournament.id, payload.sourceTeamId, payload.playerId);
  };

  const openPlayerInfo = (playerId: string) => {
    const participant = participantMap.get(playerId) || null;
    const player = db.players.find((p) => p.id === playerId) || null;
    if (participant || player) {
      setViewingDetail({ player, participant });
    }
  };

  const handleCopyTeam = async (team: TournamentTeam) => {
    const text = formatSingleTeamDiscord(tournament, team, true);
    const ok = await copyToClipboard(text);
    if (ok) notify(`"${team.name}" Discord formatında kopyalandı.`);
  };

  const handleCopyAllTeams = async () => {
    const text = formatAllTeamsDiscord(tournament);
    const ok = await copyToClipboard(text);
    if (ok) notify('Tüm takımlar Discord formatında kopyalandı.');
  };

  const renderTeamPlayerRow = (
    team: TournamentTeam,
    playerId: string,
    index: number,
    role: TeamRoleType
  ) => {
    const part = participantMap.get(playerId);
    const snap = part?.playerSnapshot;
    const nickname = snap?.nickname || 'Bilinmeyen Oyuncu';
    const isCaptain = role === 'starter' && team.captainPlayerId === playerId;
    const otherTeams = tournament.teams.filter((t) => t.id !== team.id);

    const isDraggingThis = draggingPlayer?.playerId === playerId;
    const showInsertBefore =
      dropIndicator?.teamId === team.id &&
      dropIndicator?.role === role &&
      dropIndicator?.index === index;
    const showInsertAfter =
      dropIndicator?.teamId === team.id &&
      dropIndicator?.role === role &&
      dropIndicator?.index === index + 1;

    return (
      <div
        key={playerId}
        draggable
        onDragStart={(e) => onDragStartPlayer(e, playerId, team.id, role)}
        onDragEnd={clearDragState}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const isTopHalf = e.clientY - rect.top < rect.height / 2;
          const targetSlot = isTopHalf ? index : index + 1;
          setDropIndicator({ teamId: team.id, role, index: targetSlot });
          setDragOverTarget(null);
        }}
        onDrop={(e) => onDropOnPlayerRow(e, team.id, role, index)}
        className={`group relative flex flex-col gap-1.5 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
          isDraggingThis ? 'opacity-45' : ''
        } ${
          isCaptain
            ? 'border-accent-700/60 bg-accent-tint-20'
            : 'border-zinc-800 bg-[#0d0f14] hover:border-zinc-700'
        } ${showInsertBefore ? 'border-t-2 border-bozok-primary/60' : ''} ${
          showInsertAfter ? 'border-b-2 border-bozok-primary/60' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-600 group-hover:text-zinc-400" />
          <span className="w-4 shrink-0 text-right font-mono text-[11px] text-zinc-500">
            {index + 1}.
          </span>
          <button
            type="button"
            onClick={() => openPlayerInfo(playerId)}
            className="min-w-0 flex-1 truncate text-left font-medium text-zinc-100 hover:text-bozok-primary"
          >
            {nickname}
          </button>
          {isCaptain && (
            <span className="inline-flex items-center gap-1 rounded bg-accent-tint-20 px-1.5 py-0.5 text-[10px] font-semibold text-accent-tint-contrast">
              <Crown className="h-2.5 w-2.5 text-accent-300" />
              Kaptan
            </span>
          )}
          {(snap?.gameProfile?.rank || snap?.gameProfile?.primaryRole) && (
            <span className="max-w-[35%] shrink-0 truncate rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
              {[snap.gameProfile.rank, snap.gameProfile.primaryRole].filter(Boolean).join(' • ')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1.5 border-t border-zinc-800/70 pt-1.5">
          <button
            type="button"
            disabled={role !== 'starter'}
            onClick={() =>
              handleSetTeamCaptain(
                tournament.id,
                team.id,
                isCaptain ? undefined : playerId
              )
            }
            className={`inline-flex min-w-0 items-center justify-center gap-1 rounded px-1 py-1 text-[10px] ${
              isCaptain
                ? 'text-accent-300 hover:bg-accent-950/60'
                : 'text-zinc-500 hover:bg-zinc-800 hover:text-accent-300'
            } disabled:cursor-not-allowed disabled:opacity-40`}
            title={role === 'substitute' ? 'Kaptan yalnızca as kadrodan seçilebilir' : isCaptain ? 'Kaptanlığı Kaldır' : 'Kaptan Yap'}
          >
            <Crown className="h-3 w-3 shrink-0" />
            <span className="truncate">{isCaptain ? 'Kaptan' : 'Kaptan Yap'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleAssignPlayerToTeam(
                tournament.id,
                team.id,
                playerId,
                role === 'starter' ? 'substitute' : 'starter'
              )
            }
            className="inline-flex min-w-0 items-center justify-center gap-1 rounded px-1 py-1 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            title={role === 'starter' ? 'Yedeğe Al' : 'As Kadroya Al'}
          >
            <ArrowLeftRight className="h-3 w-3 shrink-0" />
            <span className="truncate">{role === 'starter' ? 'Yedeğe Al' : 'Kadroya Al'}</span>
          </button>

          <select
            aria-label="Başka takıma taşı"
            value=""
            disabled={otherTeams.length === 0}
            onChange={(e) => {
              if (e.target.value) {
                handleAssignPlayerToTeam(tournament.id, e.target.value, playerId, role);
              }
            }}
            className="min-w-0 rounded border border-zinc-800 bg-zinc-900 px-1 py-1 text-[10px] text-zinc-300 focus:border-bozok-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            title="Başka takıma taşı"
          >
            <option value="">Taşı</option>
            {otherTeams.map((ot) => (
              <option key={ot.id} value={ot.id}>
                {ot.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleRemovePlayerFromTeam(tournament.id, team.id, playerId)}
            className="inline-flex min-w-0 items-center justify-center gap-1 rounded px-1 py-1 text-[10px] text-zinc-500 hover:bg-bozok-primary/10 hover:text-bozok-primary"
            title="Takımdan Çıkar (Havuza Döndür)"
          >
            <UserMinus className="h-3 w-3 shrink-0" />
            <span className="truncate">Çıkar</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <Shield className="h-4 w-4 text-bozok-primary" />
            Manuel Takım Yönetimi ({tournament.teams.length} Takım)
          </h3>
          <p className="text-xs text-zinc-400">
            Oyuncuları sürükle-bırak ile veya butonlarla as/yedek kadrolara yerleştirin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowRandomizer(true);
              setRandomPreview(null);
              setRandomError(null);
            }}
            disabled={tournament.participants.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3.5 py-2 text-xs font-medium text-bozok-primary hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Rastgele Dağıt
          </button>
          {tournament.teams.length > 0 && (
            <button
              type="button"
              onClick={handleCopyAllTeams}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Copy className="h-3.5 w-3.5" />
              Tüm Takımları Kopyala
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowClubTeamImport(true)}
            disabled={db.clubTeams.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-accent-700/70 bg-accent-tint-15 px-3 py-2 text-xs font-medium text-accent-200 hover:bg-accent-tint-25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" />
            Kayıtlı Takımlardan Aktar
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Takım Oluştur
          </button>
        </div>
      </div>

      {showRandomizer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="random-team-dialog-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
              <div>
                <h3 id="random-team-dialog-title" className="text-base font-semibold text-zinc-100">
                  Rastgele Takım Dağıtımı
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Yalnızca bu turnuvanın {tournament.participants.length} katılımcısı kullanılır.
                  Önizlemeyi onaylayana kadar mevcut takımlar değişmez.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRandomizer(false);
                  setRandomPreview(null);
                  setRandomError(null);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Pencereyi kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-zinc-300">
                Dağıtım Modu
                <select
                  value={distributionMode}
                  onChange={(e) => {
                    setDistributionMode(e.target.value as TeamDistributionMode);
                    setRandomPreview(null);
                    setRandomError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                >
                  <option value="random">Tam Rastgele</option>
                  <option value="snake">Puana Göre Dengeli (Snake Draft)</option>
                </select>
              </label>
              <label className="text-xs font-medium text-zinc-300">
                Puanı olmayan oyuncular için varsayılan puan
                <input
                  type="number"
                  step="any"
                  value={defaultDraftScore}
                  onChange={(e) => {
                    setDefaultDraftScore(e.target.value);
                    setRandomPreview(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </label>
            </div>

            {distributionMode === 'snake' && (
              <p className="mt-2 text-xs text-zinc-500">
                Bu turnuvanın {tournament.gameSnapshot.name} oyuncu profillerindeki Puan kullanılır.
                Eşit puanlı oyuncular kendi aralarında rastgele sıralanır.
              </p>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-xs font-medium text-zinc-300">
                Takım Sayısı
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={randomTeamCount}
                  onChange={(e) => {
                    setRandomTeamCount(Number(e.target.value));
                    setRandomPreview(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </label>
              <label className="text-xs font-medium text-zinc-300">
                Takım başına as oyuncu
                <input
                  type="number"
                  min={0}
                  value={randomStarterCount}
                  onChange={(e) => {
                    setRandomStarterCount(Number(e.target.value));
                    setRandomPreview(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </label>
              <label className="text-xs font-medium text-zinc-300">
                Takım başına yedek oyuncu
                <input
                  type="number"
                  min={0}
                  value={randomSubstituteCount}
                  onChange={(e) => {
                    setRandomSubstituteCount(Number(e.target.value));
                    setRandomPreview(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </label>
            </div>

            {randomError && (
              <div role="alert" className="mt-3 rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 p-3 text-xs text-bozok-primary">
                {randomError}
              </div>
            )}

            {randomPreview && (
              <div className="mt-4 space-y-3">
                <div className="text-xs text-zinc-400">
                  {distributionMode === 'snake'
                    ? 'Snake Draft önizlemesi · Takımlar sırayla ileri ve geri seçim yapar.'
                    : 'Tam rastgele önizleme · Katılımcılar takım sayılarına mümkün olduğunca eşit paylaştırıldı.'}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {randomPreview.map((team, index) => (
                    <section key={index} className="rounded-lg border border-zinc-800 bg-[#0e1015] p-3">
                      {(() => {
                        const summary = getTeamScoreSummary(team);
                        return (
                          <div className="mb-3 grid grid-cols-3 gap-2 rounded-lg border border-zinc-800 bg-[#101218] p-2 text-center">
                            <div>
                              <div className="text-[10px] text-zinc-500">Toplam Puan</div>
                              <div className="mt-0.5 text-sm font-semibold text-bozok-primary">
                                {summary.total.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-zinc-500">Ortalama Puan</div>
                              <div className="mt-0.5 text-sm font-semibold text-zinc-200">
                                {summary.average.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-zinc-500">Oyuncu Sayısı</div>
                              <div className="mt-0.5 text-sm font-semibold text-zinc-200">{summary.count}</div>
                            </div>
                          </div>
                        );
                      })()}
                      <label className="block text-xs font-medium text-zinc-300">
                        Takım adı
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) =>
                            setRandomPreview((current) =>
                              current?.map((item, itemIndex) =>
                                itemIndex === index ? { ...item, name: e.target.value } : item
                              ) || null
                            )
                          }
                          className="mt-1 w-full rounded border border-zinc-700 bg-[#0d0f14] px-2.5 py-1.5 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                          maxLength={60}
                        />
                      </label>
                      <div className="mt-3 space-y-2 text-xs">
                        <div>
                          <div className="mb-1 font-semibold text-zinc-300">
                            As oyuncular ({team.starters.length})
                          </div>
                          <div className="text-zinc-400">
                            {team.starters.map((id) => {
                              const nickname = participantMap.get(id)?.playerSnapshot.nickname || 'Bilinmeyen Oyuncu';
                              return `${nickname} (Puan: ${getPlayerDraftScore(id).toLocaleString('tr-TR', { maximumFractionDigits: 2 })})`;
                            }).join(', ') || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 font-semibold text-zinc-300">
                            Yedekler ({team.substitutes.length})
                          </div>
                          <div className="text-zinc-400">
                            {team.substitutes.map((id) => {
                              const nickname = participantMap.get(id)?.playerSnapshot.nickname || 'Bilinmeyen Oyuncu';
                              return `${nickname} (Puan: ${getPlayerDraftScore(id).toLocaleString('tr-TR', { maximumFractionDigits: 2 })})`;
                            }).join(', ') || '—'}
                          </div>
                        </div>
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-zinc-800 pt-4">
              {randomPreview && (
                <button
                  type="button"
                  onClick={generateRandomPreview}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Yeniden Dağıt
                </button>
              )}
              {!randomPreview ? (
                <button
                  type="button"
                  onClick={generateRandomPreview}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Önizleme Oluştur
                </button>
              ) : (
                <button
                  type="button"
                  onClick={confirmRandomDistribution}
                  disabled={randomPreview.some((team) => !team.name.trim())}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Users className="h-3.5 w-3.5" />
                  Dağılımı Onayla ve Kaydet
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Create Team Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-bozok-primary/35 bg-[#14161e] p-4"
        >
          <div className="mb-3 text-sm font-semibold text-zinc-100">Yeni Takım Bilgileri</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Takım Adı <span className="text-bozok-primary">*</span>
              </label>
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Örn: NOVA"
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                required
                autoFocus
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Takım Açıklaması (İsteğe Bağlı)
              </label>
              <input
                type="text"
                value={newTeamDesc}
                onChange={(e) => setNewTeamDesc(e.target.value)}
                placeholder="Takım hakkında kısa not veya slogan..."
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-bozok-primary/10"
            >
              Takımı Oluştur
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Left Unassigned Pool + Right Team Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Unassigned Participants Pool (Drop zone to remove from team) */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverTarget('unassigned_pool');
          }}
          onDragLeave={() => setDragOverTarget(null)}
          onDrop={onDropOnUnassignedPool}
          className={`rounded-xl border bg-[#13151c] p-4 transition-colors lg:col-span-4 xl:col-span-3 ${
            dragOverTarget === 'unassigned_pool'
              ? 'border-bozok-primary/35 bg-bozok-primary/10'
              : 'border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div>
              <h4 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                <Users className="h-4 w-4 text-bozok-primary" />
                Katılımcı Havuzu ({unassignedParticipants.length})
              </h4>
              <p className="text-[11px] text-zinc-400">
                Takımsız katılımcılar • Takıma sürükleyin
              </p>
            </div>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={poolSearch}
              onChange={(e) => setPoolSearch(e.target.value)}
              placeholder="Havuzda ara..."
              className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] py-1.5 pr-2.5 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
            />
          </div>

          <div className="mt-3 max-h-[600px] space-y-2 overflow-y-auto pr-1">
            {filteredUnassigned.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
                {tournament.participants.length === 0
                  ? 'Turnuvada henüz katılımcı yok. "Katılımcılar" sekmesinden ekleyebilir veya takım kartındaki "+ Oyuncu Ekle" ile doğrudan havuzdan seçebilirsiniz.'
                  : 'Takımsız katılımcı kalmadı.'}
              </div>
            ) : (
              filteredUnassigned.map((part) => {
                const s = part.playerSnapshot;
                return (
                  <div
                    key={part.id}
                    draggable
                    onDragStart={(e) => onDragStartPlayer(e, part.playerId)}
                    onDragEnd={clearDragState}
                    className="group cursor-grab rounded-lg border border-zinc-800 bg-[#0e1016] p-2.5 text-xs hover:border-zinc-700 active:cursor-grabbing"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-400" />
                        <button
                          type="button"
                          onClick={() => openPlayerInfo(part.playerId)}
                          className="truncate font-semibold text-zinc-100 hover:text-bozok-primary"
                        >
                          {s.nickname}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPlayerInfo(part.playerId)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                        title="Detay"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {s.gameProfile && (
                      <div className="mt-1 pl-5 text-[11px] text-zinc-400">
                        {[s.gameProfile.rank, s.gameProfile.primaryRole]
                          .filter(Boolean)
                          .join(' • ') || s.gameProfile.inGameName}
                      </div>
                    )}
                    {tournament.teams.length > 0 && (
                      <div className="mt-2 flex items-center gap-1.5 pl-5">
                        <select
                          aria-label="Takıma ekle"
                          value=""
                          onChange={(e) => {
                            if (!e.target.value) return;
                            const [tId, r] = e.target.value.split('::');
                            handleAssignPlayerToTeam(
                              tournament.id,
                              tId,
                              part.playerId,
                              r as TeamRoleType
                            );
                          }}
                          className="w-full rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 focus:border-bozok-primary focus:outline-none"
                        >
                          <option value="">Takıma ekle...</option>
                          {tournament.teams.map((tm) => (
                            <optgroup key={tm.id} label={tm.name}>
                              <option value={`${tm.id}::starter`}>
                                {tm.name} → As Oyuncu
                              </option>
                              <option value={`${tm.id}::substitute`}>
                                {tm.name} → Yedek
                              </option>
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Team Cards Grid */}
        <div className="lg:col-span-8 xl:col-span-9">
          {tournament.teams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 bg-[#13151c] p-12 text-center">
              <Shield className="mx-auto h-10 w-10 text-zinc-600" />
              <h4 className="mt-3 text-base font-medium text-zinc-200">
                Henüz takım oluşturulmamış
              </h4>
              <p className="mt-1 text-sm text-zinc-400">
                İstediğiniz kadar takım oluşturup oyuncuları as ve yedek kadrolara yerleştirebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
              >
                <Plus className="h-4 w-4" />
                İlk Takımı Oluştur
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {tournament.teams.map((team) => {
                const captainName = team.captainPlayerId
                  ? participantMap.get(team.captainPlayerId)?.playerSnapshot.nickname
                  : null;
                const starterZoneKey = `${team.id}::starter`;
                const subZoneKey = `${team.id}::substitute`;
                const notesOpen = Boolean(expandedNotesTeamIds[team.id]);

                return (
                  <div
                    key={team.id}
                    className="flex flex-col rounded-xl border border-zinc-800 bg-[#13151c] p-4"
                  >
                    {/* Team Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold tracking-wider text-bozok-primary uppercase">
                            TAKIM:
                          </span>
                          <h4 className="truncate text-base font-bold text-zinc-100">
                            {team.name}
                          </h4>
                        </div>
                        {team.description && (
                          <p className="mt-0.5 text-xs text-zinc-400">{team.description}</p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 text-accent-200">
                            <Crown className="h-3.5 w-3.5 text-accent-300" />
                            Kaptan:{' '}
                            <strong className="font-semibold">
                              {captainName || 'Belirlenmedi'}
                            </strong>
                          </span>
                          {team.captainPlayerId && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSetTeamCaptain(tournament.id, team.id, undefined)
                              }
                              className="text-[11px] text-zinc-500 underline hover:text-zinc-300"
                            >
                              Kaldır
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyTeam(team)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          title="Discord Formatında Kopyala"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExportCard({ kind: 'roster', tournament, team })}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-accent-300"
                          title="PNG Kadro Kartı"
                          aria-label={`${team.name} PNG Kadro Kartı oluştur`}
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNotesTeamIds((prev) => ({
                              ...prev,
                              [team.id]: !prev[team.id],
                            }))
                          }
                          className={`rounded-lg p-1.5 ${
                            team.notes.trim() || notesOpen
                              ? 'text-bozok-primary hover:bg-bozok-primary/10'
                              : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                          }`}
                          title="Takım Notları"
                        >
                          <StickyNote className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTeam(team);
                            setEditTeamName(team.name);
                            setEditTeamDesc(team.description || '');
                          }}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          title="Takımı Düzenle"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTeam(team)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                          title="Takımı Sil"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* AS OYUNCULAR Drop Zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverTarget(starterZoneKey);
                        setDropIndicator(null);
                      }}
                      onDragLeave={() => setDragOverTarget(null)}
                      onDrop={(e) => onDropOnTeamZone(e, team.id, 'starter')}
                      className={`mt-3 rounded-lg border p-2.5 transition-colors ${
                        dragOverTarget === starterZoneKey
                          ? 'border-bozok-primary/35 bg-bozok-primary/10'
                          : 'border-zinc-800/80 bg-[#101218]'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-bold tracking-wider text-zinc-300 uppercase">
                          As Oyuncular ({team.starters.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPickerTarget({ teamId: team.id, role: 'starter' });
                            setPickerSource(
                              unassignedParticipants.length > 0 ? 'unassigned' : 'central'
                            );
                            setPickerSearch('');
                          }}
                          className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-200 hover:border-bozok-primary/35"
                        >
                          <UserPlus className="h-3 w-3 text-bozok-primary" />
                          As Ekle
                        </button>
                      </div>

                      {team.starters.length === 0 ? (
                        <div className="rounded border border-dashed border-zinc-800 py-3 text-center text-[11px] text-zinc-500">
                          As oyuncu ekleyin veya buraya sürükleyin
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {team.starters.map((pid, idx) =>
                            renderTeamPlayerRow(team, pid, idx, 'starter')
                          )}
                        </div>
                      )}
                    </div>

                    {/* YEDEKLER Drop Zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverTarget(subZoneKey);
                        setDropIndicator(null);
                      }}
                      onDragLeave={() => setDragOverTarget(null)}
                      onDrop={(e) => onDropOnTeamZone(e, team.id, 'substitute')}
                      className={`mt-3 rounded-lg border p-2.5 transition-colors ${
                        dragOverTarget === subZoneKey
                          ? 'border-bozok-primary/35 bg-bozok-primary/10'
                          : 'border-zinc-800/80 bg-[#101218]'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                          Yedekler ({team.substitutes.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPickerTarget({ teamId: team.id, role: 'substitute' });
                            setPickerSource(
                              unassignedParticipants.length > 0 ? 'unassigned' : 'central'
                            );
                            setPickerSearch('');
                          }}
                          className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-200 hover:border-bozok-primary/35"
                        >
                          <UserPlus className="h-3 w-3 text-bozok-primary" />
                          Yedek Ekle
                        </button>
                      </div>

                      {team.substitutes.length === 0 ? (
                        <div className="rounded border border-dashed border-zinc-800 py-2.5 text-center text-[11px] text-zinc-500">
                          Yedek oyuncu yok
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {team.substitutes.map((pid, idx) =>
                            renderTeamPlayerRow(team, pid, idx, 'substitute')
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline Team Notes */}
                    {notesOpen && (
                      <div className="mt-3 rounded-lg border border-zinc-800 bg-[#0e1015] p-2.5">
                        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                          {team.name} — Takım Notları (Otomatik Kaydedilir)
                        </label>
                        <textarea
                          rows={3}
                          value={team.notes}
                          onChange={(e) =>
                            handleUpdateTeamNotes(tournament.id, team.id, e.target.value)
                          }
                          placeholder="Takım özel notları, iletişim, strateji vb."
                          className="w-full rounded border border-zinc-800 bg-[#090b0f] p-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-bozok-primary focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Picker Modal for adding player to a team directly from participants OR central pool */}
      {pickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  {pickerTarget.role === 'starter' ? 'As Oyuncu Ekle' : 'Yedek Oyuncu Ekle'}
                </h3>
                <p className="text-xs text-zinc-400">
                  Turnuva katılımcılarından veya doğrudan merkezi havuzdan seçin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setPickerSource('unassigned')}
                className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  pickerSource === 'unassigned'
                    ? 'border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Takımsız Katılımcılar ({unassignedParticipants.length})
              </button>
              <button
                type="button"
                onClick={() => setPickerSource('central')}
                className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  pickerSource === 'central'
                    ? 'border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Merkezi Oyuncu Havuzu
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Oyuncu adı, oyun içi ID, rank veya rol ara..."
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] py-2 pr-8 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                autoFocus
              />
              {pickerSearch && (
                <button
                  type="button"
                  onClick={() => setPickerSearch('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  aria-label="Aramayı temizle"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {pickerSource === 'central' && (
              <label className="mt-2.5 flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={pickerOnlyGame}
                  onChange={(e) => setPickerOnlyGame(e.target.checked)}
                  className="accent-bozok-primary"
                />
                Sadece {tournament.gameSnapshot.name} profili olanları göster
              </label>
            )}

            <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {pickerList.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
                  Uygun oyuncu bulunamadı.
                </div>
              ) : (
                pickerList.map((item) => (
                  <button
                    key={item.playerId}
                    type="button"
                    onClick={() => {
                      handleAssignPlayerToTeam(
                        tournament.id,
                        pickerTarget.teamId,
                        item.playerId,
                        pickerTarget.role
                      );
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#0e1015] px-3 py-2 text-left text-xs hover:border-bozok-primary/35 hover:bg-bozok-primary/10"
                  >
                    <div>
                      <div className="font-semibold text-zinc-100">{item.nickname}</div>
                      <div className="text-[11px] text-zinc-400">{item.subtitle}</div>
                    </div>
                    <span className="rounded bg-bozok-primary/10 px-2 py-0.5 text-[11px] font-medium text-bozok-primary">
                      + Ekle
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Team Modal */}
      {editingTeam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-zinc-100">Takım Bilgilerini Düzenle</h3>
            <form onSubmit={handleEditSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Takım Adı
                </label>
                <input
                  type="text"
                  value={editTeamName}
                  onChange={(e) => setEditTeamName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Açıklama
                </label>
                <input
                  type="text"
                  value={editTeamDesc}
                  onChange={(e) => setEditTeamDesc(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTeam(null)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-bozok-primary/10"
                >
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PlayerDetailModal
        isOpen={Boolean(viewingDetail)}
        player={viewingDetail?.player}
        participantSnapshot={viewingDetail?.participant}
        onClose={() => setViewingDetail(null)}
      />

      <CardExportModal card={exportCard} onClose={() => setExportCard(null)} />
      <ClubTeamImportModal
        isOpen={showClubTeamImport}
        tournament={tournament}
        games={db.games}
        clubTeams={db.clubTeams}
        onClose={() => setShowClubTeamImport(false)}
        onImport={handleImportClubTeam}
      />

      <ConfirmModal
        isOpen={Boolean(deletingTeam)}
        title="Takımı Sil"
        message={`"${deletingTeam?.name}" takımını silmek istediğinize emin misiniz? Takımdaki oyuncular silinmez, katılımcı havuzuna geri döner.`}
        onCancel={() => setDeletingTeam(null)}
        onConfirm={() => {
          if (deletingTeam) handleDeleteTeam(tournament.id, deletingTeam.id);
          setDeletingTeam(null);
        }}
      />
    </div>
  );
};
