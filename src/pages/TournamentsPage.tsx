import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Copy,
  Edit2,
  FileText,
  Gamepad2,
  LayoutDashboard,
  Plus,
  Search,
  Shield,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import {
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUSES,
  Tournament,
  TournamentStatus,
  TournamentTab,
} from '../types/esports';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { TournamentFormModal } from '../components/TournamentFormModal';
import { CloneTournamentModal } from '../components/CloneTournamentModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { TournamentOverviewTab } from '../components/tournament/TournamentOverviewTab';
import { TournamentParticipantsTab } from '../components/tournament/TournamentParticipantsTab';
import { TournamentTeamsTab } from '../components/tournament/TournamentTeamsTab';
import { TournamentNotesTab } from '../components/tournament/TournamentNotesTab';
import { TournamentFixturesTab } from '../components/tournament/TournamentFixturesTab';
import { TournamentBracketTab } from '../components/tournament/TournamentBracketTab';
import { ExternalTournamentTab } from '../components/tournament/ExternalTournamentTab';
import { formatDisplayDate } from '../utils/date';
import { CloneTournamentOptions, TournamentInput } from '../services/domain';

interface TournamentsPageProps {
  selectedTournamentId: string | null;
  onSelectTournament: (id: string | null) => void;
  activeTab: TournamentTab;
  onChangeTab: (tab: TournamentTab) => void;
}

export const TournamentsPage: React.FC<TournamentsPageProps> = ({
  selectedTournamentId,
  onSelectTournament,
  activeTab,
  onChangeTab,
}) => {
  const {
    db,
    handleCreateTournament,
    handleUpdateTournamentMeta,
    handleCloneTournament,
    handleDeleteTournament,
  } = useEsports();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TournamentStatus>('all');
  const [gameFilter, setGameFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'internal' | 'external'>('all');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [cloningTournament, setCloningTournament] = useState<Tournament | null>(null);
  const [deletingTournament, setDeletingTournament] = useState<Tournament | null>(null);

  const selectedTournament = useMemo(
    () => db.tournaments.find((t) => t.id === selectedTournamentId) || null,
    [db.tournaments, selectedTournamentId]
  );

  const filteredTournaments = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return db.tournaments
      .filter((t) => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (gameFilter !== 'all' && t.gameId !== gameFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (!q) return true;
        return [t.name, t.gameSnapshot.name, t.description || '', t.organizer || ''].some((v) =>
          v.toLocaleLowerCase('tr-TR').includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.tournaments, search, statusFilter, gameFilter, categoryFilter]);

  const handleSaveTournament = (input: TournamentInput, editingId?: string) => {
    if (editingId) {
      handleUpdateTournamentMeta(editingId, input);
      if (
        input.category === 'external' &&
        ['participants', 'bracket', 'fixtures'].includes(activeTab)
      ) {
        onChangeTab('teams');
      }
    } else {
      const created = handleCreateTournament(input);
      onSelectTournament(created.id);
      onChangeTab('overview');
    }
  };

  const handleClone = (sourceId: string, options: CloneTournamentOptions) => {
    const cloned = handleCloneTournament(sourceId, options);
    onSelectTournament(cloned.id);
    onChangeTab('overview');
  };

  // Dedicated Single-Tournament Management Screen
  if (selectedTournament) {
    const tabs: Array<{ id: TournamentTab; label: string; icon: React.ReactNode; count?: number }> = [
        {
          id: 'overview' as const,
          label: 'Genel Bakış',
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
        ...(selectedTournament.category === 'internal'
          ? [{
              id: 'participants' as const,
              label: 'Katılımcılar',
              icon: <Users className="h-4 w-4" />,
              count: selectedTournament.participants.length,
            }]
          : []),
        {
          id: 'teams' as const,
          label: selectedTournament.category === 'external' ? 'Temsil & Sonuçlar' : 'Takımlar',
          icon: <Shield className="h-4 w-4" />,
          count:
            selectedTournament.category === 'external'
              ? selectedTournament.externalResults.length
              : selectedTournament.teams.length,
        },
        ...(selectedTournament.category === 'internal'
          ? [{
              id: 'bracket' as const,
              label: 'Turnuva Ağacı',
              icon: <Swords className="h-4 w-4" />,
              count: selectedTournament.bracketRounds.length,
            }]
          : []),
        {
          id: 'notes' as const,
          label: 'Notlar',
          icon: <FileText className="h-4 w-4" />,
        },
        ...(selectedTournament.category === 'internal' ? [{
          id: 'fixtures' as const,
          label: 'Fikstür ve Sonuçlar',
          icon: <Swords className="h-4 w-4" />,
          count: selectedTournament.matches.length,
        }] : []),
      ];

    return (
      <div className="arena-tournament-detail space-y-5">
        {/* Top Breadcrumb / Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTournament(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#13151c] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Turnuvalar
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-100">
                  {selectedTournament.name}
                </h1>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  selectedTournament.category === 'external'
                    ? 'border-sky-700/70 bg-sky-950/50 text-sky-200'
                    : 'border-violet-700/70 bg-violet-950/50 text-violet-200'
                }`}>
                  {selectedTournament.category === 'external' ? 'Dış Saha' : 'İç Saha'}
                </span>
                <TournamentStatusBadge status={selectedTournament.status} />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                <span className="text-bozok-primary">{selectedTournament.gameSnapshot.name}</span>
                {selectedTournament.organizer && <span>{selectedTournament.organizer}</span>}
                <span>
                  {formatDisplayDate(selectedTournament.date)}
                  {selectedTournament.startTime ? ` • ${selectedTournament.startTime}` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCloningTournament(selectedTournament)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#13151c] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
              Kopyala
            </button>
            <button
              type="button"
              onClick={() => setDeletingTournament(selectedTournament)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#13151c] px-3 py-1.5 text-xs font-medium text-bozok-primary hover:border-bozok-primary/35 hover:bg-bozok-primary/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Turnuvayı Sil
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 pb-3">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary'
                    : 'border border-transparent bg-[#13151c] text-zinc-400 hover:border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-bozok-primary/10 text-bozok-primary' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'overview' && (
          <TournamentOverviewTab
            tournament={selectedTournament}
            onEditMeta={() => {
              setEditingTournament(selectedTournament);
              setIsFormOpen(true);
            }}
            onClone={() => setCloningTournament(selectedTournament)}
            onGoToTab={onChangeTab}
          />
        )}
        {selectedTournament.category === 'internal' && activeTab === 'participants' && (
          <TournamentParticipantsTab tournament={selectedTournament} />
        )}
        {selectedTournament.category === 'internal' && activeTab === 'teams' && (
          <TournamentTeamsTab tournament={selectedTournament} />
        )}
        {selectedTournament.category === 'internal' && activeTab === 'bracket' && (
          <TournamentBracketTab tournament={selectedTournament} />
        )}
        {selectedTournament.category === 'external' && activeTab === 'teams' && (
          <ExternalTournamentTab tournament={selectedTournament} />
        )}
        {activeTab === 'notes' && <TournamentNotesTab tournament={selectedTournament} />}
        {selectedTournament.category === 'internal' && activeTab === 'fixtures' && (
          <TournamentFixturesTab tournament={selectedTournament} />
        )}

        <TournamentFormModal
          isOpen={isFormOpen}
          games={db.games}
          editingTournament={editingTournament}
          onClose={() => setIsFormOpen(false)}
          onSave={handleSaveTournament}
        />

        <CloneTournamentModal
          isOpen={Boolean(cloningTournament)}
          sourceTournament={cloningTournament}
          onClose={() => setCloningTournament(null)}
          onClone={handleClone}
        />

        <ConfirmModal
          isOpen={Boolean(deletingTournament)}
          title="Turnuvayı Sil"
          message={`"${deletingTournament?.name}" turnuvasını kalıcı olarak silmek istediğinize emin misiniz? Merkezi oyuncu havuzundaki oyuncular etkilenmez.`}
          onCancel={() => setDeletingTournament(null)}
          onConfirm={() => {
            if (deletingTournament) {
              handleDeleteTournament(deletingTournament.id);
              onSelectTournament(null);
            }
            setDeletingTournament(null);
          }}
        />
      </div>
    );
  }

  // Tournament List View
  return (
    <div className="arena-tournament-list space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Turnuvalar</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Aynı anda birden fazla turnuvayı yönetin, geçmiş turnuvaları kopyalayarak hızla yenisini oluşturun.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Turnuva kategorisi">
          {([
            ['all', 'Tümü'],
            ['internal', 'İç Saha Turnuvaları'],
            ['external', 'Dış Saha Turnuvaları'],
          ] as const).map(([category, label]) => (
            <button
              type="button"
              role="tab"
              aria-selected={categoryFilter === category}
              key={category}
              onClick={() => setCategoryFilter(category)}
              className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                categoryFilter === category
                  ? 'border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary'
                  : 'border-zinc-800 bg-[#13151c] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTournament(null);
            setIsFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
        >
          <Plus className="h-4 w-4" />
          Yeni Turnuva Oluştur
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-[#13151c] p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Turnuva adı, oyun veya açıklama ara..."
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
          >
            <option value="all">Tüm Oyunlar</option>
            {db.games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TournamentStatus)}
            className="w-full rounded-lg border border-zinc-700 bg-[#0c0e13] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
          >
            <option value="all">Tüm Durumlar ({db.tournaments.length})</option>
            {TOURNAMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TOURNAMENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tournament Cards */}
      {filteredTournaments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#13151c] p-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-3 text-base font-medium text-zinc-200">
            {db.tournaments.length === 0
              ? 'Henüz turnuva oluşturulmamış'
              : 'Filtreye uygun turnuva bulunamadı'}
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            {db.games.length === 0
              ? 'Önce "Oyun Yönetimi" sekmesinden bir oyun tanımlayın, ardından turnuva oluşturun.'
              : 'Yeni bir turnuva oluşturarak katılımcı ve takımları organize etmeye başlayın.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTournaments.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#13151c] p-5 transition-colors hover:border-zinc-700"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTournament(t.id);
                      onChangeTab('overview');
                    }}
                    className="text-left text-base font-semibold text-zinc-100 hover:text-bozok-primary"
                  >
                    <span>{t.name}</span>
                  </button>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      t.category === 'external'
                        ? 'border-sky-700/70 bg-sky-950/50 text-sky-200'
                        : 'border-violet-700/70 bg-violet-950/50 text-violet-200'
                    }`}>
                      {t.category === 'external' ? 'Dış Saha' : 'İç Saha'}
                    </span>
                    <TournamentStatusBadge status={t.status} />
                  </div>
                </div>
                {t.category === 'external' && (
                  <div className="mt-2 text-xs text-zinc-400">
                    {t.organizer ? `${t.organizer} · ` : ''}
                    {t.externalResults.length
                      ? t.externalResults.map((result) => {
                          const clubTeam = db.clubTeams.find((team) => team.id === result.teamId);
                          return result.placement
                            ? `${clubTeam?.name || 'Takım'}: ${result.placement}`
                            : clubTeam?.name || '';
                        }).filter(Boolean).join(' · ')
                      : 'Henüz katılan takım yok'}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1 text-bozok-primary">
                    <Gamepad2 className="h-3.5 w-3.5" />
                    {t.gameSnapshot.name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDisplayDate(t.date)}
                    {t.startTime ? ` • ${t.startTime}` : ''}
                  </span>
                </div>

                {t.description && (
                  <p className="mt-2.5 line-clamp-2 text-xs text-zinc-400">
                    {t.description}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-zinc-800/80 bg-[#0e1016] p-2.5 text-center text-xs">
                  <div>
                    <div className="font-semibold text-zinc-100">{t.category === 'external' ? t.externalResults.length : t.participants.length}</div>
                    <div className="text-[11px] text-zinc-500">{t.category === 'external' ? 'Temsilci Takım' : 'Katılımcı'}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-zinc-100">{t.category === 'external' ? (t.externalResults.filter((result) => result.placement).length) : t.teams.length}</div>
                    <div className="text-[11px] text-zinc-500">{t.category === 'external' ? 'Derece Girildi' : 'Takım'}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-zinc-100">{t.category === 'external' ? t.externalResults.filter((result) => result.notes).length : t.matches.length + t.bracketRounds.length}</div>
                    <div className="text-[11px] text-zinc-500">{t.category === 'external' ? 'Özet Girildi' : 'Maç'}</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTournament(t.id);
                    onChangeTab('teams');
                  }}
                  className="rounded-lg bg-bozok-primary text-[#11100b] px-3 py-1.5 text-xs font-medium text-white hover:bg-bozok-primary/10"
                >
                  Yönetim Ekranı
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTournament(t);
                      setIsFormOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    title="Düzenle"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloningTournament(t)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    title="Kopyala"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTournament(t)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                    title="Sil"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <TournamentFormModal
        isOpen={isFormOpen}
        games={db.games}
        editingTournament={editingTournament}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSaveTournament}
      />

      <CloneTournamentModal
        isOpen={Boolean(cloningTournament)}
        sourceTournament={cloningTournament}
        onClose={() => setCloningTournament(null)}
        onClone={handleClone}
      />

      <ConfirmModal
        isOpen={Boolean(deletingTournament)}
        title="Turnuvayı Sil"
        message={`"${deletingTournament?.name}" turnuvasını silmek istediğinize emin misiniz?`}
        onCancel={() => setDeletingTournament(null)}
        onConfirm={() => {
          if (deletingTournament) handleDeleteTournament(deletingTournament.id);
          setDeletingTournament(null);
        }}
      />
    </div>
  );
};
