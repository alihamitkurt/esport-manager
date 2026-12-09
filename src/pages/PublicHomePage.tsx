import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, CalendarDays, Gamepad2, Shield, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { BrandMark } from '../components/BozokBrand';
import { Avatar, Badge, Button, Card, EmptyState } from '../components/ui';
import { PLATFORM_BRAND } from '../constants/brand';
import { DEFAULT_SETTINGS } from '../services/storage';
import { isSupabaseConfigured } from '../lib/supabase';

const publicStatusLabels: Record<string, string> = {
  draft: 'Taslak',
  planned: 'Planlandı',
  registration_open: 'Kayıt açık',
  registration_closed: 'Kayıt kapalı',
  ongoing: 'Devam ediyor',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
};
import { listPublicEvents, type PublicEvent } from '../repositories/publicEventRepository';
import { listPublicTeams, listPublicTournaments, type PublicTeam, type PublicTournament } from '../repositories/publicCommunityRepository';
import { listPublicPlayerProfiles, type PublicProfileListItem } from '../repositories/publicProfileRepository';
import {
  isPublicTournamentInDiscovery,
  isPublicTournamentListItem,
} from '../services/tournamentVisibility';

export const PublicHomePage: React.FC = () => {
  const { db, databaseReady } = useEsports();
  const [upcomingEvents, setUpcomingEvents] = useState<PublicEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(isSupabaseConfigured);
  const [eventsError, setEventsError] = useState('');
  const [publicProfiles, setPublicProfiles] = useState<PublicProfileListItem[]>([]);
  const [publicTeams, setPublicTeams] = useState<PublicTeam[]>([]);
  const [publicTournaments, setPublicTournaments] = useState<PublicTournament[]>([]);
  const [communityLoading, setCommunityLoading] = useState(isSupabaseConfigured);
  const [communityError, setCommunityError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void Promise.allSettled([
      listPublicPlayerProfiles(),
      listPublicTeams(),
      listPublicTournaments(),
    ]).then((results) => {
      if (!active) return;
      const errors: string[] = [];
      if (results[0].status === 'fulfilled') setPublicProfiles(results[0].value);
      else errors.push('oyuncular');
      if (results[1].status === 'fulfilled') setPublicTeams(results[1].value || []);
      else errors.push('takımlar');
      if (results[2].status === 'fulfilled') setPublicTournaments(results[2].value || []);
      else errors.push('turnuvalar');
      if (errors.length) setCommunityError(`Bazı topluluk verileri yüklenemedi: ${errors.join(', ')}.`);
    }).finally(() => { if (active) setCommunityLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicEvents()
      .then((items) => {
        if (active) {
          const now = Date.now();
          setUpcomingEvents(items.filter((event) => new Date(event.ends_at || event.starts_at).getTime() >= now).slice(0, 2));
        }
      })
      .catch((error: unknown) => {
        if (active) setEventsError(error instanceof Error ? error.message : 'Etkinlikler yüklenemedi.');
      })
      .finally(() => { if (active) setEventsLoading(false); });
    return () => { active = false; };
  }, []);

  const publicTournamentCount = isSupabaseConfigured
    ? publicTournaments.length
    : db.tournaments.filter(isPublicTournamentListItem).length;
  const tournaments = [...db.tournaments]
    .filter(isPublicTournamentInDiscovery)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const activePlayers = db.players.filter((player) => player.status === 'active').slice(0, 4);
  const teams = db.clubTeams.slice(0, 3);
  const featuredRemoteTournaments = publicTournaments.slice(0, 3);
  const featuredRemotePlayers = publicProfiles.slice(0, 4);
  const featuredRemoteTeams = publicTeams.slice(0, 3);
  const publicGameCount = new Set([
    ...publicTeams.map((team) => team.game_name),
    ...publicTournaments.map((tournament) => tournament.game_name),
  ].filter(Boolean)).size;
  const organizationName =
    databaseReady && db.settings.clubName.trim() !== DEFAULT_SETTINGS.clubName
      ? db.settings.clubName.trim()
      : '';
  const hasCommunityData = isSupabaseConfigured
    ? publicProfiles.length > 0 || publicTeams.length > 0 || publicTournaments.length > 0
    : db.players.length > 0 || db.clubTeams.length > 0 || publicTournamentCount > 0 || db.games.length > 0;
  const discordInviteUrl = import.meta.env.VITE_DISCORD_INVITE_URL?.trim();

  return (
    <div>
      <section className="bozok-arena relative isolate overflow-hidden border-b border-bozok-border">
        <div aria-hidden="true" className="bozok-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-36 top-8 -z-10 h-[34rem] w-[34rem] rounded-full border border-bozok-primary/20" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 top-24 -z-10 h-[24rem] w-[24rem] rounded-full border border-bozok-primary/20" />
        <div className="mx-auto grid min-h-[590px] max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-bozok-primary/40 bg-bozok-primary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-red-200">
              <span className="h-1.5 w-1.5 rounded-full bg-bozok-primary" />
              {organizationName || 'Üniversiteler ve e-spor toplulukları'}
            </div>
            <h1 className="mt-7 text-5xl font-black leading-[0.98] tracking-[-0.055em] text-bozok-text sm:text-6xl lg:text-7xl">
              E-sporda
              <br />
              <span className="text-bozok-primary">yeni bir alan.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-bozok-muted sm:text-lg">
              {PLATFORM_BRAND.description}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="bozok-button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold"
              >
                Hesap oluştur <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/tournaments"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-bozok-border bg-bozok-card/70 px-5 py-3 text-sm font-bold text-bozok-text transition hover:border-zinc-500 hover:bg-bozok-card"
              >
                Turnuvaları Keşfet <Trophy className="h-4 w-4 text-bozok-primary" />
              </Link>
            </div>
            <div className="mt-8 flex items-center gap-2 text-xs font-medium text-bozok-muted">
              <ArrowDownRight className="h-4 w-4 text-bozok-primary" />
              Üniversite e-spor toplulukları için ortak platform
            </div>
          </div>

          <div className="relative mx-auto flex aspect-square w-full max-w-[410px] items-center justify-center">
            <div className="absolute inset-5 rotate-45 rounded-[2.5rem] border border-bozok-primary/25 bg-bozok-bg/30 shadow-[0_0_100px_rgba(214,40,53,0.12)]" />
            <div className="absolute inset-14 rotate-45 rounded-[2rem] border border-white/10 bg-gradient-to-br from-bozok-card/80 to-bozok-bg/80 backdrop-blur-sm" />
            <div className="relative flex h-44 w-44 items-center justify-center rounded-[2rem] border border-bozok-primary/35 bg-bozok-bg-secondary/90 text-bozok-primary shadow-[0_0_70px_rgba(214,40,53,0.2)] sm:h-52 sm:w-52">
              <BrandMark className="h-32 w-32 sm:h-40 sm:w-40" />
            </div>
            <div className="absolute left-0 top-[22%] rounded-lg border border-bozok-border bg-bozok-bg-secondary/90 px-3 py-2 text-xs font-semibold text-bozok-text shadow-xl">
              <Gamepad2 className="mr-2 inline h-4 w-4 text-bozok-primary" />
              OYUN · TAKIM · REKABET
            </div>
            <div className="absolute bottom-[18%] right-0 rounded-lg border border-bozok-border bg-bozok-bg-secondary/90 px-3 py-2 text-xs font-semibold text-bozok-text shadow-xl">
              <Shield className="mr-2 inline h-4 w-4 text-bozok-primary" />
              {PLATFORM_BRAND.name}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <section aria-labelledby="community-stats">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">Topluluk</p>
              <h2 id="community-stats" className="mt-2 text-2xl font-black text-bozok-text">
                {organizationName ? `${organizationName} görünümü` : 'Topluluk görünümü'}
              </h2>
            </div>
            <Link to="/about" className="hidden items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text sm:inline-flex">
              Hakkımızda <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {((isSupabaseConfigured && !communityLoading) || (!isSupabaseConfigured && databaseReady)) && hasCommunityData ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Herkese Açık Oyuncu', value: isSupabaseConfigured ? publicProfiles.length : db.players.filter((player) => player.status === 'active').length, icon: <Users className="h-5 w-5" /> },
                { label: 'Yayımlanmış Takım', value: isSupabaseConfigured ? publicTeams.length : db.clubTeams.length, icon: <Shield className="h-5 w-5" /> },
                { label: 'Yayımlanmış Turnuva', value: publicTournamentCount, icon: <Trophy className="h-5 w-5" /> },
                { label: 'Aktif Oyun', value: isSupabaseConfigured ? publicGameCount : db.games.length, icon: <Gamepad2 className="h-5 w-5" /> },
              ].map((stat) => (
                <Card key={stat.label} className="p-5">
                  <div className="flex items-center justify-between text-bozok-muted">
                    <span className="text-sm font-medium">{stat.label}</span>
                    <span className="text-bozok-primary">{stat.icon}</span>
                  </div>
                  <div className="mt-4 text-3xl font-black text-bozok-text">{stat.value}</div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              title={(isSupabaseConfigured && communityLoading) || (!isSupabaseConfigured && !databaseReady) ? 'Topluluk bilgileri yükleniyor' : 'Topluluk verileri henüz yayınlanmadı'}
              description={communityError || 'Yayınlanabilir oyuncu, takım ve turnuva bilgileri erişilebilir olduğunda burada gösterilecek. Doğrulanmamış istatistik gösterilmez.'}
            />
          )}
        </section>

        <section aria-labelledby="active-tournaments">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">Rekabet</p>
              <h2 id="active-tournaments" className="mt-2 text-2xl font-black text-bozok-text">Aktif turnuvalar</h2>
            </div>
            <Link to="/tournaments" className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
              Tüm turnuvalar <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {(isSupabaseConfigured ? featuredRemoteTournaments.length : tournaments.length) ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {isSupabaseConfigured ? featuredRemoteTournaments.map((tournament) => (
                <Link
                  key={tournament.tournament_id}
                  to={`/tournaments/${encodeURIComponent(tournament.tournament_id)}`}
                  className="group rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:-translate-y-0.5 hover:border-bozok-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Trophy className="h-5 w-5" /></span>
                    <Badge>{publicStatusLabels[tournament.status] || 'Yayımlandı'}</Badge>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-bozok-text group-hover:text-red-200">{tournament.name}</h3>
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
                  <h3 className="mt-5 text-lg font-bold text-bozok-text group-hover:text-red-200">{tournament.name}</h3>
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

        <section className="grid gap-10 lg:grid-cols-2">
          <div>
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">Oyuncu kadrosu</p>
                <h2 className="mt-2 text-2xl font-black text-bozok-text">Oyuncular</h2>
              </div>
              <Link to="/players" className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
                Tümünü gör <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {(isSupabaseConfigured ? featuredRemotePlayers.length : activePlayers.length) ? (
              <div className="space-y-2">
                {isSupabaseConfigured ? featuredRemotePlayers.map((player) => (
                  <Link key={player.profile_id} to={`/players/${encodeURIComponent(player.username)}`} className="flex items-center justify-between gap-3 rounded-xl border border-bozok-border bg-bozok-card p-4 hover:border-bozok-primary/40">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={player.nickname} src={player.avatar_path || undefined} className="h-10 w-10" />
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-bozok-text">{player.nickname}</span>
                        <span className="mt-1 block truncate text-xs text-bozok-muted">@{player.username}</span>
                      </span>
                    </span>
                    <Users className="h-4 w-4 shrink-0 text-bozok-primary" />
                  </Link>
                )) : activePlayers.map((player) => (
                  <Link key={player.id} to={`/players/${player.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-bozok-border bg-bozok-card p-4 hover:border-bozok-primary/40">
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-bozok-text">{player.nickname}</span>
                      <span className="mt-1 block truncate text-xs text-bozok-muted">
                        {player.gameProfiles.map((profile) => profile.gameNameSnapshot).filter(Boolean).join(' · ') || 'Oyun profili eklenmedi'}
                      </span>
                    </span>
                    <Users className="h-4 w-4 shrink-0 text-bozok-primary" />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="Oyuncu profili bulunmuyor" description="Yayınlanabilir oyuncu profilleri eklendiğinde burada görünecek." />
            )}
          </div>

          <div>
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">Organizasyon takımları</p>
                <h2 className="mt-2 text-2xl font-black text-bozok-text">Takımlar</h2>
              </div>
              <Link to="/teams" className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
                Tümünü gör <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {(isSupabaseConfigured ? featuredRemoteTeams.length : teams.length) ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {isSupabaseConfigured ? featuredRemoteTeams.map((team) => (
                  <Link key={team.team_id} to={`/teams/${encodeURIComponent(team.team_id)}`} className="rounded-xl border border-bozok-border bg-bozok-card p-4 transition hover:border-bozok-primary/40">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-bozok-primary/30 bg-bozok-primary/10 text-bozok-primary"><Shield className="h-5 w-5" /></span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-bozok-text">{team.name}</span>
                        <span className="block truncate text-xs text-bozok-muted">{team.game_name}</span>
                      </span>
                    </div>
                  </Link>
                )) : teams.map((team) => {
                  const game = db.games.find((item) => item.id === team.gameId);
                  return (
                    <Link key={team.id} to={`/teams/${team.id}`} className="rounded-xl border border-bozok-border bg-bozok-card p-4 transition hover:border-bozok-primary/40">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-bozok-primary/30 bg-bozok-primary/10 text-bozok-primary">
                          <Shield className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-bozok-text">{team.name}</span>
                          <span className="block truncate text-xs text-bozok-muted">{game?.name || 'Oyun bilgisi yok'}</span>
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="Takım profili bulunmuyor" description="Yayınlanabilir organizasyon takımları eklendiğinde burada görünecek." />
            )}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-bozok-primary">Takvim</p>
                <h2 className="mt-1 text-xl font-black text-bozok-text">Yaklaşan etkinlikler</h2>
              </div>
            </div>
            <div className="mt-5">
              {eventsLoading ? (
                <p className="text-sm text-bozok-muted">Yaklaşan etkinlikler yükleniyor...</p>
              ) : eventsError ? (
                <EmptyState title="Etkinlikler şu anda yüklenemedi" description="Etkinlik takvimini daha sonra yeniden deneyebilirsin." />
              ) : upcomingEvents.length ? (
                <div className="space-y-3">
                  {upcomingEvents.map((event) => (
                    <article key={event.event_id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                      <p className="text-xs font-semibold text-bozok-primary">
                        {new Date(event.starts_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
                      </p>
                      <h3 className="mt-2 font-bold text-bozok-text">{event.title}</h3>
                      <p className="mt-1 text-xs text-bozok-muted">
                        {[event.location, event.university_name].filter(Boolean).join(' · ') || 'Konum açıklanmadı'}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState title="Henüz etkinlik duyurusu yok" description="Topluluk etkinlikleri yayımlandığında burada listelenecek." />
              )}
            </div>
            <Link to="/events" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
              Etkinlik sayfası <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                <Gamepad2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-bozok-primary">Duyurular</p>
                <h2 className="mt-1 text-xl font-black text-bozok-text">Son haberler</h2>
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

        <section id="discord" className="scroll-mt-24 rounded-3xl border border-bozok-primary/30 bg-gradient-to-br from-bozok-primary/15 via-bozok-card to-bozok-card p-7 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-200">Topluluğun parçası ol</p>
              <h2 className="mt-2 text-2xl font-black text-bozok-text sm:text-3xl">Bir sonraki maçta yerini al.</h2>
              <p className="mt-3 text-sm leading-6 text-bozok-muted">
                Turnuvaları keşfet, oyuncu profillerini tamamla ve topluluklarla rekabete katıl.
              </p>
            </div>
            {discordInviteUrl ? (
              <a href={discordInviteUrl} target="_blank" rel="noreferrer" className="bozok-button-primary inline-flex min-h-12 items-center gap-2 rounded-lg px-5 py-3 text-sm font-bold">
                Discord’a Katıl <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <span className="inline-flex min-h-12 items-center rounded-lg border border-bozok-border bg-bozok-bg/60 px-5 py-3 text-sm font-semibold text-bozok-muted">
                Discord davet bağlantısı henüz eklenmedi
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
