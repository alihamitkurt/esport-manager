import React from 'react';
import { ArrowLeft, ArrowRight, Gamepad2, Shield, Trophy, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { calculateStandings } from '../services/domain';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { Avatar } from '../components/ui';
import { Badge, Card, DataTable, EmptyState } from '../components/ui';
import { PLATFORM_BRAND } from '../constants/brand';
import {
  isPublicTournamentDetail,
  isPublicTournamentListItem,
} from '../services/tournamentVisibility';

const PageHeading: React.FC<{ eyebrow: string; title: string; description: string }> = ({
  eyebrow,
  title,
  description,
}) => (
  <header className="mb-8 max-w-3xl">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">{eyebrow}</p>
    <h1 className="mt-2 text-3xl font-black tracking-tight text-bozok-text sm:text-4xl">{title}</h1>
    <p className="mt-3 text-sm leading-6 text-bozok-muted sm:text-base">{description}</p>
  </header>
);

const NoPublicData: React.FC<{ title: string; description: string }> = ({ title, description }) => (
  <EmptyState title={title} description={description} />
);

export const PublicPlayersPage: React.FC = () => {
  const { db } = useEsports();
  const players = db.players.filter((player) => player.status === 'active');
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading
        eyebrow="Oyuncu kadrosu"
        title="Oyuncular"
        description="Topluluklarda yer alan oyuncuların oyun profilleri ve rekabet bilgileri."
      />
      {players.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => (
            <Link key={player.id} to={`/players/${player.id}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
              <div className="flex items-center gap-4">
                <Avatar name={player.nickname} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-bozok-text">{player.nickname}</h2>
                  <p className="mt-1 truncate text-sm text-bozok-muted">
                    {player.gameProfiles.map((profile) => profile.gameNameSnapshot).filter(Boolean).join(' · ') || 'Oyun profili eklenmedi'}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {player.gameProfiles.slice(0, 3).map((profile) => (
                  <Badge key={profile.id} tone="red">{profile.rank || profile.gameNameSnapshot}</Badge>
                ))}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <NoPublicData title="Yayınlanmış oyuncu profili bulunmuyor" description="Oyuncu profilleri herkese açık olarak yayımlandığında burada listelenecek." />
      )}
    </div>
  );
};

export const PublicPlayerDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const player = db.players.find((item) => item.id === id && item.status === 'active');

  if (!player) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <NoPublicData title="Oyuncu profili bulunamadı" description="Bu profil mevcut değil veya herkese açık olarak yayımlanmamış." />
        <Link to="/players" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Oyunculara dön
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Link to="/players" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        <ArrowLeft className="h-4 w-4" /> Oyuncular
      </Link>
      <Card className="mt-6 p-6 sm:p-9">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={player.nickname} className="h-20 w-20 rounded-2xl text-xl" />
          <div>
            <Badge tone="green">Aktif oyuncu</Badge>
            <h1 className="mt-3 text-3xl font-black text-bozok-text">{player.nickname}</h1>
            <p className="mt-1 text-sm text-bozok-muted">Topluluk oyuncu profili</p>
          </div>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {player.gameProfiles.map((profile) => (
            <div key={profile.id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-bozok-text">
                <Gamepad2 className="h-4 w-4 text-bozok-primary" /> {profile.gameNameSnapshot}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-bozok-muted">Oyun içi ad</dt>
                  <dd className="mt-1 font-medium text-bozok-text">{profile.inGameName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-bozok-muted">Rank</dt>
                  <dd className="mt-1 font-medium text-bozok-text">{profile.rank || '—'}</dd>
                </div>
                {profile.primaryRole && (
                  <div>
                    <dt className="text-xs text-bozok-muted">Rol</dt>
                    <dd className="mt-1 font-medium text-bozok-text">{profile.primaryRole}</dd>
                  </div>
                )}
              </dl>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const PublicTeamsPage: React.FC = () => {
  const { db } = useEsports();
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Takım kadroları" title="Takımlar" description="Katılımcı organizasyonların rekabetçi kadroları." />
      {db.clubTeams.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {db.clubTeams.map((team) => {
            const game = db.games.find((item) => item.id === team.gameId);
            return (
              <Link key={team.id} to={`/teams/${team.id}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Shield className="h-5 w-5" /></span>
                  {team.tag && <Badge tone="red">{team.tag}</Badge>}
                </div>
                <h2 className="mt-5 text-xl font-black text-bozok-text">{team.name}</h2>
                <p className="mt-1 text-sm text-bozok-muted">{game?.name || 'Oyun bilgisi yok'}</p>
                <div className="mt-5 flex items-center gap-4 border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                  <span>{team.playerIds.length} as oyuncu</span>
                  <span>{team.substituteIds.length} yedek</span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <NoPublicData title="Yayınlanmış takım bulunmuyor" description="Kulüp takımları herkese açık olarak yayımlandığında burada listelenecek." />
      )}
    </div>
  );
};

export const PublicTeamDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const team = db.clubTeams.find((item) => item.id === id);
  if (!team) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <NoPublicData title="Takım bulunamadı" description="Bu takım mevcut değil veya herkese açık olarak yayımlanmamış." />
        <Link to="/teams" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Takımlara dön
        </Link>
      </div>
    );
  }
  const game = db.games.find((item) => item.id === team.gameId);
  const players = [...team.playerIds, ...team.substituteIds]
    .map((playerId) => db.players.find((player) => player.id === playerId))
    .filter((player): player is NonNullable<typeof player> => Boolean(player));

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Link to="/teams" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        <ArrowLeft className="h-4 w-4" /> Takımlar
      </Link>
      <Card className="mt-6 p-6 sm:p-9">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bozok-primary/10 text-bozok-primary"><Shield className="h-7 w-7" /></span>
          <div>
            {team.tag && <Badge tone="red">{team.tag}</Badge>}
            <h1 className="mt-1 text-3xl font-black text-bozok-text">{team.name}</h1>
            <p className="mt-1 text-sm text-bozok-muted">{game?.name || 'Oyun bilgisi yok'}</p>
          </div>
        </div>
        {players.length ? (
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {players.map((player) => (
              <Link key={player.id} to={`/players/${player.id}`} className="flex items-center gap-3 rounded-xl border border-bozok-border bg-bozok-secondary p-3 hover:border-bozok-primary/40">
                <Avatar name={player.nickname} className="h-10 w-10" />
                <span className="font-semibold text-bozok-text">{player.nickname}</span>
                <span className="ml-auto text-xs text-bozok-muted">
                  {player.id === team.captainId ? 'Kaptan' : team.substituteIds.includes(player.id) ? 'Yedek' : 'As kadro'}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-bozok-muted">Bu takım için yayınlanabilir kadro bilgisi bulunmuyor.</p>
        )}
      </Card>
    </div>
  );
};

export const PublicTournamentsPage: React.FC = () => {
  const { db } = useEsports();
  const tournaments = db.tournaments
    .filter(isPublicTournamentListItem)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Rekabet takvimi" title="Turnuvalar" description="Kampüs içi turnuvalar, dış organizasyonlar ve geçmiş sonuçlar." />
      {tournaments.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tournaments.map((tournament) => (
            <Link key={tournament.id} to={`/tournaments/${tournament.id}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Trophy className="h-5 w-5" /></span>
                <TournamentStatusBadge status={tournament.status} />
              </div>
              <h2 className="mt-5 text-lg font-bold text-bozok-text">{tournament.name}</h2>
              <p className="mt-1 text-sm text-bozok-muted">{tournament.gameSnapshot.name}</p>
              <div className="mt-5 flex justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                <span>{formatDisplayDate(tournament.date)}</span>
                <span>{tournament.teams.length} takım</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <NoPublicData title="Yayınlanmış turnuva bulunmuyor" description="Turnuva duyuruları yayımlandığında tarih, oyun ve katılım bilgileri burada görünecek." />
      )}
    </div>
  );
};

export const PublicTournamentDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const tournament = db.tournaments.find((item) => item.id === id);
  if (!tournament || !isPublicTournamentDetail(tournament)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <NoPublicData title="Turnuva bulunamadı" description="Bu turnuva mevcut değil veya herkese açık olarak yayımlanmamış." />
        <Link to="/tournaments" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Turnuvalara dön
        </Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Link to="/tournaments" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        <ArrowLeft className="h-4 w-4" /> Turnuvalar
      </Link>
      <Card className="mt-6 p-6 sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-bozok-primary">{tournament.gameSnapshot.name}</p>
            <h1 className="mt-2 text-3xl font-black text-bozok-text">{tournament.name}</h1>
            <p className="mt-2 text-sm text-bozok-muted">{formatDisplayDate(tournament.date)}{tournament.startTime ? ` · ${tournament.startTime}` : ''}</p>
          </div>
          <TournamentStatusBadge status={tournament.status} />
        </div>
        {tournament.description && <p className="mt-6 max-w-3xl text-sm leading-6 text-bozok-muted">{tournament.description}</p>}
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {[
            ['Katılımcı', tournament.participants.length],
            ['Takım', tournament.teams.length],
            ['Maç', tournament.matches.length],
          ].map(([label, count]) => (
            <div key={label} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
              <div className="text-xs text-bozok-muted">{label}</div>
              <div className="mt-1 text-2xl font-black text-bozok-text">{count}</div>
            </div>
          ))}
        </div>
        {tournament.matches.length > 0 && (
          <div className="mt-8">
            <h2 className="mb-3 text-lg font-bold text-bozok-text">Fikstür ve sonuçlar</h2>
            <div className="space-y-2">
              {tournament.matches.map((match) => (
                <div key={match.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3 text-sm">
                  <span className="truncate text-right font-semibold text-bozok-text">{match.teamASnapshotName}</span>
                  <Badge>{match.scoreA ?? '—'} : {match.scoreB ?? '—'}</Badge>
                  <span className="truncate font-semibold text-bozok-text">{match.teamBSnapshotName}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export const PublicLeaderboardPage: React.FC = () => {
  const { db } = useEsports();
  const standings = db.tournaments
    .filter(
      (tournament) =>
        tournament.category === 'internal' && isPublicTournamentListItem(tournament)
    )
    .map((tournament) => ({
      tournament,
      rows: calculateStandings(tournament, db.settings).filter((row) => row.played > 0),
    }))
    .filter((entry) => entry.rows.length > 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Rekabet tablosu" title="Sıralamalar" description="Tamamlanan turnuva maçlarına göre hesaplanan takım puan tabloları." />
      {standings.length ? (
        <div className="space-y-8">
          {standings.map(({ tournament, rows }) => (
            <Card key={tournament.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bozok-border p-5">
                <div>
                  <h2 className="font-bold text-bozok-text">{tournament.name}</h2>
                  <p className="mt-1 text-xs text-bozok-muted">{tournament.gameSnapshot.name} · {formatDisplayDate(tournament.date)}</p>
                </div>
                <Link to={`/tournaments/${tournament.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
                  Turnuva <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <DataTable
                caption={`${tournament.name} takım sıralaması`}
                rows={rows}
                rowKey={(row) => row.teamId}
                columns={[
                  { id: 'rank', header: '#', render: (row) => <span className="font-mono text-bozok-muted">{rows.indexOf(row) + 1}</span> },
                  { id: 'team', header: 'Takım', render: (row) => <span className="font-bold">{row.teamName}</span> },
                  { id: 'played', header: 'O', render: (row) => row.played },
                  { id: 'record', header: 'G / B / M', render: (row) => `${row.wins} / ${row.draws} / ${row.losses}` },
                  { id: 'difference', header: 'Av', render: (row) => row.scoreDiff },
                  { id: 'points', header: 'Puan', render: (row) => <Badge tone="red">{row.points}</Badge> },
                ]}
              />
            </Card>
          ))}
        </div>
      ) : (
        <NoPublicData title="Henüz sıralama oluşturulmadı" description="Tamamlanmış maç sonuçları girildiğinde gerçek turnuva puan tabloları burada gösterilecek." />
      )}
    </div>
  );
};

export const PublicEventsPage: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
    <PageHeading eyebrow="Topluluk takvimi" title="Etkinlikler" description="Katılımcı organizasyonların kampüs buluşmaları ve e-spor etkinlikleri." />
    <NoPublicData title="Henüz etkinlik duyurusu yok" description="Etkinlik sistemi henüz yayında değil. Yeni etkinlikler duyurulduğunda bu sayfada listelenecek." />
  </div>
);

export const PublicNewsPage: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
    <PageHeading eyebrow="Topluluk haberleri" title="Haberler ve duyurular" description="Katılımcı topluluklardan güncel haberler." />
    <NoPublicData title="Henüz haber yayınlanmadı" description="Haber ve duyuru yönetimi henüz mevcut değil. İçerikler yayımlanmaya başladığında burada görünecek." />
  </div>
);

export const PublicAboutPage: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
    <PageHeading eyebrow="Hakkımızda" title={PLATFORM_BRAND.name} description={PLATFORM_BRAND.description} />
    <Card className="max-w-3xl p-6 sm:p-9">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Users className="h-6 w-6" /></div>
      <h2 className="mt-5 text-xl font-black text-bozok-text">Birlikte oynuyor, birlikte gelişiyoruz.</h2>
      <p className="mt-3 text-sm leading-7 text-bozok-muted">
        {PLATFORM_BRAND.name}, üniversitelerin ve e-spor topluluklarının oyuncu
        profillerini, takımlarını, turnuvalarını ve etkinliklerini bir araya
        getirmeyi amaçlayan bağımsız bir platformdur.
      </p>
      <Link to="/tournaments" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-bozok-text hover:text-bozok-primary">
        Turnuvaları keşfet <ArrowRight className="h-4 w-4" />
      </Link>
    </Card>
  </div>
);
