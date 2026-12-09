import type {
  ConversationMember,
  Friendship,
  FriendshipStatus,
  ProfileId,
  TeamInvitation,
  TeamInvitationAction,
  TeamInvitationStatus,
  TeamMembership,
  UserBlock,
} from '../types/social';
import { isPlayerCode } from '../types/social';

export const MIN_PLAYER_SEARCH_QUERY_LENGTH = 2;
export const MAX_PLAYER_SEARCH_QUERY_LENGTH = 80;
export const MAX_PLAYER_SEARCH_LIMIT = 50;
export const MAX_PLAYER_SEARCH_OFFSET = 10_000;

export function validatePlayerSearch(query: string, limit: number, offset: number): string | null {
  const normalizedQuery = query.trim();
  if (
    normalizedQuery.length < MIN_PLAYER_SEARCH_QUERY_LENGTH &&
    !isPlayerCode(normalizedQuery.toUpperCase())
  ) {
    return `Arama en az ${MIN_PLAYER_SEARCH_QUERY_LENGTH} karakter olmalıdır.`;
  }
  if (normalizedQuery.length > MAX_PLAYER_SEARCH_QUERY_LENGTH) {
    return `Arama en fazla ${MAX_PLAYER_SEARCH_QUERY_LENGTH} karakter olabilir.`;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PLAYER_SEARCH_LIMIT) {
    return `Sayfa boyutu 1 ile ${MAX_PLAYER_SEARCH_LIMIT} arasında olmalıdır.`;
  }
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_PLAYER_SEARCH_OFFSET) {
    return `Arama başlangıcı 0 ile ${MAX_PLAYER_SEARCH_OFFSET} arasında olmalıdır.`;
  }
  return null;
}

function isSamePair(
  firstProfileId: ProfileId,
  secondProfileId: ProfileId,
  requesterProfileId: ProfileId,
  addresseeProfileId: ProfileId
): boolean {
  return (
    (firstProfileId === requesterProfileId && secondProfileId === addresseeProfileId) ||
    (firstProfileId === addresseeProfileId && secondProfileId === requesterProfileId)
  );
}

export function canRequestFriendship(
  requesterProfileId: ProfileId,
  addresseeProfileId: ProfileId,
  friendships: Friendship[],
  blocks: UserBlock[]
): boolean {
  if (requesterProfileId === addresseeProfileId) return false;
  if (
    blocks.some((block) =>
      isSamePair(
        requesterProfileId,
        addresseeProfileId,
        block.blockerProfileId,
        block.blockedProfileId
      )
    )
  ) {
    return false;
  }
  return !friendships.some(
    (friendship) =>
      isSamePair(
        requesterProfileId,
        addresseeProfileId,
        friendship.requesterProfileId,
        friendship.addresseeProfileId
      ) &&
      (friendship.status === 'pending' ||
        friendship.status === 'accepted' ||
        friendship.status === 'blocked')
  );
}

export function canSendTeamInvitation(
  inviterProfileId: ProfileId,
  inviteeProfileId: ProfileId,
  blocks: UserBlock[]
): boolean {
  if (inviterProfileId === inviteeProfileId) return false;
  return !blocks.some((block) =>
    isSamePair(
      inviterProfileId,
      inviteeProfileId,
      block.blockerProfileId,
      block.blockedProfileId
    )
  );
}

export function canStartDirectConversation(
  senderProfileId: ProfileId,
  recipientProfileId: ProfileId,
  allowMessagesFrom: 'everyone' | 'friends' | 'nobody',
  areFriends: boolean,
  blocks: UserBlock[]
): boolean {
  if (senderProfileId === recipientProfileId) return false;
  if (
    blocks.some((block) =>
      isSamePair(
        senderProfileId,
        recipientProfileId,
        block.blockerProfileId,
        block.blockedProfileId
      )
    )
  ) {
    return false;
  }
  return allowMessagesFrom === 'everyone' || (allowMessagesFrom === 'friends' && areFriends);
}

export type FriendshipAction = 'accept' | 'reject' | 'cancel' | 'remove' | 'block';

export function getFriendshipTransition(
  friendship: Friendship,
  actorProfileId: ProfileId,
  action: FriendshipAction
): FriendshipStatus | null {
  const isRequester = actorProfileId === friendship.requesterProfileId;
  const isAddressee = actorProfileId === friendship.addresseeProfileId;
  if ((!isRequester && !isAddressee) || friendship.status === 'blocked') return null;

  if (action === 'block') return 'blocked';
  if (friendship.status === 'pending') {
    if (action === 'accept' && isAddressee) return 'accepted';
    if (action === 'reject' && isAddressee) return 'rejected';
    if (action === 'cancel' && isRequester) return 'cancelled';
    return null;
  }
  if (friendship.status === 'accepted' && action === 'remove') return 'cancelled';
  return null;
}

export function canCreateTeamMembership(
  teamId: string,
  profileId: ProfileId,
  memberships: TeamMembership[]
): boolean {
  return !memberships.some(
    (membership) =>
      membership.teamId === teamId &&
      membership.profileId === profileId &&
      ['pending', 'invited', 'active'].includes(membership.status)
  );
}

export function getTeamInvitationTransition(
  invitation: TeamInvitation,
  actorProfileId: ProfileId,
  action: TeamInvitationAction
): TeamInvitationStatus | null {
  if (invitation.status !== 'pending') return null;
  if (action === 'cancel' && actorProfileId === invitation.inviterProfileId) {
    return 'cancelled';
  }
  if (actorProfileId !== invitation.inviteeProfileId) return null;
  if (action === 'accept') return 'accepted';
  if (action === 'reject') return 'rejected';
  return null;
}

export function isConversationMember(
  conversationId: string,
  profileId: ProfileId,
  members: ConversationMember[]
): boolean {
  return members.some(
    (member) => member.conversationId === conversationId && member.profileId === profileId
  );
}
