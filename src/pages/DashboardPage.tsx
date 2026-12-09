import React from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Gamepad2,
  Plus,
  ShieldCheck,
  Sparkles,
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

  const activePlayersCount = db.players.filter((player) => player.status === 'active').length;
  const activeTournaments = db.tournaments.filter(isActiveTournament);
  const ongoingCount = db.tournaments.filter((tournament) => tournament.status === 'ongoing');
  const rosterCount = db.tournaments.reduce((total, tournament) => total + tournament.teams.length, 0);
  const recentTournaments: Tournament[] = [...db.tournaments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const hasWorkspaceData = db.games.length > 0 || db.players.length > 0 ||
    db.tournaments.length > 0 || db.clubTeams.length > 0;

  const stats = [
    {
      label: 'Oyuncu havuzu',
      value: db.players.length,
      detail: `${activePlayersCount} aktif oyuncu`,
      icon: <Users className="h-5 w-5" />,
      action: () => onNavigate('players' as AppSection),
      tone: 'players',
    },
    {
      label: 'Turnuvalar',
      value: db.tournaments.length,
      detail: `${ongoingCount.length} devam ediyor · ${activeTournaments.length} aktif / planlı`,
      icon: <Trophy className="h-5 w-5" />,
      action: () => onNavigate('tournaments' as AppSection),
      tone: 'tournaments',
    },
    {
      label: 'Kayıtlı oyunlar',
      value: db.games.length,
      detail: 'Organizasyon oyun kataloğu',
      icon: <Gamepad2 className="h-5 w-5" />,
      action: () => onNavigate('games' as AppSection),
      tone: 'games',
    },
    {
      label: 'Kulüp takımları',
      value: db.clubTeams.length,
      detail: `${rosterCount} turnuva kadrosu oluşturulmuş`,
      icon: <ShieldCheck className="h-5 w-5" />,
      action: () => onNavigate('teams' as AppSection),
      tone: 'teams',
    },
  ];

  return (
    <div className="arena-dashboard space-y-7">
      <section className="arena-dashboard-hero">
        <div className="arena-dashboard-hero-copy">
          <div className="arena-dashboard-eyebrow"><span /> YÖNETİM MERKEZİ <span className="arena-dashboard-eyebrow-line" /></div>
          <p className="mt-5 text-sm font-medium text-white/55">{organizationName}</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.045em] text-white sm:text-4xl">
            Kontrol sende<span className="text-[#d6b65f]">.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
            {db.settings.clubSlogan || 'Oyuncularını yönet, takımlarını oluştur ve turnuva operasyonlarını tek merkezden yürüt.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button type="button" onClick={onNewTournament} className="arena-dashboard-primary">
              <Plus className="h-4 w-4" /> Turnuva oluştur
            </button>
            <button type="button" onClick={onNewPlayer} className="arena-dashboard-secondary">
              <Users className="h-4 w-4" /> Oyuncu ekle
            </button>
          </div>
        </div>
        <div className="arena-dashboard-hero-aside">
          <div className="arena-dashboard-orbit"><Trophy className="h-9 w-9" /></div>
          <div className="arena-dashboard-aside-label">ORGANİZASYON DURUMU</div>
          <div className="arena-dashboard-aside-value">{hasWorkspaceData ? 'Çalışma alanı aktif' : 'Kuruluma hazır'}</div>
          <div className="arena-dashboard-aside-note"><Activity className="h-3.5 w-3.5" /> Kayıtlı veriler anlık olarak kullanılır</div>
          <div className="arena-dashboard-aside-foot"><span>{APPLICATION_NAME}</span><span>01 / OVERVIEW</span></div>
        </div>
      </section>

      <section aria-label="Organizasyon istatistikleri" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <button key={stat.label} type="button" onClick={stat.action} className={`arena-dashboard-stat arena-dashboard-stat-${stat.tone}`}>
            <span className="arena-dashboard-stat-icon">{stat.icon}</span>
            <span className="mt-5 block text-xs font-semibold uppercase tracking-[.12em] text-zinc-500">{stat.label}</span>
            <span className="mt-1 block text-3xl font-black tracking-tight text-white">{stat.value}</span>
            <span className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>{stat.detail}</span><ArrowUpRight className="h-4 w-4 shrink-0 text-[#d6b65f]" />
            </span>
          </button>
        ))}
      </section>

      {!hasWorkspaceData && (
        <section className="arena-dashboard-onboarding">
          <div className="flex items-start gap-3">
            <span className="arena-dashboard-onboarding-icon"><Sparkles className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-white">Organizasyonunu hazırlamaya başla</h2>
              <p className="mt-1 text-sm text-zinc-400">İlk adımları tamamladığında yönetim panelin burada gerçek verilerinle dolacak.</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <button type="button" onClick={onNewGame} className="arena-dashboard-step">
              <span>01</span><strong>Oyun kataloğunu oluştur</strong><small>Valorant, CS2 ve oynadığınız diğer oyunları ekleyin.</small><ArrowRight className="h-4 w-4" />
            </button>
            <button type="button" onClick={onNewPlayer} className="arena-dashboard-step">
              <span>02</span><strong>Oyuncu havuzunu kur</strong><small>Oyuncu profillerini tek merkezde toplayın.</small><ArrowRight className="h-4 w-4" />
            </button>
            <button type="button" onClick={onNewTournament} className="arena-dashboard-step">
              <span>03</span><strong>İlk turnuvanı başlat</strong><small>Katılımcıları ve takımları organize edin.</small><ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      <section className="arena-dashboard-panel">
        <div className="arena-dashboard-section-head">
          <div>
            <div className="arena-dashboard-section-kicker"><CalendarDays className="h-3.5 w-3.5" /> ORGANİZASYON TAKİBİ</div>
            <h2 className="mt-2 text-xl font-bold text-white">Son turnuvalar</h2>
            <p className="mt-1 text-sm text-zinc-500">Oluşturduğun turnuvalara hızlıca göz at.</p>
          </div>
          <button type="button" onClick={() => onNavigate('tournaments' as AppSection)} className="arena-dashboard-view-all">
            Tüm turnuvalar <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {recentTournaments.length === 0 ? (
          <div className="arena-dashboard-empty">
            <span><Trophy className="h-5 w-5" /></span>
            <div className="font-semibold text-zinc-300">Henüz turnuva bulunmuyor</div>
            <p className="mt-1 text-sm text-zinc-500">İlk turnuvanı oluşturarak rekabeti başlatabilirsin.</p>
            <button type="button" onClick={onNewTournament} className="mt-4 arena-dashboard-primary"><Plus className="h-4 w-4" /> Turnuva oluştur</button>
          </div>
        ) : (
          <div className="arena-dashboard-tournament-list">
            {recentTournaments.map((tournament, index) => (
              <button key={tournament.id} type="button" onClick={() => onOpenTournament(tournament.id)} className="arena-dashboard-tournament-row">
                <span className="arena-dashboard-tournament-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 text-left">
                  <strong className="block truncate text-sm font-semibold text-zinc-100">{tournament.name}</strong>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                    <span className="text-[#d6b65f]">{tournament.gameSnapshot.name}</span>
                    <span>{formatDisplayDate(tournament.date)}{tournament.startTime ? ` · ${tournament.startTime}` : ''}</span>
                    <span>{tournament.participants.length} katılımcı · {tournament.teams.length} takım</span>
                  </span>
                </span>
                <TournamentStatusBadge status={tournament.status} />
                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-600" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
