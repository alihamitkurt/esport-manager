import React, { useMemo, useState } from 'react';
import { Download, Dices, Trophy } from 'lucide-react';
import { useEsports } from '../../context/EsportsContext';
import { BracketBestOf, BracketMatch, Tournament, TournamentMatch } from '../../types/esports';
import { ConfirmModal } from '../ConfirmModal';
import { CardExportModal } from '../CardExportModal';
import { ExportCard } from '../../services/cardExport';
import { createRandomBracketPairings } from '../../services/domain';

interface TournamentBracketTabProps {
  tournament: Tournament;
}

const bestOfOptions: BracketBestOf[] = ['Bo1', 'Bo3', 'Bo5'];

function getRoundLabel(roundMatches: BracketMatch[], roundIndex: number): string {
  const count = roundMatches.length;
  if (count === 1) return 'Final';
  if (count === 2) return 'Yarı Final';
  if (count === 4) return 'Çeyrek Final';
  if (count === 8) return 'Son 16';
  return `Tur ${roundIndex + 1}`;
}

export const TournamentBracketTab: React.FC<TournamentBracketTabProps> = ({ tournament }) => {
  const { handleSaveTournamentBracket, handleUpdateTournamentBracketScore, notify } = useEsports();
  const [bestOf, setBestOf] = useState<BracketBestOf>('Bo3');
  const [manualOpen, setManualOpen] = useState(false);
  const [pairings, setPairings] = useState<Array<[string, string]>>([]);
  const [selectedMatch, setSelectedMatch] = useState<BracketMatch | null>(null);
  const [score1, setScore1] = useState('');
  const [score2, setScore2] = useState('');
  const [scoreError, setScoreError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [rebuildMode, setRebuildMode] = useState<'random' | 'manual'>('manual');
  const [exportCard, setExportCard] = useState<ExportCard | null>(null);

  const sortedTeams = useMemo(
    () => [...tournament.teams].sort((a, b) => a.name.localeCompare(b.name, 'tr-TR')),
    [tournament.teams]
  );
  const matchesByRound = useMemo(() => {
    const rounds: BracketMatch[][] = [];
    for (const match of tournament.bracketRounds || []) {
      (rounds[match.roundIndex] ||= []).push(match);
    }
    return rounds.map((round) => [...round].sort((a, b) => a.matchOrder - b.matchOrder));
  }, [tournament.bracketRounds]);
  const teamMap = useMemo(
    () => new Map(tournament.teams.map((team) => [team.id, team])),
    [tournament.teams]
  );
  const champion = matchesByRound[matchesByRound.length - 1]?.[0]?.winnerId;

  const startManualPairing = () => {
    const capacity = 2 ** Math.ceil(Math.log2(sortedTeams.length));
    const byeCount = capacity - sortedTeams.length;
    const initialPairings: Array<[string, string]> = [];
    let cursor = 0;
    for (let index = 0; index < byeCount; index += 1) {
      initialPairings.push([sortedTeams[cursor++].id, '']);
    }
    while (cursor < sortedTeams.length) {
      initialPairings.push([sortedTeams[cursor++].id, sortedTeams[cursor++].id]);
    }
    setPairings(initialPairings);
    setManualOpen(true);
  };

  const savePairings = (nextPairings: Array<[string | null, string | null]>) => {
    try {
      handleSaveTournamentBracket(
        tournament.id,
        sortedTeams.map((team) => team.id),
        nextPairings,
        bestOf
      );
      setManualOpen(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Turnuva ağacı kaydedilemedi.', 'error');
    }
  };

  const drawRandom = () => {
    try {
      savePairings(createRandomBracketPairings(sortedTeams.map((team) => team.id)));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Kura çekilemedi.', 'error');
    }
  };

  const requestRebuild = (mode: 'random' | 'manual') => {
    if (tournament.bracketRounds?.length > 0) {
      setRebuildMode(mode);
      setConfirmReset(true);
    } else if (mode === 'random') {
      drawRandom();
    } else {
      startManualPairing();
    }
  };

  const updatePairing = (pairIndex: number, side: 0 | 1, teamId: string) => {
    setPairings((current) =>
      current.map((pair, index) =>
        index === pairIndex ? (side === 0 ? [teamId, pair[1]] : [pair[0], teamId]) : pair
      )
    );
  };

  const openScore = (match: BracketMatch) => {
    setSelectedMatch(match);
    setScore1(match.score1 === undefined ? '' : String(match.score1));
    setScore2(match.score2 === undefined ? '' : String(match.score2));
    setScoreError('');
  };

  const submitScore = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatch) return;
    const first = Number(score1);
    const second = Number(score2);
    if (score1.trim() === '' || score2.trim() === '' || !Number.isInteger(first) || !Number.isInteger(second)) {
      setScoreError('İki skor alanına da tam sayı girin.');
      return;
    }
    try {
      handleUpdateTournamentBracketScore(tournament.id, selectedMatch.matchId, first, second);
      setSelectedMatch(null);
    } catch (error) {
      setScoreError(error instanceof Error ? error.message : 'Skor kaydedilemedi.');
    }
  };

  const makeExportMatch = (match: BracketMatch): TournamentMatch | null => {
    if (!match.team1Id || !match.team2Id) return null;
    const now = new Date().toISOString();
    return {
      id: match.matchId,
      roundLabel: getRoundLabel(matchesByRound[match.roundIndex] || [], match.roundIndex),
      teamAId: match.team1Id,
      teamBId: match.team2Id,
      teamASnapshotName: teamMap.get(match.team1Id)?.name || 'Takım',
      teamBSnapshotName: teamMap.get(match.team2Id)?.name || 'Takım',
      scoreA: match.score1 ?? null,
      scoreB: match.score2 ?? null,
      status: match.status === 'completed' ? 'completed' : 'scheduled',
      createdAt: now,
      updatedAt: now,
    };
  };

  const assignedCount = new Set(
    (tournament.bracketRounds || [])
      .filter((match) => match.roundIndex === 0)
      .flatMap((match) => [match.team1Id, match.team2Id])
      .filter((id): id is string => Boolean(id))
  ).size;

  return (
    <div className="arena-bracket-workspace space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Turnuva Ağacı</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Tek eleme formatı · {tournament.teams.length} takım turnuva kadrosunda
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            Seri
            <select
              value={bestOf}
              onChange={(event) => setBestOf(event.target.value as BracketBestOf)}
              className="rounded-lg border border-zinc-700 bg-[#0d0f14] px-2.5 py-2 text-sm text-zinc-100"
            >
              {bestOfOptions.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={() => requestRebuild('random')}
            disabled={sortedTeams.length < 2 || sortedTeams.length > 16}
            className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-3 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Dices className="h-4 w-4" /> Rastgele Kura Çek
          </button>
          <button
            type="button"
            onClick={() => requestRebuild('manual')}
            disabled={sortedTeams.length < 2 || sortedTeams.length > 16}
            className="rounded-lg border border-zinc-700 bg-[#13151c] px-3 py-2 text-sm text-zinc-200 hover:border-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Manuel Eşleştir
          </button>
          {tournament.bracketRounds?.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-lg border border-bozok-primary/35 px-3 py-2 text-sm text-bozok-primary hover:bg-bozok-primary/10"
            >
              Sıfırla / Yeniden Kur
            </button>
          )}
        </div>
      </header>

      {sortedTeams.length < 2 || sortedTeams.length > 16 ? (
        <div className="rounded-xl border border-dashed border-zinc-700 bg-[#13151c] p-8 text-center text-sm text-zinc-400">
          Turnuva ağacı oluşturmak için en az 2, en fazla 16 turnuva takımı ekleyin.
        </div>
      ) : null}

      {manualOpen && (
        <section className="space-y-4 rounded-xl border border-zinc-800 bg-[#13151c] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-zinc-100">İlk Tur Eşleşmelerini Belirle</h3>
              <p className="mt-1 text-xs text-zinc-400">Her takımı bir kez seçin. Boş rakip yuvası BYE olur.</p>
            </div>
            <button
              type="button"
              onClick={() =>
                savePairings(pairings.map(([first, second]) => [first || null, second || null]))
              }
              className="rounded-lg bg-bozok-primary text-[#11100b] px-3 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
            >
              Eşleşmeleri Kaydet
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {pairings.map((pair, pairIndex) => (
              <div key={pairIndex} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-zinc-800 bg-[#0e1016] p-3">
                {[0, 1].map((side) => {
                  const current = pair[side as 0 | 1];
                  const used = new Set(pairings.flatMap((item) => item).filter(Boolean));
                  return (
                    <React.Fragment key={side}>
                      {side === 1 && <span className="text-xs text-zinc-500">VS</span>}
                      <select
                        aria-label={`Eşleşme ${pairIndex + 1} Takım ${side + 1}`}
                        value={current}
                        onChange={(event) => updatePairing(pairIndex, side as 0 | 1, event.target.value)}
                        className="min-w-0 rounded-lg border border-zinc-700 bg-[#0d0f14] px-2 py-2 text-sm text-zinc-100"
                      >
                        <option value="">BYE / Seçilmedi</option>
                        {sortedTeams.map((team) => (
                          <option key={team.id} value={team.id} disabled={used.has(team.id) && current !== team.id}>
                            {team.name}
                          </option>
                        ))}
                      </select>
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {tournament.bracketRounds?.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#101218] p-4">
          {champion && (
            <div className="mb-5 flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-center text-amber-200">
              <Trophy className="h-5 w-5 text-amber-300" />
              <span className="font-semibold">Turnuva Şampiyonu: {teamMap.get(champion)?.name || 'Takım'}</span>
            </div>
          )}
          <div className="flex min-w-max items-stretch gap-6">
            {matchesByRound.map((round, roundIndex) => (
              <section key={roundIndex} className="flex w-64 flex-col justify-around gap-4">
                <h3 className="text-center text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {getRoundLabel(round, roundIndex)}
                </h3>
                {round.map((match) => {
                  const byeMatch = match.roundIndex === 0 && Boolean(match.team1Id || match.team2Id);
                  const firstName = match.team1Id
                    ? teamMap.get(match.team1Id)?.name || 'Takım'
                    : byeMatch
                      ? 'BYE'
                      : 'Bekleniyor';
                  const secondName = match.team2Id
                    ? teamMap.get(match.team2Id)?.name || 'Takım'
                    : byeMatch
                      ? 'BYE'
                      : 'Bekleniyor';
                  const exportMatch = makeExportMatch(match);
                  return (
                    <article key={match.matchId} className="overflow-hidden rounded-xl border border-zinc-700 bg-[#171a22] shadow-lg">
                      <button
                        type="button"
                        onClick={() => match.team1Id && match.team2Id && openScore(match)}
                        disabled={!match.team1Id || !match.team2Id}
                        className="w-full text-left disabled:cursor-default"
                        aria-label={`${firstName} - ${secondName} skorunu gir`}
                      >
                        {[{ id: match.team1Id, name: firstName, score: match.score1 }, { id: match.team2Id, name: secondName, score: match.score2 }].map((side, index) => (
                          <div
                            key={index}
                            className={`flex items-center justify-between border-b border-zinc-800 px-3 py-2.5 last:border-0 ${
                              match.winnerId && match.winnerId === side.id
                                ? 'bg-emerald-950/50 text-emerald-200'
                                : 'text-zinc-300'
                            }`}
                          >
                            <span className={`truncate text-sm ${match.winnerId === side.id ? 'font-semibold' : ''}`}>{side.name}</span>
                            <span className="ml-3 min-w-7 text-right font-mono text-sm font-bold">{side.score ?? '-'}</span>
                          </div>
                        ))}
                      </button>
                      <div className="flex items-center justify-between border-t border-zinc-800 px-3 py-2 text-[11px] text-zinc-500">
                        <span>{match.bestOf} · {match.status === 'completed' ? 'Tamamlandı' : 'Skor bekleniyor'}</span>
                        {exportMatch && (
                          <button
                            type="button"
                            onClick={() => setExportCard({ kind: 'match', tournament, match: exportMatch })}
                            className="inline-flex items-center gap-1 text-bozok-primary hover:text-bozok-primary"
                            aria-label={`${firstName} - ${secondName} PNG Maç Sonuç Kartı oluştur`}
                            title="PNG Maç Sonuç Kartı"
                          >
                            <Download className="h-3.5 w-3.5" /> PNG
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
      )}

      {tournament.bracketRounds?.length > 0 && assignedCount < tournament.teams.length && (
        <p className="text-xs text-amber-300">Kadrodaki tüm takımlar turnuva ağacına dahil edilmemiş.</p>
      )}

      {selectedMatch && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitScore} className="w-full max-w-md space-y-4 rounded-xl border border-zinc-700 bg-[#14161d] p-5 shadow-2xl">
            <div>
              <h3 className="text-lg font-semibold text-zinc-100">Maç Skoru</h3>
              <p className="mt-1 text-sm text-zinc-400">
                {teamMap.get(selectedMatch.team1Id || '')?.name} — {teamMap.get(selectedMatch.team2Id || '')?.name}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-zinc-400">
                {teamMap.get(selectedMatch.team1Id || '')?.name}
                <input type="number" min="0" step="1" value={score1} onChange={(event) => setScore1(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-base text-white" required />
              </label>
              <label className="text-xs text-zinc-400">
                {teamMap.get(selectedMatch.team2Id || '')?.name}
                <input type="number" min="0" step="1" value={score2} onChange={(event) => setScore2(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-base text-white" required />
              </label>
            </div>
            {scoreError && <p role="alert" className="text-sm text-bozok-primary">{scoreError}</p>}
            <p className="text-xs text-zinc-500">{selectedMatch.bestOf} serisi · eşit skor kabul edilmez.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedMatch(null)} className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300">İptal</button>
              <button type="submit" className="rounded-lg bg-bozok-primary text-[#11100b] px-3 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10">Kazananı Onayla</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmReset}
        title="Turnuva Ağacını Yeniden Kur"
        message="Mevcut eşleşmeler ve skorlar silinecek. Devam etmek istiyor musunuz?"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          if (rebuildMode === 'random') drawRandom();
          else startManualPairing();
        }}
      />
      <CardExportModal card={exportCard} onClose={() => setExportCard(null)} />
    </div>
  );
};
