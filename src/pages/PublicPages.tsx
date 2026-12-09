import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, BarChart3, Flag, Gamepad2, Heart, MessageCircle, Search, Send, Shield, Trash2, Trophy, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { getPublicTeam, getPublicTournament, listPublicTeams, listPublicTournaments, type PublicTeam, type PublicTeamDetail, type PublicTournament, type PublicTournamentDetail } from '../repositories/publicCommunityRepository';
import { calculateStandings } from '../services/domain';
import { formatDisplayDate } from '../utils/date';
import { TournamentStatusBadge } from '../components/StatusBadge';
import { Avatar } from '../components/ui';
import { Badge, Card, DataTable, EmptyState, LoadingState } from '../components/ui';
import { PLATFORM_BRAND } from '../constants/brand';
import { ensureMyPlayerIdentity } from '../repositories/playerTeamRepository';
import { createCommunityComment, createCommunityPost, deleteCommunityPost, listCommunityPosts, reportCommunityPost, toggleCommunityReaction, type CommunityPost } from '../repositories/communityRepository';
import { listPublicEvents, type PublicEvent } from '../repositories/publicEventRepository';
import { getPublicPlayerCareer, getPublicPlayerProfile, listPublicPlayerProfiles, listPublicPlayerRankings, type PublicPlayerCareer, type PublicPlayerRanking, type PublicProfile, type PublicProfileListItem } from '../repositories/publicProfileRepository';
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

const PublicSearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}> = ({ value, onChange, placeholder }) => (
  <label className="mb-5 flex min-h-11 max-w-xl items-center gap-3 rounded-xl border border-bozok-border bg-bozok-card px-4 text-bozok-muted focus-within:border-bozok-primary">
    <Search className="h-4 w-4 shrink-0" />
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-bozok-text outline-none placeholder:text-bozok-muted"
    />
  </label>
);

const publicTournamentStatusLabels: Record<string, string> = {
  draft: 'Taslak',
  planned: 'Planlandı',
  registration_open: 'Kayıt açık',
  registration_closed: 'Kayıt kapalı',
  ongoing: 'Devam ediyor',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
};

function formatPublicDate(value: string | null): string {
  if (!value) return 'Tarih açıklanmadı';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Tarih açıklanmadı'
    : date.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
}

function publicObjectEntries(value: unknown): Array<[string, string]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const labels: Record<string, string> = {
    first_place: '1. sıra',
    second_place: '2. sıra',
    third_place: '3. sıra',
    prize_pool: 'Ödül havuzu',
    format: 'Format',
    check_in: 'Check-in',
    rules: 'Kurallar',
    description: 'Açıklama',
  };
  return Object.entries(value as Record<string, unknown>)
    .map(([key, raw]) => {
      const valueText = typeof raw === 'string'
        ? raw.trim()
        : typeof raw === 'number' || typeof raw === 'boolean'
          ? String(raw)
          : raw == null
            ? ''
            : JSON.stringify(raw);
      return [labels[key] || key.replaceAll('_', ' '), valueText] as [string, string];
    })
    .filter(([, valueText]) => valueText.length > 0);
}

export const PublicPlayersPage: React.FC = () => {
  const { db } = useEsports();
  const players = db.players.filter((player) => player.status === 'active');
  const [profiles, setProfiles] = useState<PublicProfileListItem[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    void listPublicPlayerProfiles()
      .then((items) => { if (active) setProfiles(items); })
      .catch((error: unknown) => {
        if (active) setProfileError(error instanceof Error ? error.message : 'Oyuncu profilleri yüklenemedi.');
      })
      .finally(() => { if (active) setLoadingProfiles(false); });
    return () => { active = false; };
  }, []);

  const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
  const filteredProfiles = profiles.filter((profile) =>
    [profile.nickname, profile.username, profile.bio].some((value) =>
      value.toLocaleLowerCase('tr-TR').includes(normalizedSearch)
    )
  );
  const filteredPlayers = players.filter((player) =>
    [player.nickname, ...player.gameProfiles.map((game) => game.gameNameSnapshot)]
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading
        eyebrow="Oyuncu kadrosu"
        title="Oyuncular"
        description="Topluluklarda yer alan oyuncuların oyun profilleri ve rekabet bilgileri. Topluluğa katılan oyuncuları keşfet, oyun profillerini incele ve rekabet edeceğin kişileri bul."
      />
      {(profiles.length > 0 || players.length > 0) && (
        <PublicSearchInput value={search} onChange={setSearch} placeholder="Oyuncu, kullanıcı adı veya oyun ara..." />
      )}
      <section aria-labelledby="community-player-profiles">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="community-player-profiles" className="text-xl font-black text-bozok-text">Topluluk oyuncuları</h2>
          <Badge>{filteredProfiles.length} / {profiles.length} profil</Badge>
        </div>
        {loadingProfiles ? (
          <LoadingState label="Oyuncu profilleri yükleniyor..." />
        ) : profileError ? (
          <Card className="p-5">
            <p role="alert" className="text-sm text-red-300">{profileError}</p>
          </Card>
        ) : profiles.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((profile) => (
              <Link key={profile.profile_id} to={`/players/${encodeURIComponent(profile.username)}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
                <div className="flex items-center gap-4">
                  <Avatar name={profile.nickname} src={profile.avatar_path || undefined} />
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold text-bozok-text">{profile.nickname}</h3>
                    <p className="mt-1 truncate text-sm text-bozok-primary">@{profile.username}</p>
                  </div>
                </div>
                {profile.bio && <p className="mt-4 line-clamp-3 text-sm leading-6 text-bozok-muted">{profile.bio}</p>}
                <p className="mt-4 text-xs font-semibold text-bozok-primary">Profili görüntüle →</p>
              </Link>
            ))}
          </div>
        ) : (
          <NoPublicData title={profiles.length ? 'Aramana uygun oyuncu bulunamadı' : 'Henüz herkese açık oyuncu yok'} description={profiles.length ? 'Farklı bir oyuncu adı veya kullanıcı adı deneyebilirsin.' : 'Hesap ayarlarından profil görünürlüğünü açan oyuncular burada listelenir.'} />
        )}
      </section>

      <section className="mt-12" aria-labelledby="organization-player-roster">
        <h2 id="organization-player-roster" className="mb-4 text-xl font-black text-bozok-text">Organizasyon kadrosu</h2>
        {filteredPlayers.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPlayers.map((player) => (
              <Link key={player.id} to={`/players/${player.id}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
                <div className="flex items-center gap-4">
                  <Avatar name={player.nickname} />
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold text-bozok-text">{player.nickname}</h3>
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
          <NoPublicData title={players.length ? 'Aramana uygun organizasyon oyuncusu yok' : 'Organizasyon oyuncusu bulunmuyor'} description="Farklı bir isim veya oyun adı deneyebilirsin." />
        )}
      </section>
    </div>
  );
};

export const PublicPlayerDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const legacyPlayer = db.players.find((item) => item.id === id && item.status === 'active');
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [career, setCareer] = useState<PublicPlayerCareer | null>(null);
  const [careerLoading, setCareerLoading] = useState(!legacyPlayer);
  const [loading, setLoading] = useState(!legacyPlayer);
  const [error, setError] = useState('');

  useEffect(() => {
    if (legacyPlayer) return;
    let active = true;
    void getPublicPlayerCareer(id)
      .then((item) => { if (active) setCareer(item); })
      .catch(() => { if (active) setCareer(null); })
      .finally(() => { if (active) setCareerLoading(false); });
    return () => { active = false; };
  }, [id, legacyPlayer]);

  useEffect(() => {
    if (legacyPlayer) return;
    let active = true;
    void getPublicPlayerProfile(id)
      .then((item) => { if (active) setProfile(item); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Oyuncu profili yüklenemedi.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, legacyPlayer]);

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16"><LoadingState label="Oyuncu profili yükleniyor..." /></div>;
  }

  if (!legacyPlayer && !profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <NoPublicData title="Oyuncu profili bulunamadı" description={error || 'Bu profil mevcut değil veya herkese açık olarak yayımlanmamış.'} />
        <Link to="/players" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Oyunculara dön
        </Link>
      </div>
    );
  }

  if (legacyPlayer) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Link to="/players" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Oyuncular
        </Link>
        <Card className="mt-6 p-6 sm:p-9">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={legacyPlayer.nickname} className="h-20 w-20 rounded-2xl text-xl" />
            <div>
              <Badge tone="green">Aktif oyuncu</Badge>
              <h1 className="mt-3 text-3xl font-black text-bozok-text">{legacyPlayer.nickname}</h1>
              <p className="mt-1 text-sm text-bozok-muted">Organizasyon oyuncu profili</p>
            </div>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {legacyPlayer.gameProfiles.map((game) => (
              <div key={game.id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-bozok-text">
                  <Gamepad2 className="h-4 w-4 text-bozok-primary" /> {game.gameNameSnapshot}
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-bozok-muted">Oyun içi ad</dt><dd className="mt-1 font-medium text-bozok-text">{game.inGameName || '—'}</dd></div>
                  <div><dt className="text-xs text-bozok-muted">Rank</dt><dd className="mt-1 font-medium text-bozok-text">{game.rank || '—'}</dd></div>
                  {game.primaryRole && <div><dt className="text-xs text-bozok-muted">Rol</dt><dd className="mt-1 font-medium text-bozok-text">{game.primaryRole}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
        </Card>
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
          <Avatar name={profile!.nickname} src={profile!.avatar_path || undefined} className="h-20 w-20 rounded-2xl text-xl" />
          <div className="min-w-0">
            <Badge tone="green">Herkese açık oyuncu</Badge>
            <h1 className="mt-3 text-3xl font-black text-bozok-text">{profile!.nickname}</h1>
            <p className="mt-1 text-sm text-bozok-primary">@{profile!.username}</p>
            {profile!.full_name && <p className="mt-2 text-sm text-bozok-text">{profile!.full_name}</p>}
            {profile!.university_name && <p className="mt-1 text-sm text-bozok-muted">{profile!.university_name}</p>}
          </div>
        </div>
        {profile!.bio && <p className="mt-6 border-t border-bozok-border pt-5 text-sm leading-7 text-bozok-muted">{profile!.bio}</p>}
        <section className="mt-7 border-t border-bozok-border pt-6">
          <div className="mb-4 flex items-center gap-2"><BarChart3 className="h-5 w-5 text-bozok-primary" /><h2 className="text-lg font-bold text-bozok-text">Oyuncu kariyeri</h2></div>
          {careerLoading ? <p className="text-sm text-bozok-muted">Kariyer istatistikleri yükleniyor...</p> : career ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Maç', career.matches_played],
                  ['Galibiyet', career.wins],
                  ['Mağlubiyet', career.losses],
                  ['Turnuva', career.tournaments_played],
                ].map(([label, value]) => <div key={label} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><p className="text-xs text-bozok-muted">{label}</p><p className="mt-1 text-2xl font-black text-bozok-text">{value}</p></div>)}
              </div>
              <div className="mt-3 rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                <div className="flex items-center justify-between gap-3 text-sm"><span className="text-bozok-muted">Galibiyet oranı</span><strong className="text-bozok-primary">%{career.win_rate.toLocaleString('tr-TR')}</strong></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-bozok-bg"><div className="h-full rounded-full bg-bozok-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, career.win_rate))}%` }} /></div>
              </div>
              {career.achievements.length > 0 && <div className="mt-5"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-bozok-text"><Award className="h-4 w-4 text-bozok-primary" /> Kazanılan başarılar</h3><div className="grid gap-2 sm:grid-cols-2">{career.achievements.map((achievement) => <div key={achievement.id} className="rounded-xl border border-bozok-primary/20 bg-bozok-primary/5 p-3"><p className="text-sm font-bold text-bozok-text">{achievement.title}</p><p className="mt-1 text-xs leading-5 text-bozok-muted">{achievement.description}</p></div>)}</div></div>}
              {career.matches_played === 0 && <p className="mt-3 text-xs text-bozok-muted">Henüz tamamlanmış ve onaylanmış bireysel turnuva maçı bulunmuyor.</p>}
            </>
          ) : <p className="text-sm text-bozok-muted">Kariyer istatistikleri şu anda görüntülenemiyor.</p>}
        </section>
        {profile!.game_accounts.length > 0 && (
          <section className="mt-7">
            <h2 className="mb-3 text-lg font-bold text-bozok-text">Oyun hesapları</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {profile!.game_accounts.map((game, index) => (
                <div key={`${game.game}-${index}`} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                  <h3 className="font-bold text-bozok-text">{game.game}</h3>
                  <p className="mt-1 text-sm text-bozok-muted">{game.in_game_name}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {game.rank && <Badge>{game.rank}</Badge>}
                    {game.division && <Badge>{game.division}</Badge>}
                    {game.primary_role && <Badge>{game.primary_role}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {profile!.social_links.length > 0 && (
          <section className="mt-7 border-t border-bozok-border pt-6">
            <h2 className="mb-3 text-lg font-bold text-bozok-text">Sosyal bağlantılar</h2>
            <div className="flex flex-wrap gap-2">
              {profile!.social_links.map((link, index) => (
                <a key={`${link.platform}-${index}`} href={link.url} target="_blank" rel="noreferrer" className="rounded-lg border border-bozok-border px-3 py-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
                  {link.platform} ↗
                </a>
              ))}
            </div>
          </section>
        )}
      </Card>
    </div>
  );
};

export const PublicTeamsPage: React.FC = () => {
  const { db } = useEsports();
  const [remoteTeams, setRemoteTeams] = useState<PublicTeam[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicTeams()
      .then((items) => { if (active) setRemoteTeams(items || []); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Takımlar yüklenemedi.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const legacyTeams = isSupabaseConfigured ? [] : db.clubTeams;
  const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
  const filteredRemoteTeams = remoteTeams.filter((team) =>
    [team.name, team.tag || '', team.game_name, team.university_name || '', team.description]
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
  );
  const filteredLegacyTeams = legacyTeams.filter((team) => {
    const game = db.games.find((item) => item.id === team.gameId);
    return [team.name, team.tag || '', game?.name || '']
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch));
  });
  const hasTeams = isSupabaseConfigured ? remoteTeams.length > 0 : legacyTeams.length > 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Takım kadroları" title="Takımlar" description="Toplulukta yayımlanan rekabetçi kadroları keşfet." />
      {loading ? <LoadingState label="Takımlar yükleniyor..." /> : error ? (
        <Card className="p-5"><p role="alert" className="text-sm text-red-300">{error}</p></Card>
      ) : hasTeams ? (
        <>
        <PublicSearchInput value={search} onChange={setSearch} placeholder="Takım, etiket, oyun veya üniversite ara..." />
        {(isSupabaseConfigured ? filteredRemoteTeams.length : filteredLegacyTeams.length) === 0 ? (
          <NoPublicData title="Aramana uygun takım bulunamadı" description="Takım adını, oyun adını veya üniversite bilgisini değiştirerek tekrar dene." />
        ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {isSupabaseConfigured ? filteredRemoteTeams.map((team) => (
            <Link key={team.team_id} to={`/teams/${encodeURIComponent(team.team_id)}`} className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary"><Shield className="h-5 w-5" /></span>
                {team.tag && <Badge tone="red">{team.tag}</Badge>}
              </div>
              <h2 className="mt-5 text-xl font-black text-bozok-text">{team.name}</h2>
              <p className="mt-1 text-sm text-bozok-muted">{team.game_name}{team.university_name ? ` · ${team.university_name}` : ''}</p>
              <p className="mt-4 line-clamp-2 text-sm text-bozok-muted">{team.description || 'Takım açıklaması eklenmedi.'}</p>
            </Link>
          )) : filteredLegacyTeams.map((team) => {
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
                  <span>{team.playerIds.length} as oyuncu</span><span>{team.substituteIds.length} yedek</span>
                </div>
              </Link>
            );
          })}
        </div>
        )}
        </>
      ) : (
        <NoPublicData title="Yayınlanmış takım bulunmuyor" description="Takımlar, görünürlükleri herkese açık ve durumları yayımlanmış olduğunda burada listelenir." />
      )}
    </div>
  );
};

export const PublicTeamDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const [team, setTeam] = useState<PublicTeamDetail | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void getPublicTeam(id)
      .then((item) => { if (active) setTeam(item); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Takım yüklenemedi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const legacyTeam = isSupabaseConfigured ? null : db.clubTeams.find((item) => item.id === id);
  if (loading) return <div className="mx-auto max-w-4xl px-4 py-16"><LoadingState label="Takım profili yükleniyor..." /></div>;
  if (isSupabaseConfigured && error) return <div className="mx-auto max-w-4xl px-4 py-16"><NoPublicData title="Takım yüklenemedi" description={error} /></div>;

  if (isSupabaseConfigured) {
    if (!team) return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <NoPublicData title="Takım bulunamadı" description="Bu takım mevcut değil veya herkese açık olarak yayımlanmamış." />
        <Link to="/teams" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Takımlara dön</Link>
      </div>
    );
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Link to="/teams" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Takımlar</Link>
        <Card className="mt-6 p-6 sm:p-9">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bozok-primary/10 text-bozok-primary"><Shield className="h-7 w-7" /></span>
            <div>{team.tag && <Badge tone="red">{team.tag}</Badge>}<h1 className="mt-1 text-3xl font-black text-bozok-text">{team.name}</h1><p className="mt-1 text-sm text-bozok-muted">{team.game_name}{team.university_name ? ` · ${team.university_name}` : ''}</p></div>
          </div>
          {team.description && <p className="mt-6 border-t border-bozok-border pt-5 text-sm leading-7 text-bozok-muted">{team.description}</p>}
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><p className="text-xs text-bozok-muted">Aktif takım üyesi</p><p className="mt-1 text-2xl font-black text-bozok-text">{team.active_member_count}</p></div>
            <div className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><p className="text-xs text-bozok-muted">Oyun</p><p className="mt-1 text-lg font-bold text-bozok-text">{team.game_name}</p></div>
          </div>
        </Card>
      </div>
    );
  }

  const game = db.games.find((item) => item.id === legacyTeam?.gameId);
  const players = legacyTeam ? [...legacyTeam.playerIds, ...legacyTeam.substituteIds].map((playerId) => db.players.find((player) => player.id === playerId)).filter((player): player is NonNullable<typeof player> => Boolean(player)) : [];
  if (!legacyTeam) return <div className="mx-auto max-w-4xl px-4 py-16"><NoPublicData title="Takım bulunamadı" description="Bu takım mevcut değil veya yayımlanmamış." /><Link to="/teams" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Takımlara dön</Link></div>;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Link to="/teams" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Takımlar</Link>
      <Card className="mt-6 p-6 sm:p-9">
        <div className="flex items-center gap-4"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bozok-primary/10 text-bozok-primary"><Shield className="h-7 w-7" /></span><div>{legacyTeam.tag && <Badge tone="red">{legacyTeam.tag}</Badge>}<h1 className="mt-1 text-3xl font-black text-bozok-text">{legacyTeam.name}</h1><p className="mt-1 text-sm text-bozok-muted">{game?.name || 'Oyun bilgisi yok'}</p></div></div>
        {players.length ? <div className="mt-8 grid gap-3 sm:grid-cols-2">{players.map((player) => <Link key={player.id} to={`/players/${player.id}`} className="flex items-center gap-3 rounded-xl border border-bozok-border bg-bozok-secondary p-3 hover:border-bozok-primary/40"><Avatar name={player.nickname} className="h-10 w-10" /><span className="font-semibold text-bozok-text">{player.nickname}</span><span className="ml-auto text-xs text-bozok-muted">{player.id === legacyTeam.captainId ? 'Kaptan' : legacyTeam.substituteIds.includes(player.id) ? 'Yedek' : 'As kadro'}</span></Link>)}</div> : <p className="mt-8 text-sm text-bozok-muted">Bu takım için yayınlanabilir kadro bilgisi bulunmuyor.</p>}
      </Card>
    </div>
  );
};

export const PublicTournamentsPage: React.FC = () => {
  const { db } = useEsports();
  const [remoteTournaments, setRemoteTournaments] = useState<PublicTournament[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicTournaments()
      .then((items) => { if (active) setRemoteTournaments(items || []); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Turnuvalar yüklenemedi.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const legacyTournaments = isSupabaseConfigured
    ? []
    : db.tournaments.filter(isPublicTournamentListItem).sort((a, b) => b.date.localeCompare(a.date));
  const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
  const filteredRemoteTournaments = remoteTournaments.filter((tournament) =>
    [tournament.name, tournament.game_name, tournament.university_name || '', tournament.description]
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
  );
  const filteredLegacyTournaments = legacyTournaments.filter((tournament) =>
    [tournament.name, tournament.gameSnapshot.name, tournament.description || '']
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
  );
  const hasTournaments = isSupabaseConfigured
    ? remoteTournaments.length > 0
    : legacyTournaments.length > 0;
  const hasFilteredTournaments = isSupabaseConfigured
    ? filteredRemoteTournaments.length > 0
    : filteredLegacyTournaments.length > 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading
        eyebrow="Rekabet takvimi"
        title="Turnuvalar"
        description="Kampüs içi turnuvaları, katılım durumlarını ve yaklaşan rekabet takvimini keşfet."
      />
      {loading ? (
        <LoadingState label="Turnuvalar yükleniyor..." />
      ) : error ? (
        <Card className="p-5"><p role="alert" className="text-sm text-red-300">{error}</p></Card>
      ) : hasTournaments ? (
        <>
          <PublicSearchInput
            value={search}
            onChange={setSearch}
            placeholder="Turnuva, oyun veya üniversite ara..."
          />
          {!hasFilteredTournaments ? (
            <NoPublicData
              title="Aramana uygun turnuva bulunamadı"
              description="Turnuva adını, oyun adını veya üniversite bilgisini değiştirerek tekrar dene."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {isSupabaseConfigured ? filteredRemoteTournaments.map((tournament) => (
                <Link
                  key={tournament.tournament_id}
                  to={`/tournaments/${encodeURIComponent(tournament.tournament_id)}`}
                  className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                      <Trophy className="h-5 w-5" />
                    </span>
                    <Badge>{publicTournamentStatusLabels[tournament.status] || 'Durum bilgisi'}</Badge>
                  </div>
                  <h2 className="mt-5 text-lg font-bold text-bozok-text">{tournament.name}</h2>
                  <p className="mt-1 text-sm text-bozok-muted">
                    {tournament.game_name}{tournament.university_name ? ` · ${tournament.university_name}` : ''}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-bozok-muted">
                    {tournament.description || 'Turnuva açıklaması henüz eklenmedi.'}
                  </p>
                  <div className="mt-5 flex justify-between border-t border-bozok-border pt-4 text-xs text-bozok-muted">
                    <span>{formatPublicDate(tournament.starts_at)}</span>
                    <span>{tournament.approved_entry_count}{tournament.max_entries ? ` / ${tournament.max_entries}` : ''} katılımcı</span>
                  </div>
                </Link>
              )) : filteredLegacyTournaments.map((tournament) => (
                <Link
                  key={tournament.id}
                  to={`/tournaments/${tournament.id}`}
                  className="rounded-2xl border border-bozok-border bg-bozok-card p-5 transition hover:border-bozok-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bozok-primary/10 text-bozok-primary">
                      <Trophy className="h-5 w-5" />
                    </span>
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
          )}
        </>
      ) : (
        <NoPublicData
          title="Yayınlanmış turnuva bulunmuyor"
          description="Turnuvalar, herkese açık olarak yayımlandığında burada görünür."
        />
      )}
    </div>
  );
};

export const PublicTournamentDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const { db } = useEsports();
  const [tournament, setTournament] = useState<PublicTournamentDetail | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void getPublicTournament(id)
      .then((item) => { if (active) setTournament(item); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Turnuva yüklenemedi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-16"><LoadingState label="Turnuva yükleniyor..." /></div>;
  if (isSupabaseConfigured && error) return <div className="mx-auto max-w-4xl px-4 py-16"><NoPublicData title="Turnuva yüklenemedi" description={error} /></div>;

  if (isSupabaseConfigured) {
    if (!tournament) return <div className="mx-auto max-w-4xl px-4 py-16"><NoPublicData title="Turnuva bulunamadı" description="Bu turnuva mevcut değil veya herkese açık olarak yayımlanmamış." /><Link to="/tournaments" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Turnuvalara dön</Link></div>;
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Link to="/tournaments" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Turnuvalar</Link>
        <Card className="mt-6 p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-bold text-bozok-primary">{tournament.game_name}</p><h1 className="mt-2 text-3xl font-black text-bozok-text">{tournament.name}</h1><p className="mt-2 text-sm text-bozok-muted">{formatPublicDate(tournament.starts_at)}{tournament.ends_at ? ` – ${formatPublicDate(tournament.ends_at)}` : ''}</p>{tournament.university_name && <p className="mt-1 text-sm text-bozok-muted">{tournament.university_name}</p>}</div><Badge>{publicTournamentStatusLabels[tournament.status] || 'Durum bilgisi'}</Badge></div>
          {tournament.description && <p className="mt-6 max-w-3xl text-sm leading-6 text-bozok-muted">{tournament.description}</p>}
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><div className="text-xs text-bozok-muted">Onaylı katılımcı</div><div className="mt-1 text-2xl font-black text-bozok-text">{tournament.approved_entry_count}</div></div>
            <div className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><div className="text-xs text-bozok-muted">Katılım türü</div><div className="mt-1 text-lg font-bold text-bozok-text">{tournament.participation_mode === 'individual' ? 'Bireysel' : 'Takım'}</div></div>
            <div className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><div className="text-xs text-bozok-muted">Son başvuru</div><div className="mt-1 text-sm font-bold text-bozok-text">{tournament.registration_deadline ? new Date(tournament.registration_deadline).toLocaleString('tr-TR') : 'Açıklanmadı'}</div></div>
          </div>
          {tournament.max_entries && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-bozok-muted">
                <span>Katılımcı kapasitesi</span>
                <span>{tournament.approved_entry_count} / {tournament.max_entries}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-bozok-bg">
                <div
                  className="h-full rounded-full bg-bozok-primary transition-all"
                  style={{ width: `${Math.min(100, (tournament.approved_entry_count / tournament.max_entries) * 100)}%` }}
                />
              </div>
            </div>
          )}
          {tournament.scope && (
            <p className="mt-4 text-xs text-bozok-muted">
              Kapsam: {tournament.scope === 'platform' ? 'Platform geneli' : 'Üniversite turnuvası'}
            </p>
          )}
          {(publicObjectEntries(tournament.prize).length > 0 || publicObjectEntries(tournament.rules).length > 0) && (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {publicObjectEntries(tournament.prize).length > 0 && (
                <section className="rounded-xl border border-bozok-border bg-bozok-secondary p-5">
                  <h2 className="text-base font-bold text-bozok-text">Ödüller</h2>
                  <dl className="mt-4 space-y-3">
                    {publicObjectEntries(tournament.prize).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs capitalize text-bozok-muted">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap text-sm font-medium text-bozok-text">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              {publicObjectEntries(tournament.rules).length > 0 && (
                <section className="rounded-xl border border-bozok-border bg-bozok-secondary p-5">
                  <h2 className="text-base font-bold text-bozok-text">Kurallar ve format</h2>
                  <dl className="mt-4 space-y-3">
                    {publicObjectEntries(tournament.rules).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs capitalize text-bozok-muted">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-bozok-text">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </div>
          )}
          {tournament.competition.teams.length > 0 && (
            <section className="mt-8 border-t border-bozok-border pt-7">
              <h2 className="text-lg font-bold text-bozok-text">Turnuva takımları</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tournament.competition.teams.map((team) => (
                  <div key={team.id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                    <div className="font-bold text-bozok-text">{team.name}</div>
                    <p className="mt-1 text-xs text-bozok-muted">{team.roster_count} kadro üyesi</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {tournament.competition.fixtures.length > 0 && (
            <section className="mt-8 border-t border-bozok-border pt-7">
              <h2 className="text-lg font-bold text-bozok-text">Fikstür ve sonuçlar</h2>
              <div className="mt-4 space-y-2">
                {tournament.competition.fixtures.map((match) => (
                  <div key={match.id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-bozok-muted">
                      <span>{match.round_label || 'Karşılaşma'}</span>
                      <span>{match.scheduled_at ? new Date(match.scheduled_at).toLocaleString('tr-TR') : 'Tarih açıklanmadı'}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <span className="truncate text-right text-sm font-semibold text-bozok-text">{match.team_a_name}</span>
                      <Badge>{match.score_a ?? '—'} : {match.score_b ?? '—'}</Badge>
                      <span className="truncate text-sm font-semibold text-bozok-text">{match.team_b_name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {tournament.competition.bracket.length > 0 && (
            <section className="mt-8 border-t border-bozok-border pt-7">
              <h2 className="text-lg font-bold text-bozok-text">Turnuva ağacı</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {tournament.competition.bracket.map((match) => (
                  <div key={match.match_id} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-bozok-muted">
                      <span>Tur {match.round_index + 1} · Maç {match.match_order + 1}</span>
                      <span>{match.best_of}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <span className="truncate text-right text-sm font-semibold text-bozok-text">{match.team_a_name}</span>
                      <Badge>{match.score_a ?? '—'} : {match.score_b ?? '—'}</Badge>
                      <span className="truncate text-sm font-semibold text-bozok-text">{match.team_b_name}</span>
                    </div>
                    {match.winner_team_name && <p className="mt-2 text-xs font-semibold text-emerald-500">Kazanan: {match.winner_team_name}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
          {tournament.competition.external_results.length > 0 && (
            <section className="mt-8 border-t border-bozok-border pt-7">
              <h2 className="text-lg font-bold text-bozok-text">Dış turnuva dereceleri</h2>
              <div className="mt-4 space-y-2">
                {tournament.competition.external_results.map((result, index) => (
                  <div key={`${result.team_name}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3">
                    <span className="font-semibold text-bozok-text">{result.team_name}</span>
                    <Badge>{result.placement}</Badge>
                  </div>
                ))}
              </div>
            </section>
          )}
        </Card>
      </div>
    );
  }

  const legacyTournament = db.tournaments.find((item) => item.id === id);
  if (!legacyTournament || !isPublicTournamentDetail(legacyTournament)) return <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6"><NoPublicData title="Turnuva bulunamadı" description="Bu turnuva mevcut değil veya herkese açık olarak yayımlanmamış." /><Link to="/tournaments" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Turnuvalara dön</Link></div>;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <Link to="/tournaments" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text"><ArrowLeft className="h-4 w-4" /> Turnuvalar</Link>
      <Card className="mt-6 p-6 sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-bold text-bozok-primary">{legacyTournament.gameSnapshot.name}</p><h1 className="mt-2 text-3xl font-black text-bozok-text">{legacyTournament.name}</h1><p className="mt-2 text-sm text-bozok-muted">{formatDisplayDate(legacyTournament.date)}{legacyTournament.startTime ? ` · ${legacyTournament.startTime}` : ''}</p></div><TournamentStatusBadge status={legacyTournament.status} /></div>
        {legacyTournament.description && <p className="mt-6 max-w-3xl text-sm leading-6 text-bozok-muted">{legacyTournament.description}</p>}
        <div className="mt-7 grid gap-3 sm:grid-cols-3">{[['Katılımcı', legacyTournament.participants.length], ['Takım', legacyTournament.teams.length], ['Maç', legacyTournament.matches.length]].map(([label, count]) => <div key={label} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4"><div className="text-xs text-bozok-muted">{label}</div><div className="mt-1 text-2xl font-black text-bozok-text">{count}</div></div>)}</div>
        {legacyTournament.matches.length > 0 && <div className="mt-8"><h2 className="mb-3 text-lg font-bold text-bozok-text">Fikstür ve sonuçlar</h2><div className="space-y-2">{legacyTournament.matches.map((match) => <div key={match.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3 text-sm"><span className="truncate text-right font-semibold text-bozok-text">{match.teamASnapshotName}</span><Badge>{match.scoreA ?? '—'} : {match.scoreB ?? '—'}</Badge><span className="truncate font-semibold text-bozok-text">{match.teamBSnapshotName}</span></div>)}</div></div>}
      </Card>
    </div>
  );
};

type GlobalTeamStanding = {
  key: string;
  teamName: string;
  gameName: string;
  universityName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  scoreDiff: number;
  points: number;
};

export const PublicLeaderboardPage: React.FC = () => {
  const { db } = useEsports();
  const [globalStandings, setGlobalStandings] = useState<GlobalTeamStanding[]>([]);
  const [globalLoading, setGlobalLoading] = useState(isSupabaseConfigured);
  const [globalError, setGlobalError] = useState('');
  const [playerRankings, setPlayerRankings] = useState<PublicPlayerRanking[]>([]);
  const [playerRankingsLoading, setPlayerRankingsLoading] = useState(isSupabaseConfigured);
  const [playerRankingsError, setPlayerRankingsError] = useState('');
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

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicPlayerRankings()
      .then((items) => { if (active) setPlayerRankings(items); })
      .catch((cause: unknown) => { if (active) setPlayerRankingsError(cause instanceof Error ? cause.message : 'Oyuncu sıralaması yüklenemedi.'); })
      .finally(() => { if (active) setPlayerRankingsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicTournaments()
      .then(async (tournaments) => {
        const details = await Promise.all((tournaments || []).map((tournament) => getPublicTournament(tournament.tournament_id)));
        const totals = new Map<string, GlobalTeamStanding>();
        for (const detail of details) {
          if (!detail) continue;
          const matches = [
            ...detail.competition.bracket.map((match) => ({
              teamA: match.team_a_name,
              teamB: match.team_b_name,
              scoreA: match.score_a,
              scoreB: match.score_b,
              winner: match.winner_team_name,
              status: match.status,
            })),
            ...detail.competition.fixtures.map((match) => ({
              teamA: match.team_a_name,
              teamB: match.team_b_name,
              scoreA: match.score_a,
              scoreB: match.score_b,
              winner: null as string | null,
              status: match.status,
            })),
          ];
          for (const match of matches) {
            if (match.status !== 'completed' || match.scoreA === null || match.scoreB === null) continue;
            if (!match.teamA || !match.teamB || match.teamA === 'Bekleniyor' || match.teamB === 'Bekleniyor') continue;
            const identity = (teamName: string) => `${detail.game_name}::${detail.university_name || 'Genel'}::${teamName.toLocaleLowerCase('tr-TR')}`;
            const ensure = (teamName: string) => {
              const key = identity(teamName);
              if (!totals.has(key)) totals.set(key, {
                key, teamName, gameName: detail.game_name, universityName: detail.university_name || 'Genel',
                played: 0, wins: 0, draws: 0, losses: 0, scoreDiff: 0, points: 0,
              });
              return totals.get(key)!;
            };
            const teamA = ensure(match.teamA);
            const teamB = ensure(match.teamB);
            teamA.played += 1;
            teamB.played += 1;
            teamA.scoreDiff += match.scoreA - match.scoreB;
            teamB.scoreDiff += match.scoreB - match.scoreA;
            const winner = match.winner || (match.scoreA > match.scoreB ? match.teamA : match.scoreB > match.scoreA ? match.teamB : null);
            if (winner === match.teamA) {
              teamA.wins += 1; teamA.points += 3; teamB.losses += 1;
            } else if (winner === match.teamB) {
              teamB.wins += 1; teamB.points += 3; teamA.losses += 1;
            } else {
              teamA.draws += 1; teamB.draws += 1; teamA.points += 1; teamB.points += 1;
            }
          }
        }
        const rows = [...totals.values()].sort((a, b) => b.points - a.points || b.scoreDiff - a.scoreDiff || b.wins - a.wins || a.teamName.localeCompare(b.teamName, 'tr'));
        if (active) setGlobalStandings(rows);
      })
      .catch((cause: unknown) => {
        if (active) setGlobalError(cause instanceof Error ? cause.message : 'Genel sıralama yüklenemedi.');
      })
      .finally(() => { if (active) setGlobalLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Rekabet tablosu" title="Sıralamalar" description="Onaylanmış maç sonuçlarından hesaplanan takım ve turnuva sıralamaları." />
      {isSupabaseConfigured && (
        <Card className="mb-8 overflow-hidden">
          <div className="border-b border-bozok-border p-5">
            <h2 className="font-bold text-bozok-text">Genel takım sıralaması</h2>
            <p className="mt-1 text-xs text-bozok-muted">Açık turnuvalardaki tamamlanmış maçlar · Galibiyet 3, beraberlik 1 puan</p>
          </div>
          {globalLoading ? <div className="p-5"><LoadingState label="Genel sıralama hesaplanıyor..." /></div> : globalError ? <p role="alert" className="p-5 text-sm text-rose-300">{globalError}</p> : globalStandings.length ? (
            <DataTable
              caption="Genel takım sıralaması"
              rows={globalStandings}
              rowKey={(row) => row.key}
              columns={[
                { id: 'rank', header: '#', render: (row) => <span className="font-mono text-bozok-muted">{globalStandings.indexOf(row) + 1}</span> },
                { id: 'team', header: 'Takım', render: (row) => <span className="font-bold text-bozok-text">{row.teamName}</span> },
                { id: 'game', header: 'Oyun / Üniversite', render: (row) => <span className="text-xs text-bozok-muted">{row.gameName} · {row.universityName}</span> },
                { id: 'played', header: 'O', render: (row) => row.played },
                { id: 'record', header: 'G / B / M', render: (row) => `${row.wins} / ${row.draws} / ${row.losses}` },
                { id: 'difference', header: 'Av', render: (row) => row.scoreDiff },
                { id: 'points', header: 'Puan', render: (row) => <Badge tone="red">{row.points}</Badge> },
              ]}
            />
          ) : <NoPublicData title="Henüz genel sıralama yok" description="Açık turnuvalarda maçlar tamamlanıp sonuçlar onaylandığında takımlar burada sıralanacak." />}
        </Card>
      )}
      {isSupabaseConfigured && (
        <Card className="mb-8 overflow-hidden">
          <div className="border-b border-bozok-border p-5">
            <h2 className="font-bold text-bozok-text">Oyuncu sıralaması</h2>
            <p className="mt-1 text-xs text-bozok-muted">Bireysel açık turnuvalardaki onaylanmış maç sonuçlarına göre</p>
          </div>
          {playerRankingsLoading ? <div className="p-5"><LoadingState label="Oyuncu sıralaması yükleniyor..." /></div> : playerRankingsError ? <p role="alert" className="p-5 text-sm text-rose-300">{playerRankingsError}</p> : playerRankings.length ? (
            <DataTable
              caption="Oyuncu sıralaması"
              rows={playerRankings}
              rowKey={(row) => row.profile_id}
              columns={[
                { id: 'rank', header: '#', render: (row) => <span className="font-mono text-bozok-muted">{playerRankings.indexOf(row) + 1}</span> },
                { id: 'player', header: 'Oyuncu', render: (row) => <Link to={`/players/${encodeURIComponent(row.username)}`} className="font-bold text-bozok-text hover:text-bozok-primary">{row.nickname}</Link> },
                { id: 'played', header: 'Maç', render: (row) => row.matches_played },
                { id: 'wins', header: 'Galibiyet', render: (row) => row.wins },
                { id: 'losses', header: 'Mağlubiyet', render: (row) => row.losses },
                { id: 'rate', header: 'Galibiyet %', render: (row) => <Badge tone="red">%{row.win_rate.toLocaleString('tr-TR')}</Badge> },
                { id: 'tournaments', header: 'Turnuva', render: (row) => row.tournaments_played },
              ]}
            />
          ) : <NoPublicData title="Henüz oyuncu sıralaması yok" description="Bireysel turnuva maçları onaylandıkça oyuncular burada listelenecek." />}
        </Card>
      )}
      {standings.length ? (
        <div className="space-y-8">
          <h2 className="text-xl font-black text-bozok-text">Turnuva sıralamaları</h2>
          {standings.map(({ tournament, rows }) => (
            <Card key={tournament.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bozok-border p-5">
                <div>
                  <h3 className="font-bold text-bozok-text">{tournament.name}</h3>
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
        <NoPublicData title="Henüz turnuva sıralaması oluşturulmadı" description="Tamamlanmış maç sonuçları girildiğinde turnuva puan tabloları burada gösterilecek." />
      )}
    </div>
  );
};

export const PublicEventsPage: React.FC = () => {
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void listPublicEvents()
      .then((items) => { if (active) setEvents(items); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Etkinlikler yüklenemedi.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
  const filteredEvents = events.filter((event) =>
    [event.title, event.description, event.location || '', event.university_name || '']
      .some((value) => value.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading
        eyebrow="Topluluk takvimi"
        title="Etkinlikler"
        description="Katılımcı organizasyonların kampüs buluşmaları ve e-spor etkinlikleri."
      />
      {loading ? (
        <LoadingState label="Etkinlikler yükleniyor..." />
      ) : error ? (
        <Card className="p-5">
          <p role="alert" className="text-sm text-red-300">{error}</p>
        </Card>
      ) : events.length === 0 ? (
        <NoPublicData
          title="Henüz etkinlik duyurusu yok"
          description="Organizasyonlar etkinliklerini yayımladığında tarih, konum ve kayıt bilgileri burada görünecek."
        />
      ) : (
        <>
          <PublicSearchInput
            value={search}
            onChange={setSearch}
            placeholder="Etkinlik, konum veya üniversite ara..."
          />
          {filteredEvents.length === 0 ? (
            <NoPublicData
              title="Aramana uygun etkinlik bulunamadı"
              description="Başka bir etkinlik adı, konum veya üniversite deneyebilirsin."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredEvents.map((event) => (
                <article
                  key={event.event_id}
                  className="rounded-2xl border border-bozok-border bg-bozok-card p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-lg bg-bozok-primary/10 px-3 py-1 text-xs font-bold text-bozok-primary">
                      {event.university_name || 'Topluluk etkinliği'}
                    </span>
                    <span className="text-xs text-bozok-muted">
                      {new Date(event.starts_at).toLocaleDateString('tr-TR', { dateStyle: 'medium' })}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-black text-bozok-text">{event.title}</h2>
                  {event.description && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-bozok-muted">
                      {event.description}
                    </p>
                  )}
                  <dl className="mt-5 space-y-2 border-t border-bozok-border pt-4 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-bozok-muted">Başlangıç</dt>
                      <dd className="text-right font-medium text-bozok-text">
                        {new Date(event.starts_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
                      </dd>
                    </div>
                    {event.ends_at && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-bozok-muted">Bitiş</dt>
                        <dd className="text-right font-medium text-bozok-text">
                          {new Date(event.ends_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
                        </dd>
                      </div>
                    )}
                    {event.location && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-bozok-muted">Konum</dt>
                        <dd className="text-right font-medium text-bozok-text">{event.location}</dd>
                      </div>
                    )}
                    {event.capacity && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-bozok-muted">Kapasite</dt>
                        <dd className="text-right font-medium text-bozok-text">{event.capacity} kişi</dd>
                      </div>
                    )}
                  </dl>
                  {event.registration_url && (
                    <a
                      href={event.registration_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bozok-button-primary mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-lg px-4 py-2 text-sm font-bold"
                    >
                      Kayıt / detay bağlantısı <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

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

export const PublicNewsPage: React.FC = () => {
  const { authUser } = useEsports();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = async (viewerId = profileId) => {
    const items = await listCommunityPosts(viewerId);
    setPosts(items);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let viewerId: string | null = null;
        if (authUser) viewerId = (await ensureMyPlayerIdentity()).profile_id;
        const items = await listCommunityPosts(viewerId);
        if (active) {
          setProfileId(viewerId);
          setPosts(items);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Topluluk akışı yüklenemedi.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [authUser?.id]);

  const handleCreatePost = async () => {
    if (!authUser) return;
    setBusy('post');
    setError('');
    try {
      const identity = profileId || (await ensureMyPlayerIdentity()).profile_id;
      await createCommunityPost(identity, body);
      setBody('');
      setProfileId(identity);
      await refresh(identity);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gönderi paylaşılamadı. Profilinin herkese açık olduğundan emin ol.');
    } finally {
      setBusy('');
    }
  };

  const handleLike = async (post: CommunityPost) => {
    if (!authUser) return;
    setBusy(post.id);
    setError('');
    try {
      const identity = profileId || (await ensureMyPlayerIdentity()).profile_id;
      await toggleCommunityReaction(post.id, identity, post.liked_by_me);
      setProfileId(identity);
      await refresh(identity);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Beğeni kaydedilemedi.');
    } finally {
      setBusy('');
    }
  };

  const handleComment = async (postId: string) => {
    if (!authUser) return;
    const draft = commentDrafts[postId] || '';
    setBusy(postId);
    setError('');
    try {
      const identity = profileId || (await ensureMyPlayerIdentity()).profile_id;
      await createCommunityComment(postId, identity, draft);
      setCommentDrafts((current) => ({ ...current, [postId]: '' }));
      setProfileId(identity);
      await refresh(identity);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Yorum gönderilemedi.');
    } finally {
      setBusy('');
    }
  };

  const handleDelete = async (postId: string) => {
    if (!window.confirm('Bu gönderiyi silmek istediğine emin misin?')) return;
    setBusy(postId);
    try {
      await deleteCommunityPost(postId);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gönderi silinemedi.');
    } finally {
      setBusy('');
    }
  };

  const handleReport = async (post: CommunityPost) => {
    if (!authUser || post.author_profile_id === profileId) return;
    const reason = window.prompt('Bu gönderiyi neden şikâyet ediyorsun?');
    if (!reason?.trim()) return;
    setBusy(post.id);
    setError('');
    try {
      await reportCommunityPost({
        reporterId: authUser.id,
        authorProfileId: post.author_profile_id,
        postId: post.id,
        postBody: post.body,
        reason,
      });
      window.alert('Şikâyetin moderasyon ekibine iletildi.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Şikâyet gönderilemedi.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <PageHeading eyebrow="Oyuncu topluluğu" title="Topluluk akışı" description="Turnuvaları konuş, takımını tanıt, başarılarını paylaş ve diğer oyuncularla etkileşime geç." />
      {authUser ? (
        <Card className="mb-6 p-4 sm:p-5">
          <label htmlFor="community-post-body" className="mb-2 block text-sm font-bold text-bozok-text">Yeni gönderi</label>
          <textarea
            id="community-post-body"
            value={body}
            onChange={(event) => setBody(event.target.value.slice(0, 1200))}
            rows={4}
            maxLength={1200}
            placeholder="Toplulukla neler paylaşmak istersin?"
            className="w-full resize-y rounded-xl border border-bozok-border bg-bozok-bg px-4 py-3 text-sm text-bozok-text outline-none focus:border-bozok-primary"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-bozok-muted">{body.length}/1200 karakter · Paylaşım için profilin herkese açık olmalı.</span>
            <button type="button" disabled={!body.trim() || busy === 'post'} onClick={() => void handleCreatePost()} className="bozok-button-primary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
              <Send className="h-4 w-4" /> {busy === 'post' ? 'Paylaşılıyor...' : 'Paylaş'}
            </button>
          </div>
        </Card>
      ) : (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <div><h2 className="font-bold text-bozok-text">Sohbete katıl</h2><p className="mt-1 text-sm text-bozok-muted">Gönderi paylaşmak ve yorum yapmak için giriş yap.</p></div>
          <Link to="/login" className="bozok-button-primary rounded-lg px-4 py-2.5 text-sm font-bold">Giriş yap</Link>
        </Card>
      )}
      {error && <div role="alert" className="mb-5 rounded-xl border border-rose-900/60 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">{error}</div>}
      {loading ? <LoadingState label="Topluluk gönderileri yükleniyor..." /> : posts.length === 0 ? (
        <NoPublicData title="Henüz gönderi yok" description="Topluluğun ilk gönderisini paylaşarak sohbeti başlatabilirsin." />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <article key={post.id} className="overflow-hidden rounded-2xl border border-bozok-border bg-bozok-card p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <Avatar name={post.author?.nickname || 'Oyuncu'} src={post.author?.avatar_path || undefined} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {post.author?.username ? <Link to={`/players/${encodeURIComponent(post.author.username)}`} className="text-sm font-bold text-bozok-text hover:text-bozok-primary">{post.author.nickname}</Link> : <span className="text-sm font-bold text-bozok-text">{post.author?.nickname || 'Oyuncu'}</span>}
                    {post.author?.username && <span className="text-xs text-bozok-muted">@{post.author.username}</span>}
                    <span className="text-xs text-bozok-muted">· {formatPublicDate(post.created_at)}</span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-bozok-text">{post.body}</p>
                </div>
                {authUser && profileId !== post.author_profile_id && <button type="button" aria-label="Gönderiyi şikâyet et" disabled={busy === post.id} onClick={() => void handleReport(post)} className="rounded-lg p-2 text-bozok-muted hover:bg-rose-950/40 hover:text-rose-300"><Flag className="h-4 w-4" /></button>}
                {profileId === post.author_profile_id && <button type="button" aria-label="Gönderiyi sil" disabled={busy === post.id} onClick={() => void handleDelete(post.id)} className="rounded-lg p-2 text-bozok-muted hover:bg-rose-950/40 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>}
              </div>
              <div className="mt-4 flex items-center gap-4 border-t border-bozok-border pt-3">
                <button type="button" disabled={!authUser || busy === post.id} onClick={() => void handleLike(post)} className={`inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-bold transition ${post.liked_by_me ? 'text-rose-300' : 'text-bozok-muted hover:text-rose-300'}`}>
                  <Heart className="h-4 w-4" fill={post.liked_by_me ? 'currentColor' : 'none'} /> {post.reaction_count} beğeni
                </button>
                <span className="inline-flex items-center gap-2 px-2 py-1.5 text-xs text-bozok-muted"><MessageCircle className="h-4 w-4" /> {post.comments.length} yorum</span>
              </div>
              {post.comments.length > 0 && <div className="mt-2 space-y-2 border-t border-bozok-border/70 pt-3">{post.comments.map((comment) => <div key={comment.id} className="flex gap-2 text-xs"><span className="font-bold text-bozok-text">{comment.author?.nickname || 'Oyuncu'}</span><span className="min-w-0 whitespace-pre-wrap break-words text-bozok-muted">{comment.body}</span></div>)}</div>}
              {authUser && <div className="mt-3 flex gap-2"><input value={commentDrafts[post.id] || ''} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value.slice(0, 500) }))} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleComment(post.id); } }} placeholder="Yorum yaz..." aria-label="Yorum yaz" className="min-w-0 flex-1 rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text outline-none focus:border-bozok-primary" /><button type="button" disabled={!(commentDrafts[post.id] || '').trim() || busy === post.id} onClick={() => void handleComment(post.id)} className="rounded-lg border border-bozok-border px-3 text-bozok-primary hover:bg-bozok-primary/10 disabled:opacity-50" aria-label="Yorumu gönder"><Send className="h-4 w-4" /></button></div>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
