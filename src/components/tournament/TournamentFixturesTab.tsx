import React, { useMemo, useState } from 'react';
import { Calendar, Download, Edit2, Plus, Swords, Trash2, Trophy, X } from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import { MatchStatus, Tournament, TournamentMatch } from '../../types/esports';
import { calculateStandings, MatchInput } from '../../services/domain';
import { MatchStatusBadge } from '../StatusBadge';
import { ConfirmModal } from '../ConfirmModal';
import { CardExportModal } from '../CardExportModal';
import { formatDisplayDate } from '../../utils/date';
import { ExportCard } from '../../services/cardExport';

interface TournamentFixturesTabProps {
  tournament: Tournament;
}

export const TournamentFixturesTab: React.FC<TournamentFixturesTabProps> = ({
  tournament,
}) => {
  const { db, handleUpsertMatch, handleGenerateRoundRobinFixtures, handleDeleteMatch } = useEsports();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<TournamentMatch | null>(null);
  const [deletingMatch, setDeletingMatch] = useState<TournamentMatch | null>(null);
  const [exportCard, setExportCard] = useState<ExportCard | null>(null);

  const [roundLabel, setRoundLabel] = useState('');
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');
  const [matchDate, setMatchDate] = useState(tournament.date);
  const [matchTime, setMatchTime] = useState(tournament.startTime || '');
  const [scoreA, setScoreA] = useState('');
  const [scoreB, setScoreB] = useState('');
  const [status, setStatus] = useState<MatchStatus>('scheduled');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const standings = useMemo(
    () => calculateStandings(tournament, db.settings),
    [tournament, db.settings]
  );

  const openNewMatch = () => {
    setEditingMatch(null);
    setRoundLabel('');
    setTeamAId(tournament.teams[0]?.id || '');
    setTeamBId(tournament.teams[1]?.id || '');
    setMatchDate(tournament.date);
    setMatchTime(tournament.startTime || '');
    setScoreA('');
    setScoreB('');
    setStatus('scheduled');
    setNotes('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditMatch = (match: TournamentMatch) => {
    setEditingMatch(match);
    setRoundLabel(match.roundLabel || '');
    setTeamAId(match.teamAId);
    setTeamBId(match.teamBId);
    setMatchDate(match.matchDate || tournament.date);
    setMatchTime(match.matchTime || '');
    setScoreA(match.scoreA !== null && match.scoreA !== undefined ? String(match.scoreA) : '');
    setScoreB(match.scoreB !== null && match.scoreB !== undefined ? String(match.scoreB) : '');
    setStatus(match.status);
    setNotes(match.notes || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!teamAId || !teamBId) {
      setFormError('İki takım da seçilmelidir.');
      return;
    }
    if (teamAId === teamBId) {
      setFormError('Bir takım kendisiyle eşleştirilemez.');
      return;
    }

    const parsedA = scoreA.trim() === '' ? null : Number(scoreA);
    const parsedB = scoreB.trim() === '' ? null : Number(scoreB);
    if (
      (parsedA !== null && (Number.isNaN(parsedA) || parsedA < 0)) ||
      (parsedB !== null && (Number.isNaN(parsedB) || parsedB < 0))
    ) {
      setFormError('Skorlar 0 veya pozitif tam sayı olmalıdır.');
      return;
    }

    const payload: MatchInput = {
      roundLabel: roundLabel.trim() || undefined,
      teamAId,
      teamBId,
      matchDate: matchDate || undefined,
      matchTime: matchTime.trim() || undefined,
      scoreA: parsedA,
      scoreB: parsedB,
      status,
      notes: notes.trim() || undefined,
    };

    try {
      handleUpsertMatch(tournament.id, payload, editingMatch?.id);
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Maç kaydedilemedi.');
    }
  };

  const getTeamName = (teamId: string, fallback: string) =>
    tournament.teams.find((t) => t.id === teamId)?.name || fallback;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <Swords className="h-4 w-4 text-bozok-primary" />
            Fikstür ve Sonuçlar ({tournament.matches.length} Maç)
          </h3>
          <p className="text-xs text-zinc-400">
            Maç eşleşmelerini oluşturun, skorları girin ve puan tablosunu takip edin.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {tournament.matches.length === 0 && (
            <>
              <button
                type="button"
                onClick={() => handleGenerateRoundRobinFixtures(tournament.id, 'single')}
                disabled={tournament.teams.length < 2}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#1b1e27] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 disabled:cursor-not-allowed disabled:opacity-40"
                title="Her takım diğer takımlarla bir kez karşılaşır"
              >
                <Calendar className="h-3.5 w-3.5" /> Tek Devreli Lig
              </button>
              <button
                type="button"
                onClick={() => handleGenerateRoundRobinFixtures(tournament.id, 'double')}
                disabled={tournament.teams.length < 2}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#1b1e27] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 disabled:cursor-not-allowed disabled:opacity-40"
                title="Her takım diğer takımlarla iç saha ve deplasmanda karşılaşır"
              >
                <Calendar className="h-3.5 w-3.5" /> Çift Devreli Lig
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openNewMatch}
            disabled={tournament.teams.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary text-[#11100b] px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Maç Ekle
          </button>
        </div>
      </div>

      {tournament.teams.length < 2 && (
        <div className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-xs text-zinc-400">
          Maç ekleyebilmek için önce "Takımlar" sekmesinden en az 2 takım oluşturmalısınız.
        </div>
      )}

      {/* Matches List */}
      <section className="rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <h4 className="mb-3 text-sm font-semibold text-zinc-200">Maç Programı ve Skorlar</h4>
        {tournament.matches.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-8 text-center text-sm text-zinc-500">
            Henüz maç eklenmemiş.
          </div>
        ) : (
          <div className="space-y-2.5">
            {tournament.matches.map((match) => {
              const nameA = getTeamName(match.teamAId, match.teamASnapshotName);
              const nameB = getTeamName(match.teamBId, match.teamBSnapshotName);
              const hasScores =
                match.scoreA !== null &&
                match.scoreA !== undefined &&
                match.scoreB !== null &&
                match.scoreB !== undefined;

              return (
                <div
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#0e1016] px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                      {match.roundLabel && (
                        <span className="rounded bg-zinc-900 px-2 py-0.5 font-medium text-bozok-primary">
                          {match.roundLabel}
                        </span>
                      )}
                      <MatchStatusBadge status={match.status} />
                      {(match.matchDate || match.matchTime) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDisplayDate(match.matchDate)}
                          {match.matchTime ? ` • ${match.matchTime}` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                      <span
                        className={
                          hasScores && match.scoreA! > match.scoreB!
                            ? 'text-emerald-300'
                            : 'text-zinc-100'
                        }
                      >
                        {nameA}
                      </span>
                      <span className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 font-mono text-xs text-zinc-100">
                        {hasScores ? `${match.scoreA} - ${match.scoreB}` : 'vs'}
                      </span>
                      <span
                        className={
                          hasScores && match.scoreB! > match.scoreA!
                            ? 'text-emerald-300'
                            : 'text-zinc-100'
                        }
                      >
                        {nameB}
                      </span>
                    </div>

                    {match.notes && (
                      <p className="text-xs text-zinc-400">{match.notes}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setExportCard({ kind: 'match', tournament, match })}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-accent-300"
                      title="PNG Maç Kartı"
                      aria-label={`${nameA} - ${nameB} PNG Maç Kartı oluştur`}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditMatch(match)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Düzenle / Skor Gir"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingMatch(match)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                      title="Maçı Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Standings Table */}
      <section className="rounded-xl border border-zinc-800 bg-[#13151c] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Trophy className="h-4 w-4 text-bozok-primary" />
            Puan Tablosu ve Sıralama
          </h4>
          <span className="text-[11px] text-zinc-500">
            Tamamlanan maçlara göre ({db.settings.defaultWinPoints}G /{' '}
            {db.settings.defaultDrawPoints}B / {db.settings.defaultLossPoints}M)
          </span>
        </div>

        {standings.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-6 text-center text-xs text-zinc-500">
            Sıralama için takım bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] text-zinc-400 uppercase">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Takım</th>
                  <th className="px-2 py-2 text-center">O</th>
                  <th className="px-2 py-2 text-center">G</th>
                  <th className="px-2 py-2 text-center">B</th>
                  <th className="px-2 py-2 text-center">M</th>
                  <th className="px-2 py-2 text-center">A</th>
                  <th className="px-2 py-2 text-center">Y</th>
                  <th className="px-2 py-2 text-center">Av</th>
                  <th className="py-2 pl-2 text-right font-bold text-zinc-200">P</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {standings.map((row, idx) => (
                  <tr key={row.teamId} className="hover:bg-zinc-900/40">
                    <td className="py-2.5 pr-3 font-mono text-zinc-400">{idx + 1}</td>
                    <td className="py-2.5 pr-3 font-semibold text-zinc-100">
                      {row.teamName}
                    </td>
                    <td className="px-2 py-2.5 text-center text-zinc-300">{row.played}</td>
                    <td className="px-2 py-2.5 text-center text-emerald-400">{row.wins}</td>
                    <td className="px-2 py-2.5 text-center text-zinc-400">{row.draws}</td>
                    <td className="px-2 py-2.5 text-center text-bozok-primary">{row.losses}</td>
                    <td className="px-2 py-2.5 text-center text-zinc-300">{row.scoreFor}</td>
                    <td className="px-2 py-2.5 text-center text-zinc-300">{row.scoreAgainst}</td>
                    <td className="px-2 py-2.5 text-center font-mono text-zinc-300">
                      {row.scoreDiff > 0 ? `+${row.scoreDiff}` : row.scoreDiff}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-sm font-bold text-bozok-primary">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Match Add/Edit Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-semibold text-zinc-100">
                {editingMatch ? 'Maçı Düzenle / Skor Gir' : 'Yeni Maç Ekle'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-xs text-bozok-primary">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Tur / Aşama (İsteğe Bağlı)
                  </label>
                  <input
                    type="text"
                    value={roundLabel}
                    onChange={(e) => setRoundLabel(e.target.value)}
                    placeholder="Örn: 1. Tur, Yarı Final"
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Maç Durumu
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MatchStatus)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  >
                    <option value="scheduled">Planlandı</option>
                    <option value="live">Devam Ediyor</option>
                    <option value="completed">Tamamlandı</option>
                    <option value="cancelled">İptal</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    1. Takım
                  </label>
                  <select
                    value={teamAId}
                    onChange={(e) => setTeamAId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  >
                    {tournament.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    2. Takım
                  </label>
                  <select
                    value={teamBId}
                    onChange={(e) => setTeamBId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  >
                    {tournament.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    1. Takım Skor
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={scoreA}
                    onChange={(e) => setScoreA(e.target.value)}
                    placeholder="-"
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    2. Takım Skor
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={scoreB}
                    onChange={(e) => setScoreB(e.target.value)}
                    placeholder="-"
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Tarih
                  </label>
                  <input
                    type="date"
                    value={matchDate}
                    onChange={(e) => setMatchDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-xs text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Saat
                  </label>
                  <input
                    type="time"
                    value={matchTime}
                    onChange={(e) => setMatchTime(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-xs text-zinc-100 focus:border-bozok-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Maç Notu
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Harita, BO3 bilgisi vb."
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-xs font-medium text-white hover:bg-bozok-primary/10"
                >
                  {editingMatch ? 'Güncelle' : 'Maçı Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CardExportModal card={exportCard} onClose={() => setExportCard(null)} />

      <ConfirmModal
        isOpen={Boolean(deletingMatch)}
        title="Maçı Sil"
        message="Bu maç kaydını fikstürden silmek istediğinize emin misiniz?"
        onCancel={() => setDeletingMatch(null)}
        onConfirm={() => {
          if (deletingMatch) handleDeleteMatch(tournament.id, deletingMatch.id);
          setDeletingMatch(null);
        }}
      />
    </div>
  );
};
