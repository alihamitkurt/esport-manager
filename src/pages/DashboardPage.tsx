import React from 'react';
import {
  ArrowRight,
  Calendar,
  Gamepad2,
  Plus,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { useEsports } from '../context/EsportsContext';
import { AppSection, Tournament } from '../types/esports';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { APPLICATION_NAME } from '../constants/brand';
import { DEFAULT_SETTINGS } from '../services/storage';
import { isActiveTournament } from '../services/tournamentVisibility';

interface DashboardPageProps {
  onNavigate: (section: AppSection) => void;
  onOpenTournament: (tournamentId: string) => void;
  onNewPlayer: () => void;
  onNewTournament: () => void;
  onNewGame: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenTournament,
  onNewPlayer,
  onNewTournament,
  onNewGame,
}) => {
  const { db } = useEsports();
  const savedOrganizationName = db.settings.clubName.trim();
  const organizationName =
    savedOrganizationName && savedOrganizationName !== DEFAULT_SETTINGS.clubName
      ? savedOrganizationName
      : 'Organizasyon adı eklenmedi';

  const activePlayersCount = db.players.filter((p) => p.status === 'active').length;
  const activeTournaments = db.tournaments.filter(isActiveTournament);
  const ongoingCount = db.tournaments.filter((t) => t.status === 'ongoing').length;

  const recentTournaments: Tournament[] = [...db.tournaments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <div className="arena-dashboard space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-[-0.04em] text-white sm:text-4xl">
            {APPLICATION_NAME}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {organizationName} · {db.settings.clubSlogan || 'Organizasyon yönetim paneli'} · Oyuncu havuzu, turnuvalar ve takımlar tek ekranda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onNewGame}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#151821] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5 text-bozok-primary" />
            Oyun Ekle
          </button>
          <button
            type="button"
            onClick={onNewPlayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#151821] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5 text-rose-400" />
            Oyuncu Ekle
          </button>
          <button
            type="button"
            onClick={onNewTournament}
            className="inline-flex items-center gap-1.5 rounded-lg bg-bozok-primary px-3.5 py-2 text-xs font-medium text-white hover:bg-bozok-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Turnuva
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('players')}
          className="arena-stat-card rounded-2xl border border-zinc-800 bg-[#13151c] p-5 text-left transition-all hover:-translate-y-1 hover:border-bozok-primary/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Toplam Oyuncu</span>
            <Users className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">{db.players.length}</div>
          <div className="mt-1 text-xs text-zinc-500">{activePlayersCount} aktif oyuncu</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tournaments')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left transition-colors hover:border-bozok-primary/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Turnuvalar</span>
            <Trophy className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">{db.tournaments.length}</div>
          <div className="mt-1 text-xs text-zinc-500">
            {ongoingCount} devam ediyor • {activeTournaments.length} aktif/planlı
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="rounded-xl border border-zinc-800 bg-[#13151c] p-4 text-left transition-colors hover:border-rose-900/70"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Tanımlı Oyunlar</span>
            <Gamepad2 className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">{db.games.length}</div>
          <div className="mt-1 text-xs text-zinc-500">Esnek oyun & rank tanımları</div>
        </button>

        <div className="arena-stat-card rounded-2xl border border-zinc-800 bg-[#13151c] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Kurulu Takım Sayısı</span>
            <Shield className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-100">
            {db.tournaments.reduce((acc, t) => acc + t.teams.length, 0)}
          </div>
          <div className="mt-1 text-xs text-zinc-500">Tüm turnuvalar genelinde</div>
        </div>
      </div>

      {/* Onboarding hint if empty */}
      {db.games.length === 0 && db.players.length === 0 && db.tournaments.length === 0 && (
        <div className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-5">
          <h2 className="text-base font-semibold text-zinc-100">Başlangıç Rehberi</h2>
          <p className="mt-1 text-sm text-zinc-300">
            Kulüp yönetimine başlamak için şu 3 adımı takip edebilirsiniz:
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-zinc-800 bg-[#12141b] p-3.5">
              <div className="text-xs font-bold text-rose-400">1. ADIM</div>
              <div className="mt-1 font-medium text-zinc-100">Oyunları Tanımlayın</div>
              <p className="mt-1 text-xs text-zinc-400">
                Valorant, CS2 veya oynadığınız diğer oyunları ekleyin.
              </p>
              <button
                type="button"
                onClick={onNewGame}
                className="mt-3 text-xs font-medium text-bozok-primary hover:text-bozok-primary"
              >
                + İlk Oyunu Ekle
              </button>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#12141b] p-3.5">
              <div className="text-xs font-bold text-rose-400">2. ADIM</div>
              <div className="mt-1 font-medium text-zinc-100">Oyuncu Havuzunu Oluşturun</div>
              <p className="mt-1 text-xs text-zinc-400">
                Oyuncuları bir kez kaydedin, oyun profilleri ve özel bilgi kutuları ekleyin.
              </p>
              <button
                type="button"
                onClick={onNewPlayer}
                className="mt-3 text-xs font-medium text-rose-300 hover:text-rose-200"
              >
                + İlk Oyuncuyu Ekle
              </button>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#12141b] p-3.5">
              <div className="text-xs font-bold text-rose-400">3. ADIM</div>
              <div className="mt-1 font-medium text-zinc-100">Turnuva ve Takımları Kurun</div>
              <p className="mt-1 text-xs text-zinc-400">
                Katılımcıları seçin, sürükle-bırak ile takımları kurun, Discord çıktısı alın.
              </p>
              <button
                type="button"
                onClick={onNewTournament}
                className="mt-3 text-xs font-medium text-rose-300 hover:text-rose-200"
              >
                + Turnuva Oluştur
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent Tournaments */}
      <section className="arena-panel rounded-2xl border border-zinc-800 bg-[#13151c] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">Son Turnuvalar</h2>
          <button
            type="button"
            onClick={() => onNavigate('tournaments')}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-300 hover:text-rose-200"
          >
            Tümünü Gör <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentTournaments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-8 text-center text-sm text-zinc-500">
            Henüz turnuva oluşturulmamış.
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentTournaments.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onOpenTournament(t.id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-[#101218] px-3.5 py-3 text-left transition-colors hover:border-rose-900/70 hover:bg-[#161923]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-zinc-100">{t.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-zinc-400">
                    <span className="text-rose-300">{t.gameSnapshot.name}</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDisplayDate(t.date)}
                      {t.startTime ? ` • ${t.startTime}` : ''}
                    </span>
                    <span>
                      {t.participants.length} katılımcı • {t.teams.length} takım
                    </span>
                  </div>
                </div>
                <TournamentStatusBadge status={t.status} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
