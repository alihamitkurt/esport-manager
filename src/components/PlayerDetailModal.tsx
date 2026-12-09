import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Gamepad2, Tag, User, X } from 'lucide-react';
import { Player, TournamentParticipant } from '../types/esports';
import { PlayerStatusBadge } from './StatusBadge';
import { copyToClipboard } from '../services/exportService';
import { useEsports } from '../context/EsportsContext';

interface PlayerDetailModalProps {
  isOpen: boolean;
  player?: Player | null;
  participantSnapshot?: TournamentParticipant | null;
  onClose: () => void;
  onEdit?: (player: Player) => void;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  isOpen,
  player,
  participantSnapshot,
  onClose,
  onEdit,
}) => {
  const { notify } = useEsports();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    []
  );

  if (!isOpen || (!player && !participantSnapshot)) return null;

  const snap = participantSnapshot?.playerSnapshot;
  const nickname = snap ? snap.nickname : player!.nickname;
  const realName = snap ? snap.realName : player!.realName;
  const discord = snap ? snap.discord : player!.discord;
  const generalNotes = snap ? snap.generalNotes : player!.generalNotes;

  // Custom fields: in tournament view show snapshot custom fields, plus any live pool custom fields if player exists
  const customFields = snap
    ? player?.customFields?.length
      ? player.customFields
      : snap.customFields
    : player!.customFields;

  const copyValue = async (label: string, val: string, key: string) => {
    const ok = await copyToClipboard(val);
    if (ok) {
      setCopiedKey(key);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(
        () => setCopiedKey((current) => (current === key ? null : current)),
        1500
      );
    } else {
      notify(`${label} panoya kopyalanamadı.`, 'error');
    }
  };

  const renderCopyButton = (label: string, value: string, key: string) => (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void copyValue(label, value, key);
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded p-1 transition-colors ${
        copiedKey === key
          ? 'text-emerald-400'
          : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100'
      }`}
      title={copiedKey === key ? 'Kopyalandı' : `${label} kopyala`}
      aria-label={copiedKey === key ? `${label} kopyalandı` : `${label} kopyala`}
    >
      {copiedKey === key ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-800 bg-[#14161d] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary">
              <User className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-zinc-100">{nickname}</h2>
                {renderCopyButton('Oyuncu adı', nickname, 'nickname')}
                {player ? (
                  <PlayerStatusBadge status={player.status} />
                ) : (
                  <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400">
                    Arşivlenmiş Oyuncu Kaydı
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                {realName && (
                  <span className="inline-flex items-center gap-1">
                    <span>Gerçek Ad: {realName}</span>
                    {renderCopyButton('Gerçek ad', realName, 'realName')}
                  </span>
                )}
                {discord && (
                  <span className="inline-flex items-center gap-1">
                    <span>Discord: {discord}</span>
                    {renderCopyButton('Discord', discord, 'discord')}
                  </span>
                )}
              </div>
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

        <div className="mt-4 space-y-4">
          {generalNotes && (
            <div className="rounded-lg border border-zinc-800 bg-[#101218] p-3.5">
              <div className="mb-1 text-xs font-semibold text-zinc-400 uppercase">Genel Notlar</div>
              <p className="whitespace-pre-wrap text-sm text-zinc-200">{generalNotes}</p>
            </div>
          )}

          {/* Tournament snapshot game profile */}
          {snap && (
            <div className="rounded-lg border border-zinc-800 bg-[#101218] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-bozok-primary uppercase">
                  <Gamepad2 className="h-4 w-4" />
                  Turnuva Katılım Anındaki Oyun Bilgisi
                </span>
              </div>
              {snap.gameProfile ? (
                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <div className="text-[11px] text-zinc-500">Oyun</div>
                    <div className="font-medium text-zinc-100">{snap.gameProfile.gameName}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Oyun İçi Ad</div>
                    <div className="flex items-center gap-1 font-medium text-zinc-100">
                      <span>{snap.gameProfile.inGameName || '-'}</span>
                      {snap.gameProfile.inGameName &&
                        renderCopyButton(
                          `${snap.gameProfile.gameName} ID`,
                          snap.gameProfile.inGameName,
                          `snapshot-${snap.gameProfile.gameId}`
                        )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Rank</div>
                    <div className="font-medium text-zinc-100">
                      {snap.gameProfile.rank || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Ana Rol</div>
                    <div className="text-zinc-200">{snap.gameProfile.primaryRole || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">İkincil Rol</div>
                    <div className="text-zinc-200">{snap.gameProfile.secondaryRole || '-'}</div>
                  </div>
                  {snap.gameProfile.customScore && (
                    <div>
                      <div className="text-[11px] text-zinc-500">Puan</div>
                      <div className="text-zinc-200">{snap.gameProfile.customScore}</div>
                    </div>
                  )}
                  {snap.gameProfile.notes && (
                    <div className="col-span-full">
                      <div className="text-[11px] text-zinc-500">Oyun Notu</div>
                      <div className="text-xs text-zinc-300">{snap.gameProfile.notes}</div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Katılım anında bu oyun için tanımlı bir oyun profili yoktu.
                </p>
              )}
            </div>
          )}

          {/* Central Pool Game Profiles */}
          {!snap && player && (
            <div className="rounded-lg border border-zinc-800 bg-[#101218] p-3.5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300 uppercase">
                <Gamepad2 className="h-4 w-4 text-bozok-primary" />
                Oyun Profilleri ({player.gameProfiles.length})
              </div>
              {player.gameProfiles.length === 0 ? (
                <p className="text-xs text-zinc-500">Oyun profili eklenmemiş.</p>
              ) : (
                <div className="space-y-2.5">
                  {player.gameProfiles.map((gp) => (
                    <div
                      key={gp.id}
                      className="rounded-lg border border-zinc-800/80 bg-[#151821] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-100">{gp.gameNameSnapshot}</span>
                        {gp.inGameName && (
                          <span className="inline-flex items-center gap-1 rounded bg-zinc-900 px-2 py-0.5 font-mono text-xs text-zinc-300">
                            <span>{gp.inGameName}</span>
                            {renderCopyButton(
                              `${gp.gameNameSnapshot} ID`,
                              gp.inGameName,
                              `profile-${gp.id}`
                            )}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
                        {gp.rank && (
                          <span>
                            <strong className="text-zinc-500">Rank:</strong> {gp.rank}
                          </span>
                        )}
                        {gp.primaryRole && (
                          <span>
                            <strong className="text-zinc-500">Ana Rol:</strong> {gp.primaryRole}
                          </span>
                        )}
                        {gp.secondaryRole && (
                          <span>
                            <strong className="text-zinc-500">İkincil:</strong> {gp.secondaryRole}
                          </span>
                        )}
                        {gp.customScore && (
                          <span>
                            <strong className="text-zinc-500">Puan:</strong> {gp.customScore}
                          </span>
                        )}
                      </div>
                      {gp.notes && <p className="mt-1.5 text-xs text-zinc-400">{gp.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Custom Info Boxes */}
          <div className="rounded-lg border border-zinc-800 bg-[#101218] p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300 uppercase">
              <Tag className="h-4 w-4 text-bozok-primary" />
              Özel Bilgi Kutuları ({customFields.length})
            </div>
            {customFields.length === 0 ? (
              <p className="text-xs text-zinc-500">Özel bilgi kutusu eklenmemiş.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {customFields.map((cf) => (
                  <div
                    key={cf.id}
                    className="rounded-lg border border-zinc-800 bg-[#151821] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-bozok-primary">{cf.title}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 font-mono text-sm text-zinc-100">
                      <span className="break-all">{cf.value}</span>
                      {renderCopyButton(cf.title, cf.value, `custom-${cf.id}`)}
                    </div>
                    {cf.note && <p className="mt-1 text-xs text-zinc-400">{cf.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-zinc-800 pt-4">
          {player && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(player);
              }}
              className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-4 py-2 text-sm font-medium text-bozok-primary hover:bg-bozok-primary/10"
            >
              Profili Düzenle
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
