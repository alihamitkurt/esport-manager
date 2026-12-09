import React, { useEffect, useState } from 'react';
import { ArrowRight, Gamepad2, Shield, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { BrandMark } from '../components/BozokBrand';
import { Badge, Button, Card, EmptyState } from '../components/ui';
import { PLATFORM_BRAND } from '../constants/brand';
import { DEFAULT_SETTINGS } from '../services/storage';
import { isSupabaseConfigured } from '../lib/supabase';
import { listPublicTournaments, type PublicTournament } from '../repositories/publicCommunityRepository';
import { isPublicTournamentInDiscovery } from '../services/tournamentVisibility';

const publicStatusLabels: Record<string, string> = {
  draft: 'Taslak', planned: 'Planlandı', registration_open: 'Kayıt açık',
  registration_closed: 'Kayıt kapalı', ongoing: 'Devam ediyor',
  completed: 'Tamamlandı', cancelled: 'İptal edildi',
};

export const PublicHomePage: React.FC = () => {
  const { db, databaseReady } = useEsports();
  const [publicTournaments, setPublicTournaments] = useState<PublicTournament[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicTournaments()
      .then((items) => { if (active) setPublicTournaments(items || []); })
      .catch(() => { if (active) setPublicTournaments([]); });
    return () => { active = false; };
  }, []);

  const tournaments = [...db.tournaments]
    .filter(isPublicTournamentInDiscovery)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const featuredRemoteTournaments = publicTournaments.slice(0, 3);
  const organizationName =
    databaseReady && db.settings.clubName.trim() !== DEFAULT_SETTINGS.clubName
      ? db.settings.clubName.trim()
      : '';

  return (
    <div>
      <section className="arena-hero relative isolate overflow-hidden">
        <div aria-hidden="true" className="arena-hero-grid pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="arena-hero-glow pointer-events-none absolute -right-40 -top-40 h-[42rem] w-[42rem] rounded-full" />
        <div className="relative mx-auto grid min-h-[590px] max-w-[1440px] items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:px-12 lg:py-20">
          <div className="relative z-10 max-w-3xl">
            <div className="arena-kicker">
              <span className="arena-kicker-dot" />
              {organizationName || 'ÜNİVERSİTE E-SPOR TOPLULUĞU'}
              <span className="arena-kicker-line" />
              <span className="text-bozok-muted">KEŞFET</span>
            </div>
            <h1 className="arena-display mt-8 text-[3.5rem] font-normal leading-[1.05] tracking-[-0.045em] text-white sm:text-6xl lg:text-[6.2rem]">
              <span className="arena-brand-initial">E</span>sport-<span className="arena-brand-initial">M</span>anager
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-zinc-300 sm:text-lg">
              Oyuncuları, takımları ve turnuvaları tek yerde keşfet. Profilini oluştur, takımını kur ve üniversite e-spor topluluğunun bir parçası ol.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/register" className="arena-cta-primary">
                Hemen katıl <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/tournaments" className="arena-cta-secondary">
                Turnuvaları incele <Trophy className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-11 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/10 pt-6">
              <div><span className="block text-sm font-bold text-white">Oyuncular</span><span className="mt-1 block text-xs text-zinc-500">Yeni bağlantılar kur</span></div>
              <div><span className="block text-sm font-bold text-white">Takımlar</span><span className="mt-1 block text-xs text-zinc-500">Birlikte mücadele et</span></div>
              <div><span className="block text-sm font-bold text-white">Turnuvalar</span><span className="mt-1 block text-xs text-zinc-500">Rekabete katıl</span></div>
            </div>
          </div>

          <div className="arena-showcase relative mx-auto w-full max-w-[500px]">
            <div className="arena-showcase-top">
              <span className="flex items-center gap-2"><span className="arena-live-dot" /> E-SPOR TOPLULUK MERKEZİ</span>
              <span>KEŞFET / 01</span>
            </div>
            <div className="arena-showcase-main">
              <div className="arena-showcase-watermark">PLAY</div>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#e8d28a]">KEŞFET · BAĞLAN · YARIŞ</span>
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#d2b45c]/35 bg-[#090a0d] p-1.5 shadow-[0_0_28px_rgba(210,180,92,0.16)]"><BrandMark className="h-full w-full object-contain" /></span>
                </div>
                <div className="mt-14">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">KENDİ TOPLULUĞUNU OLUŞTUR</p>
                  <h2 className="mt-3 max-w-sm text-4xl font-black leading-[1.02] tracking-[-0.055em] text-white sm:text-5xl">OYUNCU OL.<br/>TAKIM KUR.<br/><span className="text-[#d2b45c]">ZİRVEYE OYNA.</span></h2>
                </div>
                <div className="mt-12 grid grid-cols-3 gap-2">
                  <Link to="/players" className="arena-mini-tile"><Users className="h-4 w-4"/><span>OYUNCULAR</span></Link>
                  <Link to="/teams" className="arena-mini-tile"><Shield className="h-4 w-4"/><span>TAKIMLAR</span></Link>
                  <Link to="/tournaments" className="arena-mini-tile"><Trophy className="h-4 w-4"/><span>TURNUVALAR</span></Link>
                </div>
              </div>
            </div>
            <div className="arena-showcase-foot"><span>{PLATFORM_BRAND.name}</span><span>ÜNİVERSİTE E-SPOR AĞI</span></div>
            <div className="arena-index-mark">01 / 03</div>
          </div>
        </div>
      </section>
      <div className="arena-content mx-auto max-w-[1440px] space-y-16 px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <section aria-labelledby="active-tournaments" className="arena-section-featured">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">TAKVİM</p>
              <h2 id="active-tournaments" className="mt-2 text-2xl font-black text-bozok-text">Yaklaşan turnuvalar</h2>
            </div>
            <Link to="/tournaments" className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
              Bütün turnuvalar <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {(isSupabaseConfigured ? featuredRemoteTournaments.length : tournaments.length) ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {isSupabaseConfigured ? featuredRemoteTournaments.map((tournament) => (
                <Link
                  key={tournament.tournament_id}
                  to={`/tournaments/${encodeURIComponent(tournament.tournament_id)}`}
                  className="arena-tournament-card group rounded-2xl border border-bozok-border bg-bozok-card p-6 transition hover:-translate-y-1 hover:border-bozok-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Trophy className="h-5 w-5" /></span>
                    <Badge>{publicStatusLabels[tournament.status] || 'Yayımlandı'}</Badge>
                  </div>
                  <h3 className="mt-5 text-xl font-black tracking-tight text-bozok-text group-hover:text-bozok-primary">{tournament.name}</h3>
                  <p className="mt-1 text-sm text-bozok-muted">{tournament.game_name}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                    <span>{tournament.starts_at ? new Date(tournament.starts_at).toLocaleDateString('tr-TR') : 'Tarih açıklanmadı'}</span>
                    <span>{tournament.approved_entry_count}{tournament.max_entries ? ` / ${tournament.max_entries}` : ''} katılımcı</span>
                  </div>
                </Link>
              )) : tournaments.map((tournament) => (
                <Link
                  key={tournament.id}
                  to={`/tournaments/${tournament.id}`}
                  className="group rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:-translate-y-0.5 hover:border-bozok-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                      <Trophy className="h-5 w-5" />
                    </span>
                    <TournamentStatusBadge status={tournament.status} />
                  </div>
                  <h3 className="mt-5 text-xl font-black tracking-tight text-bozok-text group-hover:text-bozok-primary">{tournament.name}</h3>
                  <p className="mt-1 text-sm text-bozok-muted">{tournament.gameSnapshot.name}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                    <span>{formatDisplayDate(tournament.date)}</span>
                    <span>{tournament.teams.length} takım</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Şu anda listelenecek turnuva yok"
              description="Yeni turnuvalar yayınlandığında takvim ve katılım bilgileri bu bölümde yer alacak."
              action={<Link to="/tournaments"><Button variant="secondary">Turnuva arşivine git</Button></Link>}
            />
          )}
        </section>

        <section className="arena-section-updates">
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                <Gamepad2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-bozok-primary">Duyurular</p>
                <h2 className="mt-1 text-xl font-black text-bozok-text">Duyurular</h2>
              </div>
            </div>
            <div className="mt-5">
              <EmptyState title="Henüz haber yayınlanmadı" description="Topluluk haberleri ve duyuruları yayımlandığında burada görünecek." />
            </div>
            <Link to="/news" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
              Tüm haberler <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        </section>
      </div>
    </div>
  );
};
