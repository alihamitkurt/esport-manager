import React from 'react';
import {
  Calendar,
  Copy,
  GitBranch,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import { Tournament, TournamentTab } from '../../types/esports';
import { formatDisplayDate } from '../../utils/date';
import { TournamentStatusBadge } from '../StatusBadge';
import {
  copyToClipboard,
  downloadTextFile,
  exportTournamentTeamsCsv,
  formatAllTeamsDiscord,
  formatTournamentFullText,
} from '../../services/exportService';
import { useEsports } from '../../context/EsportsContext';
import { getUnassignedParticipants } from '../../services/domain';

interface TournamentOverviewTabProps {
  tournament: Tournament;
  onEditMeta: () => void;
  onClone: () => void;
  onGoToTab: (tab: TournamentTab) => void;
}

export const TournamentOverviewTab: React.FC<TournamentOverviewTabProps> = ({
  tournament,
  onEditMeta,
  onClone,
  onGoToTab,
}) => {
  const { notify } = useEsports();

  const unassignedCount = getUnassignedParticipants(tournament).length;
  const completedMatches = tournament.matches.filter((m) => m.status === 'completed').length;

  const handleCopyDiscordAll = async () => {
    const text = formatAllTeamsDiscord(tournament);
    const ok = await copyToClipboard(text);
    if (ok) notify('Tüm takımlar Discord formatında panoya kopyalandı.');
  };

  const handleExportTeamsTxt = () => {
    const text = formatAllTeamsDiscord(tournament);
    downloadTextFile(`${tournament.name}-takimlar.txt`, text);
    notify('Takım listesi TXT olarak indirildi.');
  };

  const handleExportFullTxt = () => {
    const text = formatTournamentFullText(tournament);
    downloadTextFile(`${tournament.name}-rapor.txt`, text);
    notify('Turnuva tam raporu TXT olarak indirildi.');
  };

  const handleExportCsv = () => {
    const csv = exportTournamentTeamsCsv(tournament);
    downloadTextFile(`${tournament.name}-takimlar.csv`, csv, 'text/csv;charset=utf-8');
    notify('Takım ve katılımcı listesi CSV olarak indirildi.');
  };

  return (
    <div className="space-y-6">
      {/* Meta Card */}
      <div className="rounded-xl border border-zinc-800 bg-[#13151c] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-zinc-100">{tournament.name}</h2>
              <TournamentStatusBadge status={tournament.status} />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1.5 text-bozok-primary">
                <Gamepad2 className="h-4 w-4" />
                {tournament.gameSnapshot.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-zinc-400" />
                {formatDisplayDate(tournament.date)}
                {tournament.startTime ? ` • ${tournament.startTime}` : ''}
              </span>
            </div>
            {tournament.organizer && (
              <p className="text-sm text-sky-200">Düzenleyen kurum / platform: {tournament.organizer}</p>
            )}
            {tournament.description && (
              <p className="max-w-3xl whitespace-pre-wrap text-sm text-zinc-400">
                {tournament.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEditMeta}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Edit2 className="h-3.5 w-3.5" />
              Bilgileri Düzenle
            </button>
            <button
              type="button"
              onClick={onClone}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Copy className="h-3.5 w-3.5" />
              Turnuvayı Kopyala
            </button>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
        tournament.category === 'external' ? 'lg:grid-cols-2' : 'lg:grid-cols-5'
      }`}>
        {tournament.category === 'internal' && <button
          type="button"
          onClick={() => onGoToTab('participants')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left hover:border-bozok-primary/35"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Katılımcılar</span>
            <Users className="h-4 w-4 text-bozok-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">
            {tournament.participants.length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {unassignedCount} kişi takımsız havuzda
          </div>
        </button>}

        <button
          type="button"
          onClick={() => onGoToTab('teams')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left hover:border-bozok-primary/35"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{tournament.category === 'external' ? 'Temsilci Takımlar' : 'Takımlar'}</span>
            <Shield className="h-4 w-4 text-bozok-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">
            {tournament.category === 'external' ? tournament.externalResults.length : tournament.teams.length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {tournament.category === 'external' ? 'Kadro kartı ve sonuç girişi' : 'Manuel kadro & kaptan yönetimi'}
          </div>
        </button>

        {tournament.category === 'internal' && <>
        <button
          type="button"
          onClick={() => onGoToTab('bracket')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left hover:border-bozok-primary/35"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Turnuva Ağacı</span>
            <GitBranch className="h-4 w-4 text-bozok-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">{tournament.bracketRounds.length}</div>
          <div className="mt-1 text-xs text-zinc-500">Eşleşme ve skor yönetimi</div>
        </button>
        <button
          type="button"
          onClick={() => onGoToTab('fixtures')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left hover:border-bozok-primary/35"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Fikstür / Maçlar</span>
            <Swords className="h-4 w-4 text-bozok-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">
            {tournament.matches.length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {completedMatches} tamamlandı
          </div>
        </button>
        </>}

        <button
          type="button"
          onClick={() => onGoToTab('notes')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left hover:border-bozok-primary/35"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Turnuva Notları</span>
            <FileText className="h-4 w-4 text-bozok-primary" />
          </div>
          <div className="mt-2 text-lg font-semibold text-zinc-100">
            {tournament.generalNotes.trim() ? 'Not Mevcut' : 'Boş'}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {tournament.category === 'external'
              ? `${tournament.externalResults.filter((result) => result.placement).length} sonuç girildi`
              : `${tournament.teams.filter((team) => team.notes.trim()).length} takım notu`}
          </div>
        </button>
      </div>

      {/* Export Bar */}
      {tournament.category === 'internal' && <div className="rounded-xl border border-zinc-800 bg-[#13151c] p-5">
        <h3 className="text-sm font-semibold text-zinc-200">
          Dışa Aktarma ve Discord Paylaşımı
        </h3>
        <p className="mt-1 text-xs text-zinc-400">
          Takım listelerini ve turnuva bilgilerini tek tıkla kopyalayın veya dosya olarak indirin.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleCopyDiscordAll}
            className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10"
          >
            <Copy className="h-3.5 w-3.5" />
            Tüm Takımları Discord Formatında Kopyala
          </button>
          <button
            type="button"
            onClick={handleExportTeamsTxt}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Takım Listesi (.TXT)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Takımlar & Katılımcılar (.CSV)
          </button>
          <button
            type="button"
            onClick={handleExportFullTxt}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <FileText className="h-3.5 w-3.5" />
            Tam Turnuva Raporu (.TXT)
          </button>
        </div>
      </div>}
    </div>
  );
};
