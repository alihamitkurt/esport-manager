import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { isPlayerCode, type PlayerCode } from '../types/social';

export interface FriendshipIdentity {
  profile_id: string;
  player_code: PlayerCode;
}
export interface FriendshipRow {
  friendship_id: string;
  relationship: 'friend' | 'incoming' | 'outgoing';
  player_code: PlayerCode;
  username: string | null;
  nickname: string | null;
  avatar_url: string | null;
  created_at: string;
  presence_key: string | null;
}

function client() {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  return supabase;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function field(row: Record<string, unknown>, key: string): string {
  if (typeof row[key] !== 'string') throw new Error(`Supabase yanıtında ${key} alanı eksik.`);
  return row[key] as string;
}
function nullable(row: Record<string, unknown>, key: string): string | null {
  if (row[key] === null || typeof row[key] === 'string') return row[key] as string | null;
  throw new Error(`Supabase yanıtındaki ${key} alanı geçersiz.`);
}
function rows(data: unknown): Record<string, unknown>[] {
  if (!Array.isArray(data)) throw new Error('Arkadaş listesi beklenen biçimde değil.');
  return data.map((item) => {
    if (!record(item)) throw new Error('Arkadaş listesinde geçersiz kayıt var.');
    return item;
  });
}
function mapRow(row: Record<string, unknown>): FriendshipRow {
  const relationship = field(row, 'relationship');
  const code = field(row, 'player_code');
  const avatar = nullable(row, 'avatar_url');
  const presenceKey = nullable(row, 'presence_key');
  if (
    !['friend', 'incoming', 'outgoing'].includes(relationship) ||
    !isPlayerCode(code) ||
    (avatar && !/^https?:\/\//i.test(avatar)) ||
    (relationship === 'friend' && !presenceKey) ||
    (relationship !== 'friend' && presenceKey !== null)
  ) throw new Error('Supabase arkadaşlık yanıtı geçersiz.');
  return {
    friendship_id: field(row, 'friendship_id'),
    relationship: relationship as FriendshipRow['relationship'],
    player_code: code,
    username: nullable(row, 'username'),
    nickname: nullable(row, 'nickname'),
    avatar_url: avatar,
    created_at: field(row, 'created_at'),
    presence_key: presenceKey,
  };
}
export async function ensureFriendshipIdentity(): Promise<FriendshipIdentity> {
  const { data, error } = await client().rpc('ensure_my_profile');
  if (error) throw error;
  const result = rows(data);
  if (!result.length) throw new Error('Oyuncu kimliğin oluşturulamadı.');
  const profileId = field(result[0], 'profile_id');
  const playerCode = field(result[0], 'player_code');
  if (!isPlayerCode(playerCode)) throw new Error('Oyuncu kodun geçersiz.');
  return { profile_id: profileId, player_code: playerCode };
}
export async function listMyFriendships(): Promise<FriendshipRow[]> {
  const { data, error } = await client().rpc('list_my_friendships');
  if (error) throw error;
  return rows(data).map(mapRow);
}
export async function sendFriendRequest(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  if (!isPlayerCode(normalized)) throw new Error('Oyuncu kodu CA-XXXXXX biçiminde olmalıdır.');
  const { error } = await client().rpc('send_friend_request', { p_player_code: normalized });
  if (error) throw error;
}
export async function respondToFriendRequest(id: string, accept: boolean): Promise<void> {
  const { error } = await client().rpc('respond_to_friend_request', { p_friendship_id: id, p_accept: accept });
  if (error) throw error;
}
export async function cancelFriendRequest(id: string): Promise<void> {
  const { error } = await client().rpc('cancel_friend_request', { p_friendship_id: id });
  if (error) throw error;
}
export async function removeFriend(id: string): Promise<void> {
  const { error } = await client().rpc('remove_friend', { p_friendship_id: id });
  if (error) throw error;
}

export async function subscribeToFriendPresence(
  ownProfileId: string,
  friendProfileIds: string[],
  onChange: (onlineProfileIds: Set<string>) => void,
): Promise<() => void> {
  const supabaseClient = client();
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) throw error;
  if (!session) throw new Error('Çevrimiçi durumunu görmek için giriş yapmalısın.');
  await supabaseClient.realtime.setAuth(session.access_token);

  const channels: RealtimeChannel[] = [];
  const online = new Set<string>();
  let closed = false;

  const update = (profileId: string, channel: RealtimeChannel) => {
    if (closed) return;
    const active = Object.keys(channel.presenceState()).length > 0;
    if (active) online.add(profileId);
    else online.delete(profileId);
    onChange(new Set(online));
  };

  const watch = (profileId: string, publish: boolean) => {
    const channel = supabaseClient.channel(`friend-presence:${profileId}`, {
      config: { private: true, presence: { key: ownProfileId } },
    });
    channel.on('presence', { event: 'sync' }, () => update(profileId, channel));
    channels.push(channel);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED' && publish) {
        void channel.track({ profile_id: ownProfileId, online_at: new Date().toISOString() });
      }
      if (status === 'SUBSCRIBED') update(profileId, channel);
    });
  };

  watch(ownProfileId, true);
  [...new Set(friendProfileIds)].filter((id) => id && id !== ownProfileId).forEach((id) => watch(id, false));

  return () => {
    closed = true;
    channels.forEach((channel) => { void supabaseClient.removeChannel(channel); });
  };
}
