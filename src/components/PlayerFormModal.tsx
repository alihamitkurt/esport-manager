import React, { useEffect, useState } from 'react';
import { Gamepad2, Plus, Tag, Trash2, User, X } from 'lucide-react';
import { Game, Player, PlayerCustomField, PlayerGameProfile, PlayerStatus } from '../types/esports';
import { PlayerInput } from '../services/domain';

interface PlayerFormModalProps {
  isOpen: boolean;
  games: Game[];
  editingPlayer?: Player | null;
  onClose: () => void;
  onSave: (input: PlayerInput, existingId?: string) => void;
}

interface DraftGameProfile extends Omit<PlayerGameProfile, 'id' | 'division' | 'lpRrElo'> {
  localKey: string;
}

interface DraftCustomField extends Omit<PlayerCustomField, 'id'> {
  localKey: string;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({
  isOpen,
  games,
  editingPlayer,
  onClose,
  onSave,
}) => {
  const [nickname, setNickname] = useState('');
  const [realName, setRealName] = useState('');
  const [discord, setDiscord] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [status, setStatus] = useState<PlayerStatus>('active');
  const [gameProfiles, setGameProfiles] = useState<DraftGameProfile[]>([]);
  const [customFields, setCustomFields] = useState<DraftCustomField[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingPlayer) {
      setNickname(editingPlayer.nickname);
      setRealName(editingPlayer.realName || '');
      setDiscord(editingPlayer.discord || '');
      setGeneralNotes(editingPlayer.generalNotes || '');
      setStatus(editingPlayer.status);
      setGameProfiles(
        editingPlayer.gameProfiles.map((gp, idx) => ({
          localKey: gp.id || `gp_${idx}`,
          gameId: gp.gameId,
          gameNameSnapshot: gp.gameNameSnapshot,
          inGameName: gp.inGameName,
          rank: gp.rank,
          primaryRole: gp.primaryRole || '',
          secondaryRole: gp.secondaryRole || '',
          customScore: gp.customScore || '',
          notes: gp.notes || '',
        }))
      );
      setCustomFields(
        editingPlayer.customFields.map((cf, idx) => ({
          localKey: cf.id || `cf_${idx}`,
          title: cf.title,
          value: cf.value,
          note: cf.note || '',
        }))
      );
    } else {
      setNickname('');
      setRealName('');
      setDiscord('');
      setGeneralNotes('');
      setStatus('active');
      setGameProfiles([]);
      setCustomFields([]);
    }
  }, [isOpen, editingPlayer]);

  if (!isOpen) return null;

  const addEmptyGameProfile = () => {
    const defaultGame = games[0];
    setGameProfiles((prev) => [
      ...prev,
      {
        localKey: `gp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        gameId: defaultGame ? defaultGame.id : '',
        gameNameSnapshot: defaultGame ? defaultGame.name : '',
        inGameName: '',
        rank: '',
        primaryRole: '',
        secondaryRole: '',
        customScore: '',
        notes: '',
      },
    ]);
  };

  const updateGameProfile = (localKey: string, patch: Partial<DraftGameProfile>) => {
    setGameProfiles((prev) =>
      prev.map((gp) => (gp.localKey === localKey ? { ...gp, ...patch } : gp))
    );
  };

  const removeGameProfile = (localKey: string) => {
    setGameProfiles((prev) => prev.filter((gp) => gp.localKey !== localKey));
  };

  const addEmptyCustomField = () => {
    setCustomFields((prev) => [
      ...prev,
      {
        localKey: `cf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: '',
        value: '',
        note: '',
      },
    ]);
  };

  const updateCustomField = (localKey: string, patch: Partial<DraftCustomField>) => {
    setCustomFields((prev) =>
      prev.map((cf) => (cf.localKey === localKey ? { ...cf, ...patch } : cf))
    );
  };

  const removeCustomField = (localKey: string) => {
    setCustomFields((prev) => prev.filter((cf) => cf.localKey !== localKey));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      setError('Oyuncu adı / kullanıcı adı zorunludur.');
      return;
    }

    for (const gp of gameProfiles) {
      if (!gp.gameId && !gp.gameNameSnapshot.trim()) {
        setError('Eklediğiniz tüm oyun profilleri için bir oyun seçmelisiniz.');
        return;
      }
    }

    for (const cf of customFields) {
      if ((cf.title.trim() && !cf.value.trim()) || (!cf.title.trim() && cf.value.trim())) {
        setError('Özel bilgi kutularında hem başlık hem bilgi/değer girilmelidir.');
        return;
      }
    }

    onSave(
      {
        nickname: nickname.trim(),
        realName: realName.trim() || undefined,
        discord: discord.trim() || undefined,
        generalNotes: generalNotes.trim() || undefined,
        status,
        gameProfiles: gameProfiles.map(({ localKey: _k, ...rest }) => rest),
        customFields: customFields.map(({ localKey: _k, ...rest }) => rest),
      },
      editingPlayer?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-zinc-800 bg-[#14161d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                {editingPlayer ? 'Oyuncu Profilini Düzenle' : 'Yeni Oyuncu Ekle'}
              </h2>
              <p className="text-xs text-zinc-400">
                Merkezi havuz profili tüm turnuvalarda kullanılabilir.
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          {error && (
            <div className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3.5 py-2.5 text-sm text-bozok-primary">
              {error}
            </div>
          )}

          {/* GENEL BİLGİLER */}
          <section className="rounded-xl border border-zinc-800 bg-[#101218] p-4">
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-zinc-200 uppercase">
              Genel Bilgiler
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Oyuncu Adı / Nickname <span className="text-bozok-primary">*</span>
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Örn: ShadowTR"
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Gerçek Adı (İsteğe Bağlı)
                </label>
                <input
                  type="text"
                  value={realName}
                  onChange={(e) => setRealName(e.target.value)}
                  placeholder="Ad Soyad"
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Discord Kullanıcı Adı
                </label>
                <input
                  type="text"
                  value={discord}
                  onChange={(e) => setDiscord(e.target.value)}
                  placeholder="Örn: shadow#0001 veya shadowtr"
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Oyuncu Durumu
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PlayerStatus)}
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                >
                  <option value="active">Aktif</option>
                  <option value="passive">Pasif</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Genel Notlar
              </label>
              <textarea
                rows={2}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Oyuncu hakkında genel kulüp notları, uygunluk saatleri vb."
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
              />
            </div>
          </section>

          {/* OYUN PROFİLLERİ */}
          <section className="rounded-xl border border-zinc-800 bg-[#101218] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-zinc-200 uppercase">
                  <Gamepad2 className="h-4 w-4 text-bozok-primary" />
                  Oyun Profilleri ({gameProfiles.length})
                </h3>
                <p className="text-xs text-zinc-500">
                  Oyuncu birden fazla oyun oynuyorsa her oyun için bağımsız profil ekleyin.
                </p>
              </div>
              <button
                type="button"
                onClick={addEmptyGameProfile}
                disabled={games.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-1.5 text-xs font-medium text-bozok-primary hover:bg-bozok-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Oyun Profili Ekle
              </button>
            </div>

            {games.length === 0 && (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-400">
                Henüz hiç oyun tanımlanmamış. Oyun profili eklemek için önce "Oyun Yönetimi" bölümünden en az bir oyun ekleyin.
              </div>
            )}

            {games.length > 0 && gameProfiles.length === 0 && (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
                Bu oyuncu için henüz oyun profili eklenmemiş.
              </div>
            )}

            <div className="space-y-4">
              {gameProfiles.map((gp, index) => {
                const selectedGame = games.find((g) => g.id === gp.gameId);
                const rankDatalistId = `ranks_${gp.localKey}`;
                const roleDatalistId = `roles_${gp.localKey}`;

                return (
                  <div
                    key={gp.localKey}
                    className="rounded-lg border border-zinc-800 bg-[#14171f] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-300">
                        Oyun Profili #{index + 1}
                        {gp.gameNameSnapshot ? ` — ${gp.gameNameSnapshot}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeGameProfile(gp.localKey)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-bozok-primary hover:bg-bozok-primary/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Kaldır
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          Oyun <span className="text-bozok-primary">*</span>
                        </label>
                        <select
                          value={gp.gameId}
                          onChange={(e) => {
                            const g = games.find((item) => item.id === e.target.value);
                            updateGameProfile(gp.localKey, {
                              gameId: e.target.value,
                              gameNameSnapshot: g ? g.name : gp.gameNameSnapshot,
                            });
                          }}
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 focus:border-bozok-primary focus:outline-none"
                        >
                          {!selectedGame && gp.gameId && (
                            <option value={gp.gameId}>
                              {gp.gameNameSnapshot} (Silinmiş Oyun)
                            </option>
                          )}
                          {games.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          Oyun İçi Ad / Riot ID / Steam ID
                        </label>
                        <input
                          type="text"
                          value={gp.inGameName}
                          onChange={(e) =>
                            updateGameProfile(gp.localKey, { inGameName: e.target.value })
                          }
                          placeholder="Örn: Shadow#TR1"
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          Rank (Manuel Giriş)
                        </label>
                        <input
                          type="text"
                          list={rankDatalistId}
                          value={gp.rank}
                          onChange={(e) =>
                            updateGameProfile(gp.localKey, { rank: e.target.value })
                          }
                          placeholder="Örn: Yücelik"
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                        />
                        {selectedGame && selectedGame.ranks.length > 0 && (
                          <datalist id={rankDatalistId}>
                            {selectedGame.ranks.map((r) => (
                              <option key={r} value={r} />
                            ))}
                          </datalist>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          Ana Rol
                        </label>
                        <input
                          type="text"
                          list={roleDatalistId}
                          value={gp.primaryRole || ''}
                          onChange={(e) =>
                            updateGameProfile(gp.localKey, { primaryRole: e.target.value })
                          }
                          placeholder="Örn: Duelist"
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                        />
                        {selectedGame && selectedGame.roles.length > 0 && (
                          <datalist id={roleDatalistId}>
                            {selectedGame.roles.map((r) => (
                              <option key={r} value={r} />
                            ))}
                          </datalist>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          İkincil Rol
                        </label>
                        <input
                          type="text"
                          list={roleDatalistId}
                          value={gp.secondaryRole || ''}
                          onChange={(e) =>
                            updateGameProfile(gp.localKey, { secondaryRole: e.target.value })
                          }
                          placeholder="Örn: Initiator"
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-400">
                          Puan (İsteğe Bağlı)
                        </label>
                        <input
                          type="text"
                          value={gp.customScore || ''}
                          onChange={(e) =>
                            updateGameProfile(gp.localKey, { customScore: e.target.value })
                          }
                          placeholder="Örn: 8.5"
                          className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <label className="mb-1 block text-xs font-medium text-zinc-400">
                        Oyun Özelinde Not
                      </label>
                      <input
                        type="text"
                        value={gp.notes || ''}
                        onChange={(e) =>
                          updateGameProfile(gp.localKey, { notes: e.target.value })
                        }
                        placeholder="Ajan havuzu, harita bilgisi, IGL tecrübesi vb."
                        className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-2.5 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ÖZEL BİLGİ KUTULARI */}
          <section className="rounded-xl border border-zinc-800 bg-[#101218] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-zinc-200 uppercase">
                  <Tag className="h-4 w-4 text-bozok-primary" />
                  Özel Bilgi Kutuları ({customFields.length})
                </h3>
                <p className="text-xs text-zinc-500">
                  Başlıkları tamamen siz belirleyin (örn: Optimi ID, FACEIT, Challengermode).
                </p>
              </div>
              <button
                type="button"
                onClick={addEmptyCustomField}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-bozok-primary/35 hover:bg-bozok-primary/10"
              >
                <Plus className="h-3.5 w-3.5" />
                Özel Kutu Ekle
              </button>
            </div>

            {customFields.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
                Henüz özel bilgi kutusu eklenmedi. İstediğiniz kadar özel alan ekleyebilirsiniz.
              </div>
            ) : (
              <div className="space-y-3">
                {customFields.map((cf) => (
                  <div
                    key={cf.localKey}
                    className="grid grid-cols-1 gap-2.5 rounded-lg border border-zinc-800 bg-[#14171f] p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                        Başlık
                      </label>
                      <input
                        type="text"
                        value={cf.title}
                        onChange={(e) =>
                          updateCustomField(cf.localKey, { title: e.target.value })
                        }
                        placeholder="Örn: Optimi ID"
                        className="w-full rounded-md border border-zinc-700 bg-[#0b0d12] px-2.5 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                        Bilgi / Değer
                      </label>
                      <input
                        type="text"
                        value={cf.value}
                        onChange={(e) =>
                          updateCustomField(cf.localKey, { value: e.target.value })
                        }
                        placeholder="Örn: OPT-123456"
                        className="w-full rounded-md border border-zinc-700 bg-[#0b0d12] px-2.5 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                        Açıklama / Not (İsteğe Bağlı)
                      </label>
                      <input
                        type="text"
                        value={cf.note || ''}
                        onChange={(e) =>
                          updateCustomField(cf.localKey, { note: e.target.value })
                        }
                        placeholder="Turnuva hesabı vb."
                        className="w-full rounded-md border border-zinc-700 bg-[#0b0d12] px-2.5 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-bozok-primary focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => removeCustomField(cf.localKey)}
                        className="rounded-md p-2 text-bozok-primary hover:bg-bozok-primary/10"
                        title="Kutuyu Sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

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
              {editingPlayer ? 'Oyuncuyu Güncelle' : 'Oyuncuyu Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
