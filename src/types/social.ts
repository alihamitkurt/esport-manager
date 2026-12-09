declare const profileIdBrand: unique symbol;
declare const authUserIdBrand: unique symbol;
declare const playerCodeBrand: unique symbol;

export type ProfileId = string & { readonly [profileIdBrand]: 'ProfileId' };
export type AuthUserId = string & { readonly [authUserIdBrand]: 'AuthUserId' };
export type PlayerCode = string & { readonly [playerCodeBrand]: 'PlayerCode' };

export function parseProfileId(value: string): ProfileId {
  if (!value.trim()) throw new Error('Profil kimliği boş olamaz.');
  return value as ProfileId;
}

export function parseAuthUserId(value: string): AuthUserId {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) {
    throw new Error('Auth kullanıcı kimliği geçerli bir UUID olmalıdır.');
  }
  return value as AuthUserId;
}

export function formatPlayerCode(suffix: string): PlayerCode {
  const normalizedSuffix = suffix.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalizedSuffix)) {
    throw new Error('Oyuncu kodu eki 6 harf veya rakamdan oluşmalıdır.');
  }
  return `CA-${normalizedSuffix}` as PlayerCode;
}

export function isPlayerCode(value: unknown): value is PlayerCode {
  return typeof value === 'string' && /^CA-[A-Z0-9]{6}$/.test(value);
}

export interface PlayerIdentity {
  profileId: ProfileId;
  authUserId: AuthUserId;
  playerCode: PlayerCode;
}

export interface PlayerPrivacySettings {
  isPublic: boolean;
  showRealName: boolean;
  showUniversity: boolean;
  showGameAccounts: boolean;
  showSocialLinks: boolean;
  showTeams: boolean;
  showAchievements: boolean;
  allowMessagesFrom: 'everyone' | 'friends' | 'nobody';
  showOnlineStatus: boolean;
  showLastSeen: boolean;
}

export interface PublicPlayerGameAccount {
  gameId?: string | null;
  game: string;
  inGameName: string;
  rank: string;
  division?: string | null;
  lpRrElo?: string | null;
  primaryRole?: string | null;
  secondaryRole?: string | null;
}

export interface PublicPlayerSocialLink {
  platform: string;
  url: string;
}

export interface PublicPlayerProfileRow {
  profile_id: ProfileId;
  username: string | null;
  nickname: string;
  avatar_path: string | null;
  bio: string;
  full_name: string | null;
  university_name: string | null;
  game_accounts: PublicPlayerGameAccount[];
  social_links: PublicPlayerSocialLink[];
}

export interface PublicPlayerTeam {
  teamId: string;
  name: string;
  tag?: string | null;
  gameName: string;
}

export interface PlayerAchievement {
  id: string;
  title: string;
  description?: string;
  achievedAt?: string;
}

export interface PlayerStatistics {
  matchesPlayed: number;
  wins: number;
  losses: number;
  tournamentsPlayed: number;
}

export interface PublicPlayerProfile {
  profileId: ProfileId;
  username: string | null;
  nickname: string;
  avatarPath: string | null;
  bio: string;
  fullName?: string | null;
  universityName?: string | null;
  gameAccounts?: PublicPlayerGameAccount[];
  socialLinks?: PublicPlayerSocialLink[];
  teams?: PublicPlayerTeam[];
  achievements?: PlayerAchievement[];
  statistics?: PlayerStatistics;
}

export interface PlayerSearchFilters {
  universityId?: string;
  gameId?: string;
  rank?: string;
  role?: string;
}

export interface PlayerSearchRequest {
  query: string;
  filters?: PlayerSearchFilters;
  limit: number;
  offset: number;
}

export interface PlayerSearchResult {
  profileId: ProfileId;
  playerCode: PlayerCode;
  username: string | null;
  nickname: string;
  universityName?: string | null;
  gameAccounts?: PublicPlayerGameAccount[];
}

export const FRIENDSHIP_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'cancelled',
  'blocked',
] as const;
export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number];
// The blocked state is derived from user_blocks; it is not stored in a friendship row.
export type StoredFriendshipStatus = Exclude<FriendshipStatus, 'blocked'>;

export interface Friendship {
  id: string;
  requesterProfileId: ProfileId;
  addresseeProfileId: ProfileId;
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
  respondedAt?: string | null;
  blockedByProfileId?: ProfileId;
}

export interface NotificationPreferences {
  friendRequests: boolean;
  teamInvitations: boolean;
  privateMessages: boolean;
  tournamentUpdates: boolean;
  matchReminders: boolean;
  universityEvents: boolean;
}

export interface FriendshipRow {
  id: string;
  requester_profile_id: ProfileId;
  addressee_profile_id: ProfileId;
  status: StoredFriendshipStatus;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
}

export interface UserBlock {
  blockerProfileId: ProfileId;
  blockedProfileId: ProfileId;
  createdAt: string;
}

export type TeamMembershipRole = 'captain' | 'member';
export type TeamRosterStatus = 'starter' | 'substitute';
export type TeamMembershipStatus =
  | 'pending'
  | 'invited'
  | 'active'
  | 'rejected'
  | 'left'
  | 'removed'
  | 'cancelled';

export interface TeamMembership {
  teamId: string;
  profileId: ProfileId;
  role: TeamMembershipRole;
  rosterStatus: TeamRosterStatus;
  status: TeamMembershipStatus;
  invitedByAuthUserId: AuthUserId | null;
  requestedAt: string;
  joinedAt: string | null;
  updatedAt: string;
}

export interface TeamMembershipRow {
  team_id: string;
  profile_id: ProfileId;
  role: TeamMembershipRole;
  roster_status: TeamRosterStatus;
  status: TeamMembershipStatus;
  invited_by: AuthUserId | null;
  requested_at: string;
  joined_at: string | null;
  updated_at: string;
}

export type TeamInvitationStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface TeamInvitation {
  teamId: string;
  inviterProfileId: ProfileId;
  inviteeProfileId: ProfileId;
  status: TeamInvitationStatus;
  createdAt: string;
  respondedAt?: string | null;
}

export type TeamInvitationAction = 'accept' | 'reject' | 'cancel';

export type ConversationType = 'direct' | 'team';

export interface Conversation {
  id: string;
  type: ConversationType;
  createdByProfileId: ProfileId;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMember {
  conversationId: string;
  profileId: ProfileId;
  joinedAt: string;
  lastReadAt?: string | null;
  mutedAt?: string | null;
}

export interface Message {
  id: string;
  conversationId: string;
  senderProfileId: ProfileId;
  content: string;
  createdAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
}

export const NOTIFICATION_TYPES = [
  'friend_request',
  'friend_request_accepted',
  'team_invitation',
  'team_invitation_accepted',
  'team_invitation_rejected',
  'private_message',
  'team_removed',
  'captain_transferred',
  'tournament_invitation',
  'tournament_application_accepted',
  'upcoming_match',
  'university_event',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationEntityType =
  | 'profile'
  | 'team'
  | 'tournament'
  | 'match'
  | 'event'
  | 'conversation';

export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface Notification {
  id: string;
  recipientProfileId: ProfileId;
  actorProfileId: ProfileId | null;
  type: NotificationType;
  entityType: NotificationEntityType | null;
  entityId: string | null;
  payload: JsonObject;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationRow {
  id: string;
  user_id: AuthUserId;
  type: string;
  title: string;
  body: string | null;
  payload: JsonObject;
  read_at: string | null;
  created_at: string;
}

export function isNotificationType(value: unknown): value is NotificationType {
  return (
    typeof value === 'string' &&
    NOTIFICATION_TYPES.some((notificationType) => notificationType === value)
  );
}
