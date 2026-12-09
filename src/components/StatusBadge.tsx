import React from 'react';
import {
  MatchStatus,
  PlayerStatus,
  TOURNAMENT_STATUS_LABELS,
  TournamentStatus,
} from '../types/esports';

export const PlayerStatusBadge: React.FC<{ status: PlayerStatus }> = ({ status }) => {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/80 bg-emerald-950/70 px-2.5 py-0.5 text-xs font-medium text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
        Aktif
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-xs font-medium text-zinc-400">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
      Pasif
    </span>
  );
};

export const TournamentStatusBadge: React.FC<{ status: TournamentStatus }> = ({ status }) => {
  const styles: Record<TournamentStatus, string> = {
    draft: 'border-zinc-800 bg-zinc-900 text-zinc-400',
    planned: 'border-zinc-700 bg-zinc-800/80 text-zinc-200',
    registration_open: 'border-emerald-800/70 bg-emerald-950/60 text-emerald-200',
    registration_closed: 'border-amber-800/70 bg-amber-950/50 text-amber-200',
    ongoing: 'border-accent-500/80 bg-accent-950/80 text-accent-100 theme-live-badge',
    completed: 'border-emerald-800/60 bg-emerald-950/50 text-emerald-300',
    cancelled: 'border-rose-900/70 bg-rose-950/50 text-rose-300',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {TOURNAMENT_STATUS_LABELS[status]}
    </span>
  );
};

export const MatchStatusBadge: React.FC<{ status: MatchStatus }> = ({ status }) => {
  const config: Record<MatchStatus, { label: string; cls: string }> = {
    scheduled: {
      label: 'Planlandı',
      cls: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
    },
    live: {
      label: 'Devam Ediyor',
      cls: 'border-accent-500/80 bg-accent-950/80 text-accent-100 theme-live-badge',
    },
    completed: {
      label: 'Tamamlandı',
      cls: 'border-emerald-800/60 bg-emerald-950/50 text-emerald-300',
    },
    cancelled: {
      label: 'İptal',
      cls: 'border-zinc-800 bg-zinc-900 text-zinc-500',
    },
  };
  const item = config[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${item.cls}`}>
      {item.label}
    </span>
  );
};
