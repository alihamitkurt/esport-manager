import React, { useEffect, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { Tournament } from '../types/esports';
import { CloneTournamentOptions } from '../services/domain';
import { getTodayIsoDate } from '../utils/date';

interface CloneTournamentModalProps {
  isOpen: boolean;
  sourceTournament: Tournament | null;
  onClose: () => void;
  onClone: (sourceId: string, options: CloneTournamentOptions) => void;
}

export const CloneTournamentModal: React.FC<CloneTournamentModalProps> = ({
  isOpen,
  sourceTournament,
  onClose,
  onClone,
}) => {
  const [newName, setNewName] = useState('');
  const [newDate, setNewDate] = useState(getTodayIsoDate());
  const [newStartTime, setNewStartTime] = useState('');
  const [copyParticipants, setCopyParticipants] = useState(true);
  const [copyTeams, setCopyTeams] = useState(true);
  const [copyNotes, setCopyNotes] = useState(true);

  useEffect(() => {
    if (!isOpen || !sourceTournament) return;
    setNewName(`${sourceTournament.name} (Kopya)`);
    setNewDate(getTodayIsoDate());
    setNewStartTime(sourceTournament.startTime || '');
    setCopyParticipants(true);
    setCopyTeams(true);
    setCopyNotes(true);
  }, [isOpen, sourceTournament]);

  if (!isOpen || !sourceTournament) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onClone(sourceTournament.id, {
      newName: newName.trim(),
      newDate,
      newStartTime,
      copyParticipants,
      copyTeams: copyParticipants && copyTeams,
      copyNotes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#14161d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary">
              <Copy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Turnuvayı Kopyala</h2>
              <p className="text-xs text-zinc-400">
                "{sourceTournament.name}" üzerinden yeni turnuva oluşturun.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Yeni Turnuva Adı
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Tarih</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">Saat</label>
              <input
                type="time"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-[#0d0f14] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#101218] p-3">
            <div className="text-xs font-semibold text-zinc-300">Kopyalanacak Veriler</div>
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={copyParticipants}
                onChange={(e) => setCopyParticipants(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900 accent-bozok-primary"
              />
              Katılımcıları kopyala ({sourceTournament.participants.length} kişi)
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={copyParticipants && copyTeams}
                disabled={!copyParticipants}
                onChange={(e) => setCopyTeams(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900 accent-bozok-primary disabled:opacity-40"
              />
              Takım yapılarını kopyala ({sourceTournament.teams.length} takım)
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={copyNotes}
                onChange={(e) => setCopyNotes(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900 accent-bozok-primary"
              />
              Genel notları ve takım notlarını kopyala
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
            >
              Kopyalayarak Oluştur
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
