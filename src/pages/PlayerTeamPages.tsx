import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Crown,
  Gamepad2,
  ImagePlus,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Avatar,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Select,
} from '../components/ui';
import {
  createPlayerTeam,
  createPlayerTeamId,
  cancelPlayerTeamInvitation,
  ensureMyPlayerIdentity,
  getPlayerTeamErrorMessage,
  getPrivateTeamLogoUrl,
  invitePlayerToTeam,
  listActiveTeamGames,
  listMyNotifications,
  listMyPlayerTeams,
  listPendingTeamInvitations,
  listPlayerTeamMembers,
  markNotificationRead,
  markAllNotificationsRead,
  NOTIFICATIONS_CHANGED_EVENT,
  subscribeToMyNotifications,
  removePlayerFromTeam,
  respondToTeamInvitation,
  searchPlayerByCode,
  transferPlayerTeamCaptain,
  updatePlayerTeam,
  uploadPrivateTeamLogo,
  type PendingInvitationRow,
  type PlayerSearchRow,
  type PlayerTeamMembershipRow,
  type TeamGame,
  type TeamMemberRow,
  type TeamNotificationRow,
} from '../repositories/playerTeamRepository';
import { isPlayerCode } from '../types/social';
import { listMyFriendships, type FriendshipRow } from '../repositories/friendshipRepository';

const pageClass = 'mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8';
const fieldClass = 'block space-y-1.5 text-sm font-medium text-bozok-text';

function TeamStatusBadge({ status }: { status: PlayerTeamMembershipRow['membership_status'] }) {
  return (
    <Badge tone={status === 'active' ? 'green' : 'amber'}>
      {status === 'active' ? 'Üye' : 'Davet bekliyor'}
    </Badge>
  );
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="mt-6 border-red-900/70 p-5" role="alert">
      <p className="text-sm leading-6 text-red-200">{message}</p>
      <Button className="mt-4" onClick={onRetry}>Tekrar dene</Button>
    </Card>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('tr-TR');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface TeamFormValues {
  name: string;
  tag: string;
  gameId: string;
  description: string;
  logo: File | null;
}

function PlayerTeamCreateForm({
  games,
  onClose,
  onCreated,
}: {
  games: TeamGame[];
  onClose: () => void;
  onCreated: (teamId: string, notice?: string) => void;
}) {
  const [values, setValues] = useState<TeamFormValues>({
    name: '',
    tag: '',
    gameId: '',
    description: '',
    logo: null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const name = values.name.trim();
    const tag = values.tag.trim();
    const description = values.description.trim();
    if (!name || name.length > 80) {
      setError('Takım adı 1–80 karakter arasında olmalıdır.');
      return;
    }
    if (tag.length > 16) {
      setError('Takım etiketi en fazla 16 karakter olabilir.');
      return;
    }
    if (description.length > 2000) {
      setError('Açıklama en fazla 2000 karakter olabilir.');
      return;
    }
    if (!games.some((game) => game.id === values.gameId)) {
      setError('Aktif oyunlardan birini seçin.');
      return;
    }
    if (
      values.logo &&
      (!['image/jpeg', 'image/png', 'image/webp'].includes(values.logo.type) ||
        values.logo.size > 5 * 1024 * 1024)
    ) {
      setError('Logo JPEG, PNG veya WebP olmalı ve 5 MB boyutunu aşmamalıdır.');
      return;
    }

    setSaving(true);
    const teamId = createPlayerTeamId();
    try {
      await createPlayerTeam({
        teamId,
        name,
        gameId: values.gameId,
        tag: tag || null,
        description,
        logoPath: null,
      });
    } catch (createError) {
      setError(getPlayerTeamErrorMessage(createError));
      setSaving(false);
      return;
    }

    if (values.logo) {
      let logoPath: string;
      try {
        logoPath = await uploadPrivateTeamLogo(teamId, values.logo);
      } catch (logoError) {
        onCreated(
          teamId,
          `Takım oluşturuldu ancak logo yüklenemedi: ${getPlayerTeamErrorMessage(logoError)}`
        );
        return;
      }
      try {
        await updatePlayerTeam({
          teamId,
          name,
          gameId: values.gameId,
          tag: tag || null,
          description,
          logoPath,
        });
      } catch (logoError) {
        onCreated(
          teamId,
          `Takım oluşturuldu ve logo yüklendi, ancak logo kaydı doğrulanamadı: ${getPlayerTeamErrorMessage(logoError)}`
        );
        return;
      }
    }

    onCreated(teamId);
  };

  return (
    <Card className="mt-6 p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-bozok-text">Yeni takım oluştur</h2>
          <p className="mt-1 text-sm text-bozok-muted">Takımı oluşturan oyuncu otomatik olarak kaptan olur.</p>
        </div>
        <Button type="button" variant="ghost" aria-label="Formu kapat" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => void submit(event)}>
        <label className={fieldClass}>
          Takım adı
          <Input
            required
            maxLength={80}
            value={values.name}
            onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            placeholder="Örn. Campus Wolves"
          />
        </label>
        <label className={fieldClass}>
          Takım etiketi
          <Input
            maxLength={16}
            value={values.tag}
            onChange={(event) => setValues((current) => ({ ...current, tag: event.target.value }))}
            placeholder="İsteğe bağlı"
          />
        </label>
        <label className={fieldClass}>
          Oyun
          <Select
            required
            value={values.gameId}
            onChange={(event) => setValues((current) => ({ ...current, gameId: event.target.value }))}
          >
            <option value="">Aktif oyun seçin</option>
            {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
          </Select>
        </label>
        <label className={fieldClass}>
          Logo
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setValues((current) => ({
              ...current,
              logo: event.target.files?.[0] ?? null,
            }))}
          />
          <span className="block text-xs font-normal text-bozok-muted">
            İsteğe bağlı, en fazla 5 MB. Taslak takımların logosu özel depolamada tutulur.
          </span>
        </label>
        <label className={`${fieldClass} md:col-span-2`}>
          Açıklama
          <textarea
            maxLength={2000}
            rows={4}
            value={values.description}
            onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
            className="w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text focus:border-bozok-primary focus:outline-none focus:ring-2 focus:ring-bozok-primary/20"
            placeholder="Takım hakkında kısa bilgi"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-300 md:col-span-2">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 md:col-span-2">
          <Button type="button" onClick={onClose} disabled={saving}>İptal</Button>
          <Button type="submit" variant="primary" disabled={saving || games.length === 0}>
            {saving ? 'Oluşturuluyor...' : 'Takımı Oluştur'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export const MyTeamsPage: React.FC = () => {
  const navigate = useNavigate();
  const [teams, setTeams] = useState<PlayerTeamMembershipRow[]>([]);
  const [games, setGames] = useState<TeamGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await ensureMyPlayerIdentity();
      const [memberships, activeGames] = await Promise.all([
        listMyPlayerTeams(),
        listActiveTeamGames(),
      ]);
      setTeams(memberships);
      setGames(activeGames);
    } catch (loadError) {
      setError(getPlayerTeamErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreated = (teamId: string, notice?: string) => {
    navigate(`/profile/teams/${encodeURIComponent(teamId)}`, {
      state: notice ? { teamNotice: notice } : null,
    });
  };

  return (
    <main className={pageClass}>
      <Link to="/profile" className="text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        ← Profilime dön
      </Link>
      <header className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Kişisel alan</p>
          <h1 className="mt-2 text-3xl font-black text-bozok-text">Takımlarım</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-bozok-muted">
            Kaptanı veya üyesi olduğun takımları ve yöneticisi olduğun takımları görüntüle.
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowCreateForm((open) => !open)}>
          <UserPlus className="h-4 w-4" /> Takım Oluştur
        </Button>
      </header>

      {showCreateForm && (
        <PlayerTeamCreateForm
          games={games}
          onClose={() => setShowCreateForm(false)}
          onCreated={handleCreated}
        />
      )}

      {loading ? (
        <LoadingState label="Takımların yükleniyor..." />
      ) : error ? (
        <ErrorPanel message={error} onRetry={() => void load()} />
      ) : teams.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Henüz bir takımın yok"
            description="Bir takım oluşturabilir veya bir takım kaptanından CA oyuncu kodunla davet isteyebilirsin."
            action={<Button variant="primary" onClick={() => setShowCreateForm(true)}>Takım Oluştur</Button>}
          />
          {games.length === 0 && (
            <p className="mt-3 text-center text-sm text-amber-200">
              Takım oluşturmak için en az bir aktif oyun tanımlanmış olmalıdır.
            </p>
          )}
        </div>
      ) : (
        <section aria-label="Takım listem" className="mt-6 grid gap-4 sm:grid-cols-2">
          {teams.map((team) => (
            <Card key={`${team.team_id}-${team.membership_status}`} className="p-5">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-bozok-border bg-bozok-secondary text-bozok-primary">
                  {team.logo_path ? <ImagePlus className="h-5 w-5" /> : <Gamepad2 className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-bozok-text">{team.team_name}</h2>
                    <TeamStatusBadge status={team.membership_status} />
                  </div>
                  <p className="mt-1 text-sm text-bozok-muted">
                    {team.tag ? `[${team.tag}] · ` : ''}{team.game_name}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-bozok-muted">
                    {team.description || 'Takım açıklaması eklenmedi.'}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-bozok-muted">
                      <Crown className="h-3.5 w-3.5 text-amber-300" />
                      {team.membership_role === 'captain'
                        ? 'Kaptan'
                        : team.membership_role === 'manager' ? 'Yönetici' : 'Üye'}
                    </span>
                    <Link
                      to={`/profile/teams/${encodeURIComponent(team.team_id)}`}
                      className="text-sm font-semibold text-bozok-primary hover:underline"
                    >
                      {team.membership_status === 'invited' ? 'Daveti yanıtla' : 'Takım detayları'} →
                    </Link>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </section>
      )}
    </main>
  );
};

interface ConfirmAction {
  type: 'remove' | 'transfer' | 'cancel';
  playerCode: TeamMemberRow['player_code'];
}

function getSafeAvatarUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function getTeamNotice(state: unknown): string {
  return isRecord(state) && typeof state.teamNotice === 'string' ? state.teamNotice : '';
}

export const MyTeamDetailPage: React.FC = () => {
  const { teamId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [team, setTeam] = useState<PlayerTeamMembershipRow | null>(null);
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitationRow[]>([]);
  const [teamFriends, setTeamFriends] = useState<FriendshipRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState(getTeamNotice(location.state));
  const [logoUrl, setLogoUrl] = useState('');
  const [logoNotice, setLogoNotice] = useState('');
  const [playerCode, setPlayerCode] = useState('');
  const [searchResult, setSearchResult] = useState<PlayerSearchRow | null>(null);
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  const [action, setAction] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const load = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    setError('');
    setActionError('');
    setLogoUrl('');
    setLogoNotice('');
    try {
      await ensureMyPlayerIdentity();
      const memberships = await listMyPlayerTeams();
      const currentTeam = memberships.find((membership) => membership.team_id === teamId) ?? null;
      if (!currentTeam) {
        setTeam(null);
        setError('Bu takıma erişimin yok veya takım üyeliğin artık etkin değil.');
        return;
      }
      setTeam(currentTeam);
      if (currentTeam.membership_status !== 'active') {
        setMembers([]);
        setPendingInvitations([]);
        return;
      }

      const canInvite = currentTeam.membership_role === 'captain' || currentTeam.membership_role === 'manager';
      const [teamMembers, pending, friendships] = await Promise.all([
        listPlayerTeamMembers(teamId),
        canInvite ? listPendingTeamInvitations(teamId) : Promise.resolve([]),
        canInvite ? listMyFriendships().catch(() => []) : Promise.resolve([]),
      ]);
      setMembers(teamMembers);
      setPendingInvitations(pending);
      setTeamFriends(friendships.filter((friend) => friend.relationship === 'friend'));
      if (
        currentTeam.logo_path &&
        (currentTeam.membership_role === 'captain' || currentTeam.membership_role === 'manager')
      ) {
        try {
          setLogoUrl(await getPrivateTeamLogoUrl(currentTeam.logo_path));
        } catch {
          setLogoNotice('Bu taslak takımın özel logosuna erişilemiyor.');
        }
      } else if (currentTeam.logo_path) {
        setLogoNotice('Taslak takım logosunu yalnızca kaptan ve yetkili yöneticiler görüntüleyebilir.');
      }
    } catch (loadError) {
      setError(getPlayerTeamErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  const performAction = async (
    key: string,
    callback: () => Promise<void>,
    successMessage: string
  ): Promise<boolean> => {
    setAction(key);
    setActionError('');
    setNotice('');
    try {
      await callback();
      setNotice(successMessage);
      setConfirmAction(null);
      await load();
      return true;
    } catch (operationError) {
      setActionError(getPlayerTeamErrorMessage(operationError));
      return false;
    } finally {
      setAction('');
    }
  };

  const submitSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearching(true);
    setSearchError('');
    setSearchResult(null);
    try {
      const result = await searchPlayerByCode(playerCode);
      if (!result) {
        setSearchError('Oyuncu bulunamadı veya profili herkese açık değil.');
      } else {
        setSearchResult(result);
      }
    } catch (searchFailure) {
      setSearchError(getPlayerTeamErrorMessage(searchFailure));
    } finally {
      setSearching(false);
    }
  };

  const inviteFriend = async (friend: FriendshipRow) => {
    if (!team || friend.relationship !== 'friend') return;
    const alreadyMember = members.some((member) => member.player_code === friend.player_code);
    const alreadyInvited = pendingInvitations.some((invitation) => invitation.player_code === friend.player_code);
    if (alreadyMember || alreadyInvited) return;
    await performAction(
      `friend-invite-${friend.friendship_id}`,
      () => invitePlayerToTeam(team.team_id, friend.player_code),
      `${friend.nickname || friend.username || friend.player_code} oyuncusuna takım daveti gönderildi.`
    );
  };

  const invitePlayer = async () => {
    if (!team || !searchResult || !isPlayerCode(searchResult.player_code)) return;
    const succeeded = await performAction(
      'invite',
      () => invitePlayerToTeam(team.team_id, searchResult.player_code),
      'Davet gönderildi. Alıcıya bildirim, bu RPC tarafından oluşturulur.'
    );
    if (succeeded) {
      setSearchResult(null);
      setPlayerCode('');
    }
  };

  if (loading) {
    return <main className={pageClass}><LoadingState label="Takım bilgileri yükleniyor..." /></main>;
  }

  if (error || !team) {
    return (
      <main className={pageClass}>
        <Link to="/profile?tab=teams" className="text-sm font-semibold text-bozok-muted hover:text-bozok-text">
          ← Takımlarıma dön
        </Link>
        <ErrorPanel message={error || 'Takım bulunamadı.'} onRetry={() => void load()} />
      </main>
    );
  }

  const isCaptain = team.membership_role === 'captain';
  const canManageTeam = isCaptain || team.membership_role === 'manager';
  const captain = members.find((member) => member.role === 'captain');

  const confirmPendingAction = async () => {
    if (!confirmAction || !team) return;
    if (confirmAction.type === 'remove') {
      await performAction(
        'remove',
        () => removePlayerFromTeam(team.team_id, confirmAction.playerCode),
        'Oyuncu takımdan çıkarıldı.'
      );
    } else if (confirmAction.type === 'cancel') {
      await performAction(
        'cancel',
        () => cancelPlayerTeamInvitation(team.team_id, confirmAction.playerCode),
        'Takım daveti iptal edildi.'
      );
    } else {
      await performAction(
        'transfer',
        () => transferPlayerTeamCaptain(team.team_id, confirmAction.playerCode),
        'Kaptanlık devredildi.'
      );
    }
  };

  return (
    <main className={pageClass}>
      <Link to="/profile?tab=teams" className="inline-flex items-center gap-2 text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        <ArrowLeft className="h-4 w-4" /> Takımlarıma dön
      </Link>
      <header className="mb-6 mt-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Oyuncu takımı</p>
        <h1 className="mt-2 text-3xl font-black text-bozok-text">{team.team_name}</h1>
        <p className="mt-2 text-sm text-bozok-muted">{team.game_name}{team.tag ? ` · [${team.tag}]` : ''}</p>
      </header>

      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-800/70 bg-emerald-950/30 p-4 text-sm text-emerald-200">{notice}</p>}
      {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-900/70 bg-red-950/30 p-4 text-sm text-red-200">{actionError}</p>}

      <Card className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row">
          {logoUrl ? (
            <img src={logoUrl} alt={`${team.team_name} logosu`} className="h-24 w-24 rounded-2xl border border-bozok-border object-cover" />
          ) : (
            <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-bozok-border bg-bozok-secondary text-bozok-primary">
              <Gamepad2 className="h-8 w-8" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={team.membership_status === 'active' ? 'green' : 'amber'}>
                {team.membership_status === 'active'
                  ? team.membership_role === 'captain'
                    ? 'Kaptan'
                    : team.membership_role === 'manager' ? 'Yönetici' : 'Üye'
                  : 'Davet bekliyor'}
              </Badge>
              <Badge>{team.visibility === 'private' ? 'Özel' : 'Herkese açık'}</Badge>
              <Badge>{team.team_status}</Badge>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-bozok-muted">
              {team.description || 'Takım açıklaması eklenmedi.'}
            </p>
            {logoNotice && <p className="mt-3 text-xs text-amber-200">{logoNotice}</p>}
          </div>
        </div>
      </Card>

      {team.membership_status === 'invited' ? (
        <Card className="mt-5 p-5 sm:p-7">
          <h2 className="text-lg font-bold text-bozok-text">Takım daveti</h2>
          <p className="mt-2 text-sm leading-6 text-bozok-muted">
            Bu takıma katılmayı kabul edebilir veya daveti reddedebilirsin.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              variant="primary"
              disabled={Boolean(action)}
              onClick={() => void performAction(
                'accept',
                () => respondToTeamInvitation(team.team_id, 'accept'),
                'Takım daveti kabul edildi.'
              ).then((succeeded) => {
                if (succeeded) navigate('/profile?tab=teams');
              })}
            >
              <Check className="h-4 w-4" /> Daveti kabul et
            </Button>
            <Button
              variant="danger"
              disabled={Boolean(action)}
              onClick={() => void performAction(
                'reject',
                () => respondToTeamInvitation(team.team_id, 'reject'),
                'Takım daveti reddedildi.'
              ).then((succeeded) => {
                if (succeeded) navigate('/profile?tab=teams');
              })}
            >
              <X className="h-4 w-4" /> Daveti reddet
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <section className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <Card className="p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-bozok-text">
                  <Users className="h-5 w-5 text-bozok-primary" /> Üyeler
                </h2>
                <Badge>{members.length} aktif</Badge>
              </div>
              {captain && (
                <div className="mt-4 rounded-xl border border-amber-800/50 bg-amber-950/20 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">Takım kaptanı</p>
                  <p className="mt-1 font-semibold text-bozok-text">
                    {captain.nickname || captain.username || captain.player_code}
                  </p>
                  <p className="mt-1 text-xs text-bozok-muted">{captain.player_code}</p>
                </div>
              )}
              <ul className="mt-4 divide-y divide-bozok-border">
                {members.map((member) => (
                  <li key={member.player_code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-bozok-text">
                        {member.nickname || member.username || member.player_code}
                        {member.role === 'captain' && <Crown className="ml-2 inline h-4 w-4 text-amber-300" />}
                      </p>
                      <p className="text-xs text-bozok-muted">{member.player_code}</p>
                    </div>
                    {isCaptain && member.role === 'member' && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          disabled={Boolean(action)}
                          onClick={() => setConfirmAction({ type: 'transfer', playerCode: member.player_code })}
                        >
                          <Crown className="h-4 w-4" /> Kaptan yap
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          disabled={Boolean(action)}
                          onClick={() => setConfirmAction({ type: 'remove', playerCode: member.player_code })}
                        >
                          Üyeyi çıkar
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {confirmAction && confirmAction.type !== 'cancel' && (
                <div className="mt-3 rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                  <p className="text-sm text-bozok-text">
                    {confirmAction.type === 'transfer'
                      ? `${confirmAction.playerCode} oyuncusuna kaptanlık devredilsin mi?`
                      : `${confirmAction.playerCode} takımdan çıkarılsın mı?`}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button type="button" variant="primary" disabled={Boolean(action)} onClick={() => void confirmPendingAction()}>
                      {action ? 'İşleniyor...' : 'Onayla'}
                    </Button>
                    <Button type="button" onClick={() => setConfirmAction(null)}>Vazgeç</Button>
                  </div>
                </div>
              )}
            </Card>

            {canManageTeam && (
              <Card className="p-5 sm:p-7">
                <h2 className="flex items-center gap-2 text-lg font-bold text-bozok-text">
                  <UserPlus className="h-5 w-5 text-bozok-primary" /> Oyuncu davet et
                </h2>
                <form className="mt-4 space-y-3" onSubmit={(event) => void submitSearch(event)}>
                  <label className={fieldClass}>
                    Oyuncu kodu
                    <Input
                      value={playerCode}
                      maxLength={9}
                      placeholder="CA-XXXXXX"
                      autoCapitalize="characters"
                      onChange={(event) => setPlayerCode(event.target.value.toUpperCase())}
                    />
                  </label>
                  <Button type="submit" variant="primary" disabled={searching}>
                    <Search className="h-4 w-4" /> {searching ? 'Aranıyor...' : 'Oyuncu ara'}
                  </Button>
                </form>
                {searchError && <p role="alert" className="mt-3 text-sm text-red-300">{searchError}</p>}
                {teamFriends.length > 0 && (
                  <div className="mt-6 border-t border-bozok-border pt-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-bozok-text">Arkadaşlarından davet et</h3>
                      <Badge>{teamFriends.filter((friend) => !members.some((member) => member.player_code === friend.player_code) && !pendingInvitations.some((invitation) => invitation.player_code === friend.player_code)).length} uygun</Badge>
                    </div>
                    <ul className="space-y-2">
                      {teamFriends.map((friend) => {
                        const alreadyMember = members.some((member) => member.player_code === friend.player_code);
                        const alreadyInvited = pendingInvitations.some((invitation) => invitation.player_code === friend.player_code);
                        return (
                          <li key={friend.friendship_id} className="flex items-center gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3">
                            <Avatar name={friend.nickname || friend.username || friend.player_code} src={getSafeAvatarUrl(friend.avatar_url)} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-bozok-text">{friend.nickname || friend.username || friend.player_code}</p>
                              <p className="text-xs text-bozok-muted">{friend.player_code}</p>
                            </div>
                            {alreadyMember ? <Badge>Takımda</Badge> : alreadyInvited ? <Badge tone="amber">Davet gönderildi</Badge> : (
                              <Button type="button" variant="primary" disabled={Boolean(action)} onClick={() => void inviteFriend(friend)}>
                                <UserPlus className="h-4 w-4" /> Davet et
                              </Button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {searchResult && (
                  <div className="mt-4 rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                    <p className="font-semibold text-bozok-text">
                      {searchResult.nickname || searchResult.username || 'Oyuncu'}
                    </p>
                    {searchResult.username && <p className="mt-1 text-sm text-bozok-muted">@{searchResult.username}</p>}
                    <p className="mt-1 text-xs text-bozok-muted">{searchResult.player_code}</p>
                    <Button
                      className="mt-3"
                      variant="primary"
                      disabled={Boolean(action)}
                      onClick={() => void invitePlayer()}
                    >
                      <UserPlus className="h-4 w-4" /> Davet gönder
                    </Button>
                  </div>
                )}
              </Card>
            )}
          </section>

          {canManageTeam && (
            <Card className="mt-5 p-5 sm:p-7">
              <h2 className="flex items-center gap-2 text-lg font-bold text-bozok-text">
                <Shield className="h-5 w-5 text-bozok-primary" /> Bekleyen davetler
              </h2>
              {pendingInvitations.length ? (
                <ul className="mt-3 space-y-2">
                  {pendingInvitations.map((invitation) => (
                    <li key={invitation.player_code} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar
                          name={invitation.nickname || invitation.username || invitation.player_code}
                          src={getSafeAvatarUrl(invitation.avatar_url)}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-bozok-text">
                            {invitation.nickname || invitation.username || invitation.player_code}
                          </p>
                          {invitation.username && (
                            <p className="truncate text-xs text-bozok-muted">@{invitation.username}</p>
                          )}
                          <p className="text-xs text-bozok-muted">{invitation.player_code}</p>
                          <p className="mt-1 text-xs text-bozok-muted">
                            Gönderildi: {formatDate(invitation.requested_at)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">Bekliyor</Badge>
                        <Button
                          type="button"
                          variant="danger"
                          disabled={Boolean(action)}
                          onClick={() => setConfirmAction({
                            type: 'cancel',
                            playerCode: invitation.player_code,
                          })}
                        >
                          Daveti iptal et
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-bozok-muted">Yanıt bekleyen davet yok.</p>
              )}
              <p className="mt-3 text-xs leading-5 text-bozok-muted">
                Profil özel durumdaysa kullanıcı adı, takma ad ve avatar gösterilmez.
              </p>
              {confirmAction?.type === 'cancel' && (
                <div className="mt-4 rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                  <p className="text-sm text-bozok-text">
                    {confirmAction.playerCode} oyuncusuna gönderilen davet iptal edilsin mi?
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      type="button"
                      variant="danger"
                      disabled={Boolean(action)}
                      onClick={() => void confirmPendingAction()}
                    >
                      {action ? 'İptal ediliyor...' : 'İptali onayla'}
                    </Button>
                    <Button type="button" onClick={() => setConfirmAction(null)}>Vazgeç</Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </main>
  );
};

function notificationDestination(notification: TeamNotificationRow): string | null {
  if (notification.type.startsWith('friend_')) return '/friends';
  if (!notification.type.startsWith('team_')) return null;
  const teamId = notification.payload.team_id;
  return typeof teamId === 'string'
    ? `/profile/teams/${encodeURIComponent(teamId)}`
    : '/profile?tab=teams';
}

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<TeamNotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openingId, setOpeningId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setNotifications(await listMyNotifications());
    } catch (loadError) {
      setError(getPlayerTeamErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    const subscription = subscribeToMyNotifications(() => {
      void load();
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
    });
    if (subscription && typeof subscription.then === 'function') {
      void subscription
        .then((cleanup) => {
          if (active) stop = cleanup;
          else cleanup();
        })
        .catch(() => {
          // The page remains usable with manual refresh if Realtime is unavailable.
        });
    }
    return () => {
      active = false;
      stop?.();
    };
  }, [load]);

  const openNotification = async (notification: TeamNotificationRow) => {
    setOpeningId(notification.id);
    setError('');
    try {
      if (!notification.read_at) {
        const readAt = await markNotificationRead(notification.id);
        setNotifications((current) => current.map((item) => (
          item.id === notification.id ? { ...item, read_at: readAt } : item
        )));
      }
      const destination = notificationDestination(notification);
      if (destination) navigate(destination);
    } catch (openError) {
      setError(getPlayerTeamErrorMessage(openError));
    } finally {
      setOpeningId('');
    }
  };

  return (
    <main className={pageClass}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Hesap</p>
          <h1 className="mt-2 text-3xl font-black text-bozok-text">Bildirimler</h1>
          <p className="mt-2 text-sm text-bozok-muted">Arkadaşlık, takım ve platform bildirimlerini buradan takip edebilirsin.</p>
        </div>
        {notifications.some((notification) => !notification.read_at) && (
          <Button
            type="button"
            variant="secondary"
            disabled={Boolean(openingId)}
            onClick={async () => {
              setOpeningId('all');
              setError('');
              try {
                const readAt = await markAllNotificationsRead();
                setNotifications((current) => current.map((item) => (
                  item.read_at ? item : { ...item, read_at: readAt }
                )));
              } catch (markError) {
                setError(getPlayerTeamErrorMessage(markError));
              } finally {
                setOpeningId('');
              }
            }}
          >
            {openingId === 'all' ? 'İşaretleniyor...' : 'Tümünü okundu işaretle'}
          </Button>
        )}
      </header>
      {loading ? (
        <LoadingState label="Bildirimlerin yükleniyor..." />
      ) : error ? (
        <ErrorPanel message={error} onRetry={() => void load()} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="Henüz bildirimin yok"
          description="Takım davetleri ve diğer hesap bildirimleri burada görünür."
        />
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <Card className={`p-4 sm:p-5 ${notification.read_at ? '' : 'border-bozok-primary/50'}`}>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-bozok-border bg-bozok-secondary text-bozok-primary">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-bozok-text">{notification.title}</h2>
                      {!notification.read_at && <Badge tone="amber">Yeni</Badge>}
                    </div>
                    {notification.body && <p className="mt-1 text-sm leading-6 text-bozok-muted">{notification.body}</p>}
                    <p className="mt-2 text-xs text-bozok-muted">{formatDate(notification.created_at)}</p>
                    <Button
                      className="mt-3"
                      type="button"
                      variant="ghost"
                      disabled={
                        openingId === notification.id ||
                        (!notificationDestination(notification) && Boolean(notification.read_at))
                      }
                      onClick={() => void openNotification(notification)}
                    >
                      {openingId === notification.id
                        ? 'Açılıyor...'
                        : notificationDestination(notification)
                          ? 'İlgili sayfayı aç'
                          : notification.read_at
                            ? 'Okundu'
                            : 'Okundu işaretle'}
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && (
        <p className="mt-5 text-xs leading-5 text-bozok-muted">
          {notifications.filter((notification) => !notification.read_at).length} okunmamış bildirim
          {' · '}0012 migration’ı davet kabul/ret sonuçlarını gönderen kişiye bildirir.
        </p>
      )}
    </main>
  );
};
