import React from 'react';
import { Check, Copy, Download, FileText, Shield } from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import { Tournament } from '../../types/esports';
import { formatDisplayDate } from '../../utils/date';
import {
  copyToClipboard,
  downloadTextFile,
  formatTournamentFullText,
} from '../../services/exportService';

interface TournamentNotesTabProps {
  tournament: Tournament;
}

export const TournamentNotesTab: React.FC<TournamentNotesTabProps> = ({ tournament }) => {
  const {
    handleUpdateTournamentGeneralNotes,
    handleUpdateTeamNotes,
    notify,
  } = useEsports();

  const buildNotepadSummary = () => {
    const lines: string[] = [];
    lines.push(
      `${formatDisplayDate(tournament.date)} ${tournament.name.toLocaleUpperCase('tr-TR')}`
    );
    lines.push('');
    lines.push('Genel Notlar:');
    lines.push(tournament.generalNotes.trim() || '-');
    lines.push('');

    tournament.teams.forEach((team) => {
      lines.push(`${team.name}:`);
      lines.push(team.notes.trim() || '-');
      lines.push('');
    });

    return lines.join('\n');
  };

  const handleCopyNotepad = async () => {
    const ok = await copyToClipboard(buildNotepadSummary());
    if (ok) notify('Turnuva notları panoya kopyalandı.');
  };

  const handleDownloadTxt = () => {
    downloadTextFile(`${tournament.name}-notlar.txt`, formatTournamentFullText(tournament));
    notify('Notlar ve turnuva özeti TXT olarak indirildi.');
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <FileText className="h-4 w-4 text-bozok-primary" />
            Turnuva Not Defteri
          </h3>
          <p className="text-xs text-zinc-400">
            Serbest metin yazabilirsiniz; tüm değişiklikler otomatik olarak kaydedilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-900/60 bg-emerald-950/30 px-2.5 py-1 text-[11px] text-emerald-300">
            <Check className="h-3 w-3" />
            Otomatik Kaydediliyor
          </span>
          <button
            type="button"
            onClick={handleCopyNotepad}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <Copy className="h-3.5 w-3.5" />
            Notları Kopyala
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-3 py-1.5 text-xs font-medium text-white hover:bg-bozok-primary/10"
          >
            <Download className="h-3.5 w-3.5" />
            TXT Olarak İndir
          </button>
        </div>
      </div>

      {/* General Notes */}
      <section className="rounded-xl border border-zinc-800 bg-[#13151c] p-5">
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor="tournament-general-notes"
            className="text-sm font-semibold text-zinc-100"
          >
            {formatDisplayDate(tournament.date)} {tournament.name.toLocaleUpperCase('tr-TR')} — Genel Notlar
          </label>
          <span className="text-[11px] text-zinc-500">
            {tournament.generalNotes.length} karakter
          </span>
        </div>
        <textarea
          id="tournament-general-notes"
          rows={8}
          value={tournament.generalNotes}
          onChange={(e) =>
            handleUpdateTournamentGeneralNotes(tournament.id, e.target.value)
          }
          placeholder={`Başlangıç: ${tournament.startTime || '20.00'}\nTurnuva kuralları, harita seçimleri, yayın/Discord linkleri veya serbest notlarınız...`}
          className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] p-3.5 font-mono text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-bozok-primary focus:outline-none"
        />
      </section>

      {/* Per-Team Notes */}
      <section className="space-y-3">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
          <Shield className="h-4 w-4 text-bozok-primary" />
          Takım Notları ({tournament.teams.length})
        </h4>

        {tournament.teams.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-[#13151c] p-8 text-center text-sm text-zinc-500">
            Henüz takım oluşturulmamış. Takım oluşturduğunuzda her takım için ayrı serbest not alanı burada görünecektir.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {tournament.teams.map((team) => (
              <div
                key={team.id}
                className="rounded-xl border border-zinc-800 bg-[#13151c] p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-zinc-100">{team.name}</span>
                  <span className="text-[11px] text-zinc-500">
                    {team.starters.length} as • {team.substitutes.length} yedek
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={team.notes}
                  onChange={(e) =>
                    handleUpdateTeamNotes(tournament.id, team.id, e.target.value)
                  }
                  placeholder={`${team.name} için serbest notlar, oyuncu notları, maç saati bilgileri...`}
                  className="w-full rounded-lg border border-zinc-800 bg-[#0b0d12] p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-bozok-primary focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
