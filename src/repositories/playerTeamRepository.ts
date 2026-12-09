import { supabase } from '../lib/supabase';
import type { PlayerAccountProfile } from '../types/accountProfile';
import { isPlayerCode, type PlayerCode } from '../types/social';

export interface PlayerIdentityRow {
  profile_id: string;
  player_code: PlayerCode;
}

export interface PlayerTeamMembershipRow {
  team_id: string;
  team_name: string;
  tag: string | null;
  game_id: string;
  game_name: string;
  description: string;
  logo_path: string | null;
  visibility: string;
  team_status: string;
  membership_role: 'captain' | 'member' | 'manager';
  roster_status: string;
  membership_status: 'active' | 'invited';
  requested_at: string;
  joined_at: string | null;
}

export interface TeamMemberRow {
  player_code: PlayerCode;
  username: string | null;
  nickname: string | null;
  role: 'captain' | 'member';
  roster_status: string;
  joined_at: string | null;
}

export interface TeamGame {
  id: string;
  name: string;
}

export interface MyTournamentRow {
  tournament_id: string;
  tournament_name: string;
  game_name: string;
  starts_at: string | null;
  tournament_status: string;
  entry_type: 'individual' | 'team';
  participation_status: 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'disqualified';
  team_name: string | null;
  applied_at: string;
}

export interface PlayerSearchRow {
  player_code: PlayerCode;
  username: string | null;
  nickname: string | null;
}

export interface PendingInvitationRow {
  player_code: PlayerCode;
  username: string | null;
  nickname: string | null;
  avatar_url: string | null;
  requested_at: string;
  status: 'invited';
}

export interface TeamNotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export const NOTIFICATIONS_CHANGED_EVENT = 'esport-manager:notifications-changed';

function getClient() {
  if (!supabase) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }
  return supabase;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getString(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error(`Supabase yanıtında ${key} alanı eksik.`);
  return value;
}

function getNullableString(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value === null || typeof value === 'string') return value;
  throw new Error(`Supabase yanıtındaki ${key} alanı geçersiz.`);
}

function getRows(data: unknown, description: string): Record<string, unknown>[] {
  if (!Array.isArray(data)) throw new Error(`${description} yanıtı beklenen biçimde değil.`);
  return data.map((row) => {
    if (!isRecord(row)) throw new Error(`${description} yanıtında geçersiz bir satır var.`);
    return row;
  });
}

async function callRpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const client = getClient();
  const { data, error } = args
    ? await client.rpc(name, args)
    : await client.rpc(name);
  if (error) throw error;
  return data;
}

function mapIdentity(row: Record<string, unknown>): PlayerIdentityRow {
  const playerCode = getString(row, 'player_code');
  if (!isPlayerCode(playerCode)) throw new Error('Supabase geçersiz oyuncu kodu döndürdü.');
  return {
    profile_id: getString(row, 'profile_id'),
    player_code: playerCode,
  };
}

function mapMembership(row: Record<string, unknown>): PlayerTeamMembershipRow {
  const role = getString(row, 'membership_role');
  const status = getString(row, 'membership_status');
  if (
    (role !== 'captain' && role !== 'member' && role !== 'manager') ||
    (status !== 'active' && status !== 'invited')
  ) {
    throw new Error('Supabase takım üyeliği yanıtı geçersiz.');
  }
  return {
    team_id: getString(row, 'team_id'),
    team_name: getString(row, 'team_name'),
    tag: getNullableString(row, 'tag'),
    game_id: getString(row, 'game_id'),
    game_name: getString(row, 'game_name'),
    description: getString(row, 'description'),
    logo_path: getNullableString(row, 'logo_path'),
    visibility: getString(row, 'visibility'),
    team_status: getString(row, 'team_status'),
    membership_role: role,
    roster_status: getString(row, 'roster_status'),
    membership_status: status,
    requested_at: getString(row, 'requested_at'),
    joined_at: getNullableString(row, 'joined_at'),
  };
}

function mapTeamMember(row: Record<string, unknown>): TeamMemberRow {
  const playerCode = getString(row, 'player_code');
  const role = getString(row, 'role');
  if (!isPlayerCode(playerCode) || (role !== 'captain' && role !== 'member')) {
    throw new Error('Supabase takım üyesi yanıtı geçersiz.');
  }
  return {
    player_code: playerCode,
    username: getNullableString(row, 'username'),
    nickname: getNullableString(row, 'nickname'),
    role,
    roster_status: getString(row, 'roster_status'),
    joined_at: getNullableString(row, 'joined_at'),
  };
}

function mapPlayerSearchResult(row: Record<string, unknown>): PlayerSearchRow {
  const playerCode = getString(row, 'player_code');
  if (!isPlayerCode(playerCode)) throw new Error('Supabase geçersiz oyuncu kodu döndürdü.');
  return {
    player_code: playerCode,
    username: getNullableString(row, 'username'),
    nickname: getNullableString(row, 'nickname'),
  };
}

function mapNotification(row: Record<string, unknown>): TeamNotificationRow {
  const payload = row.payload;
  return {
    id: getString(row, 'id'),
    type: getString(row, 'type'),
    title: getString(row, 'title'),
    body: getNullableString(row, 'body'),
    payload: isRecord(payload) ? payload : {},
    read_at: getNullableString(row, 'read_at'),
    created_at: getString(row, 'created_at'),
  };
}

export function createPlayerTeamId(): string {
  const randomUUID = globalThis.crypto?.randomUUID;
  if (!randomUUID) throw new Error('Bu tarayıcı güvenli takım kimliği üretemiyor.');
  return `team_${randomUUID.call(globalThis.crypto).replace(/-/g, '').toLowerCase()}`;
}

export async function ensureMyPlayerIdentity(): Promise<PlayerIdentityRow> {
  const rows = getRows(await callRpc('ensure_my_profile'), 'Profil oluşturma');
  if (rows.length === 0) throw new Error('Oyuncu profili oluşturulamadı.');
  return mapIdentity(rows[0]);
}

export async function listMyPlayerTeams(): Promise<PlayerTeamMembershipRow[]> {
  const [membershipRows, managedRows] = await Promise.all([
    callRpc('list_my_team_memberships'),
    callRpc('list_managed_team_memberships'),
  ]);
  const memberships = getRows(membershipRows, 'Takım listesi').map(mapMembership);
  const managedTeams = getRows(managedRows, 'Yönetilen takım listesi').map(mapMembership);
  const teamsById = new Map(memberships.map((membership) => [membership.team_id, membership]));
  for (const team of managedTeams) {
    if (!teamsById.has(team.team_id)) teamsById.set(team.team_id, team);
  }
  return [...teamsById.values()];
}

export async function listActiveTeamGames(): Promise<TeamGame[]> {
  const { data, error } = await getClient()
    .from('games')
    .select('id,name,is_active')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) throw error;
  return getRows(data, 'Oyun listesi').map((row) => ({
    id: getString(row, 'id'),
    name: getString(row, 'name'),
  }));
}

export async function createPlayerTeam(input: {
  teamId: string;
  name: string;
  gameId: string;
  tag: string | null;
  description: string;
  logoPath?: string | null;
}): Promise<void> {
  const rows = getRows(await callRpc('create_player_team', {
    p_team_id: input.teamId,
    p_name: input.name,
    p_game_id: input.gameId,
    p_tag: input.tag,
    p_description: input.description,
    p_logo_path: input.logoPath ?? null,
  }), 'Takım oluşturma');
  if (rows.length === 0 || getString(rows[0], 'team_id') !== input.teamId) {
    throw new Error('Supabase takım oluşturma işlemini doğrulayamadı.');
  }
}

export async function updatePlayerTeam(input: {
  teamId: string;
  name: string;
  gameId: string;
  tag: string | null;
  description: string;
  logoPath: string | null;
}): Promise<void> {
  const rows = getRows(await callRpc('update_player_team', {
    p_team_id: input.teamId,
    p_name: input.name,
    p_game_id: input.gameId,
    p_tag: input.tag,
    p_description: input.description,
    p_logo_path: input.logoPath,
  }), 'Takım güncelleme');
  if (rows.length === 0 || getString(rows[0], 'team_id') !== input.teamId) {
    throw new Error('Supabase takım güncelleme işlemini doğrulayamadı.');
  }
}

export async function listPlayerTeamMembers(teamId: string): Promise<TeamMemberRow[]> {
  const rows = getRows(await callRpc('list_team_members', { p_team_id: teamId }), 'Takım üyeleri');
  return rows.map(mapTeamMember);
}

export async function listPendingTeamInvitations(teamId: string): Promise<PendingInvitationRow[]> {
  const rows = getRows(
    await callRpc('list_pending_team_invitations', { p_team_id: teamId }),
    'Bekleyen davetler'
  );
  return rows.map((row) => {
    const playerCode = getString(row, 'player_code');
    const status = getString(row, 'status');
    const avatarUrl = getNullableString(row, 'avatar_url');
    if (!isPlayerCode(playerCode) || status !== 'invited') {
      throw new Error('Supabase bekleyen davet yanıtı geçersiz.');
    }
    return {
      player_code: playerCode,
      username: getNullableString(row, 'username'),
      nickname: getNullableString(row, 'nickname'),
      avatar_url: avatarUrl,
      requested_at: getString(row, 'requested_at'),
      status,
    };
  });
}

export async function searchPlayerByCode(playerCode: string): Promise<PlayerSearchRow | null> {
  const normalizedCode = playerCode.trim().toUpperCase();
  if (!isPlayerCode(normalizedCode)) {
    throw new Error('Oyuncu kodu CA-XXXXXX biçiminde olmalıdır.');
  }
  const rows = getRows(
    await callRpc('search_players_by_code', { p_player_code: normalizedCode }),
    'Oyuncu arama'
  );
  return rows.length === 0 ? null : mapPlayerSearchResult(rows[0]);
}

export async function invitePlayerToTeam(teamId: string, playerCode: PlayerCode): Promise<void> {
  await callRpc('invite_player_to_team', {
    p_team_id: teamId,
    p_player_code: playerCode,
  });
}

export async function cancelPlayerTeamInvitation(
  teamId: string,
  playerCode: PlayerCode
): Promise<void> {
  await callRpc('cancel_team_invitation', {
    p_team_id: teamId,
    p_player_code: playerCode,
  });
}

export async function respondToTeamInvitation(
  teamId: string,
  response: 'accept' | 'reject'
): Promise<void> {
  await callRpc(
    response === 'accept' ? 'accept_team_invitation' : 'reject_team_invitation',
    { p_team_id: teamId }
  );
}

export async function removePlayerFromTeam(teamId: string, playerCode: PlayerCode): Promise<void> {
  await callRpc('remove_team_member', {
    p_team_id: teamId,
    p_player_code: playerCode,
  });
}

export async function transferPlayerTeamCaptain(
  teamId: string,
  playerCode: PlayerCode
): Promise<void> {
  await callRpc('transfer_team_captain', {
    p_team_id: teamId,
    p_player_code: playerCode,
  });
}

const logoMimeTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export async function uploadPrivateTeamLogo(teamId: string, file: File): Promise<string> {
  const extension = logoMimeTypes[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) {
    throw new Error('Logo JPEG, PNG veya WebP olmalı ve 5 MB boyutunu aşmamalıdır.');
  }
  const path = `team/${teamId}/${globalThis.crypto.randomUUID()}.${extension}`;
  const { error } = await getClient()
    .storage
    .from('esport-manager-private')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function getPrivateTeamLogoUrl(path: string): Promise<string> {
  const { data, error } = await getClient()
    .storage
    .from('esport-manager-private')
    .createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function subscribeToMyNotifications(onChange: () => void): Promise<() => void> {
  const client = getClient();
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  const userId = data.user?.id;
  if (!userId) throw new Error('Bildirimleri dinlemek için oturum açmalısın.');

  const channel = client
    .channel(`user:${userId}:notifications`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function listMyNotifications(): Promise<TeamNotificationRow[]> {
  const { data, error } = await getClient()
    .from('notifications')
    .select('id,type,title,body,payload,read_at,created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return getRows(data, 'Bildirim listesi').map(mapNotification);
}

export async function countUnreadNotifications(): Promise<number> {
  const { count, error } = await getClient()
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw error;
  if (count === null) throw new Error('Okunmamış bildirim sayısı alınamadı.');
  return count;
}

export async function markNotificationRead(notificationId: string): Promise<string> {
  const readAt = new Date().toISOString();
  const { error } = await getClient()
    .from('notifications')
    .update({ read_at: readAt })
    .eq('id', notificationId);
  if (error) throw error;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  }
  return readAt;
}

export async function markAllNotificationsRead(): Promise<string> {
  const readAt = new Date().toISOString();
  const { error } = await getClient()
    .from('notifications')
    .update({ read_at: readAt })
    .is('read_at', null);
  if (error) throw error;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  }
  return readAt;
}

export function getPlayerTeamErrorMessage(error: unknown): string {
  if (isRecord(error)) {
    const code = typeof error.code === 'string' ? error.code : '';
    const message = typeof error.message === 'string' ? error.message : '';
    if (
      ['PGRST202', 'PGRST205', '42883', '42P01'].includes(code) ||
      /could not find the function|schema cache|relation .* does not exist/i.test(message)
    ) {
      return 'Oyuncu takımları backend’i henüz hazır değil. Supabase projesine 0011 ve 0012 migration’ları uygulanmadan bu özellik çalışmaz.';
    }
    if (message) return message;
  }
  if (error instanceof Error) return error.message;
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
}


export async function saveMyPlayerProfile(profile: PlayerAccountProfile): Promise<PlayerIdentityRow> {
  const rows = getRows(await callRpc('save_my_player_profile', {
    p_username: profile.username,
    p_avatar_url: profile.avatarUrl || null,
    p_full_name: profile.fullName,
    p_university: profile.university,
    p_department: profile.department,
    p_bio: profile.bio,
    p_is_public: profile.privacy.visible,
    p_show_real_name: profile.privacy.showRealName,
    p_show_university: profile.privacy.showUniversity,
    p_show_game_accounts: profile.privacy.showGameAccounts,
    p_show_social_links: profile.privacy.showSocialLinks,
    p_games: profile.games,
    p_social_links: profile.socialLinks,
  }), 'Profil kaydetme');
  if (rows.length === 0) throw new Error('Profil kaydedildi ancak oyuncu kimliği doğrulanamadı.');
  return mapIdentity(rows[0]);
}


export async function listMyTournaments(): Promise<MyTournamentRow[]> {
  const rows = getRows(await callRpc('list_my_tournaments'), 'Turnuva geçmişi');
  return rows.map((row) => {
    const entryType = getString(row, 'entry_type');
    const participationStatus = getString(row, 'participation_status');
    if (
      (entryType !== 'individual' && entryType !== 'team') ||
      !['pending', 'approved', 'rejected', 'withdrawn', 'disqualified'].includes(participationStatus)
    ) {
      throw new Error('Supabase turnuva geçmişi yanıtı geçersiz.');
    }
    return {
      tournament_id: getString(row, 'tournament_id'),
      tournament_name: getString(row, 'tournament_name'),
      game_name: getString(row, 'game_name'),
      starts_at: getNullableString(row, 'starts_at'),
      tournament_status: getString(row, 'tournament_status'),
      entry_type: entryType,
      participation_status: participationStatus as MyTournamentRow['participation_status'],
      team_name: getNullableString(row, 'team_name'),
      applied_at: getString(row, 'applied_at'),
    };
  });
}
