import { describe, expect, it } from 'vitest';
import {
  formatPlayerCode,
  isNotificationType,
  isPlayerCode,
  parseAuthUserId,
  parseProfileId,
  type Friendship,
  type ProfileId,
  type TeamInvitation,
  type TeamMembership,
  type UserBlock,
} from '../types/social';
import {
  canSendTeamInvitation,
  canStartDirectConversation,
  canCreateTeamMembership,
  canRequestFriendship,
  getFriendshipTransition,
  getTeamInvitationTransition,
  isConversationMember,
  validatePlayerSearch,
} from './socialDomain';

const requester = parseProfileId('profile_requester');
const addressee = parseProfileId('profile_addressee');
const otherProfile = parseProfileId('profile_other');
const authUserId = parseAuthUserId('00000000-0000-4000-8000-000000000001');
const playerCode = formatPlayerCode('a1b2c3');

function friendship(status: Friendship['status']): Friendship {
  return {
    id: 'friendship-one',
    requesterProfileId: requester,
    addresseeProfileId: addressee,
    status,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('social domain models', () => {
  it('formats and validates stable player-code display values', () => {
    expect(playerCode).toBe('CA-A1B2C3');
    expect(isPlayerCode(playerCode)).toBe(true);
    expect(isPlayerCode('CA-12')).toBe(false);
    expect(() => formatPlayerCode('123')).toThrow();
  });

  it('keeps domain profile IDs and Auth UUIDs as distinct types', () => {
    const identity = {
      profileId: requester,
      authUserId,
      playerCode,
    };
    expect(identity.profileId).toBe('profile_requester');
    expect(identity.authUserId).toBe('00000000-0000-4000-8000-000000000001');
    expect(() => parseAuthUserId('profile_requester')).toThrow();

    // @ts-expect-error Auth UUIDs cannot be used as domain profile IDs.
    const invalidProfileId: ProfileId = identity.authUserId;
    expect(invalidProfileId).toBe(identity.authUserId);
  });

  it('rejects self, duplicate, and blocked friendship requests', () => {
    expect(canRequestFriendship(requester, requester, [], [])).toBe(false);
    expect(canRequestFriendship(requester, addressee, [friendship('pending')], [])).toBe(false);
    expect(canRequestFriendship(requester, addressee, [friendship('accepted')], [])).toBe(false);

    const block: UserBlock = {
      blockerProfileId: addressee,
      blockedProfileId: requester,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(canRequestFriendship(requester, addressee, [], [block])).toBe(false);
    expect(canRequestFriendship(requester, addressee, [friendship('rejected')], [])).toBe(true);
    expect(canSendTeamInvitation(requester, addressee, [block])).toBe(false);
    expect(canStartDirectConversation(requester, addressee, 'everyone', false, [block])).toBe(false);
  });

  it('respects direct-message privacy preferences and blocks', () => {
    expect(canStartDirectConversation(requester, addressee, 'everyone', false, [])).toBe(true);
    expect(canStartDirectConversation(requester, addressee, 'friends', true, [])).toBe(true);
    expect(canStartDirectConversation(requester, addressee, 'friends', false, [])).toBe(false);
    expect(canStartDirectConversation(requester, addressee, 'nobody', true, [])).toBe(false);
    expect(canSendTeamInvitation(requester, requester, [])).toBe(false);
  });

  it('allows only the proper participants to make friendship transitions', () => {
    const pending = friendship('pending');
    expect(getFriendshipTransition(pending, addressee, 'accept')).toBe('accepted');
    expect(getFriendshipTransition(pending, addressee, 'reject')).toBe('rejected');
    expect(getFriendshipTransition(pending, requester, 'cancel')).toBe('cancelled');
    expect(getFriendshipTransition(pending, requester, 'accept')).toBeNull();
    expect(getFriendshipTransition(pending, otherProfile, 'block')).toBeNull();
    expect(getFriendshipTransition(friendship('accepted'), addressee, 'remove')).toBe('cancelled');
  });

  it('allows memberships in different teams but prevents an active duplicate', () => {
    const membership: TeamMembership = {
      teamId: 'team-one',
      profileId: requester,
      role: 'member',
      rosterStatus: 'starter',
      status: 'active',
      invitedByAuthUserId: authUserId,
      requestedAt: '2026-01-01T00:00:00.000Z',
      joinedAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };
    expect(canCreateTeamMembership('team-one', requester, [membership])).toBe(false);
    expect(canCreateTeamMembership('team-two', requester, [membership])).toBe(true);
    expect(canCreateTeamMembership('team-one', addressee, [membership])).toBe(true);
  });

  it('permits team-invitation responses only from the invitee', () => {
    const invitation: TeamInvitation = {
      teamId: 'team-one',
      inviterProfileId: requester,
      inviteeProfileId: addressee,
      status: 'pending',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(getTeamInvitationTransition(invitation, addressee, 'accept')).toBe('accepted');
    expect(getTeamInvitationTransition(invitation, addressee, 'reject')).toBe('rejected');
    expect(getTeamInvitationTransition(invitation, requester, 'accept')).toBeNull();
    expect(getTeamInvitationTransition(invitation, requester, 'cancel')).toBe('cancelled');
    expect(
      getTeamInvitationTransition({ ...invitation, status: 'rejected' }, addressee, 'accept')
    ).toBeNull();
  });

  it('checks conversation membership by conversation and profile', () => {
    const members = [
      { conversationId: 'conversation-one', profileId: requester, joinedAt: '2026-01-01' },
      { conversationId: 'conversation-two', profileId: addressee, joinedAt: '2026-01-01' },
    ];
    expect(isConversationMember('conversation-one', requester, members)).toBe(true);
    expect(isConversationMember('conversation-one', addressee, members)).toBe(false);
    expect(isConversationMember('conversation-unknown', requester, members)).toBe(false);
  });

  it('recognizes only declared notification types', () => {
    expect(isNotificationType('friend_request')).toBe(true);
    expect(isNotificationType('private_message')).toBe(true);
    expect(isNotificationType('unknown_event')).toBe(false);
  });

  it('validates search minimums, page limits, and exact player codes', () => {
    expect(validatePlayerSearch('a', 24, 0)).toContain('en az');
    expect(validatePlayerSearch('CA-A1B2C3', 24, 0)).toBeNull();
    expect(validatePlayerSearch('player', 51, 0)).toContain('Sayfa boyutu');
    expect(validatePlayerSearch('player', 24, -1)).toContain('Arama başlangıcı');
    expect(validatePlayerSearch('  player  ', 24, 0)).toBeNull();
  });
});
