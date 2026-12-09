import React, { useState } from 'react';
import { Edit2, Gamepad2, Plus, Trash2 } from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import { Game } from '../types/esports';
import { ConfirmModal } from '../components/ConfirmModal';
import { GameFormModal } from '../components/GameFormModal';
import { GameInput } from '../services/domain';

export const GamesPage: React.FC = () => {
  const { db, handleAddGame, handleUpdateGame, handleDeleteGame } = useEsports();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [deletingGame, setDeletingGame] = useState<Game | null>(null);

  const handleSave = (input: GameInput, editingId?: string) => {
    if (editingId) {
      handleUpdateGame(editingId, input);
    } else {
      handleAddGame(input);
    }
  };

  return (
    <div className="arena-admin-list-page arena-games-page space-y-6">
      <div className="arena-page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Oyun Yönetimi</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kulübünüzün oynadığı oyunları, rank yapılarını, rolleri ve puan etiketlerini serbestçe yönetin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingGame(null);
            setIsFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
        >
          <Plus className="h-4 w-4" />
          Yeni Oyun Ekle
        </button>
      </div>

      {db.games.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#13151c] p-10 text-center">
          <Gamepad2 className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-3 text-base font-medium text-zinc-200">Henüz oyun eklenmemiş</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Valorant, CS2, LoL veya özel bir oyun ekleyerek oyuncu profillerini ve turnuvaları oluşturabilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingGame(null);
              setIsFormOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-bozok-primary text-[#11100b] px-4 py-2 text-sm font-medium text-white hover:bg-bozok-primary/10"
          >
            <Plus className="h-4 w-4" />
            İlk Oyunu Ekle
          </button>
        </div>
      ) : (
        <div className="arena-entity-grid grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {db.games.map((game) => {
            const playerCount = db.players.filter((p) =>
              p.gameProfiles.some((gp) => gp.gameId === game.id)
            ).length;
            const tournamentCount = db.tournaments.filter((t) => t.gameId === game.id).length;

            return (
              <div
                key={game.id}
                className="arena-entity-card flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#13151c] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold text-zinc-100">{game.name}</h3>
                        {game.shortName && (
                          <span className="rounded border border-bozok-primary/35 bg-bozok-primary/10 px-2 py-0.5 text-[11px] font-semibold text-bozok-primary">
                            {game.shortName}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-zinc-400">
                        {playerCount} oyuncu profili • {tournamentCount} turnuva
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGame(game);
                          setIsFormOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                        title="Düzenle"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingGame(game)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-bozok-primary/10 hover:text-bozok-primary"
                        title="Sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 text-xs">
                    <div className="flex flex-wrap gap-2">
                      {game.scoreLabel && (
                        <span className="rounded border border-zinc-800 bg-[#0e1015] px-2 py-1 text-zinc-300">
                          Puan Birimi: <strong className="text-zinc-100">{game.scoreLabel}</strong>
                        </span>
                      )}
                      {game.ratingLabel && (
                        <span className="rounded border border-zinc-800 bg-[#0e1015] px-2 py-1 text-zinc-300">
                          Özel Puan: <strong className="text-zinc-100">{game.ratingLabel}</strong>
                        </span>
                      )}
                    </div>

                    {game.roles.length > 0 && (
                      <div>
                        <div className="mb-1 text-[11px] font-medium text-zinc-500 uppercase">
                          Roller
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {game.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded bg-zinc-900 px-2 py-0.5 text-zinc-300"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {game.ranks.length > 0 && (
                      <div>
                        <div className="mb-1 text-[11px] font-medium text-zinc-500 uppercase">
                          Rank Yapısı
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {game.ranks.map((rk) => (
                            <span
                              key={rk}
                              className="rounded border border-zinc-800/80 bg-[#0e1015] px-2 py-0.5 text-zinc-300"
                            >
                              {rk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {game.notes && (
                      <p className="rounded-lg border border-zinc-800/60 bg-[#0e1015] p-2.5 text-zinc-400">
                        {game.notes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <GameFormModal
        isOpen={isFormOpen}
        editingGame={editingGame}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSave}
      />

      <ConfirmModal
        isOpen={Boolean(deletingGame)}
        title="Oyunu Sil"
        message={`"${deletingGame?.name}" oyununu silmek istediğinize emin misiniz? Geçmiş turnuvalardaki ve oyuncu profillerindeki oyun adı kayıtları bozulmadan korunacaktır.`}
        onCancel={() => setDeletingGame(null)}
        onConfirm={() => {
          if (deletingGame) handleDeleteGame(deletingGame.id);
          setDeletingGame(null);
        }}
      />
    </div>
  );
};
