import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatPlayerCode } from '../types/social';
import {
  createPlayerTeam,
  cancelPlayerTeamInvitation,
  countUnreadNotifications,
  ensureMyPlayerIdentity,
  getPlayerTeamErrorMessage,
  invitePlayerToTeam,
  listMyPlayerTeams,
  listPendingTeamInvitations,
  removePlayerFromTeam,
  respondToTeamInvitation,
  searchPlayerByCode,
  transferPlayerTeamCaptain,
  updatePlayerTeam,
} from './playerTeamRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}));

vi.mock('../lib/supabase', () => ({
  supabase: supabaseMock,
}));

describe('playerTeamRepository', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('uses the profile provisioning and membership listing RPCs', async () => {
    supabaseMock.rpc
      .mockResolvedValueOnce({
        data: [{ profile_id: 'player_a1', player_code: 'CA-A1B2C3' }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{
          team_id: 'team_0123456789abcdef0123456789abcdef',
          team_name: 'Campus Wolves',
          tag: 'CW',
          game_id: 'game_1',
          game_name: 'Valorant',
          description: '',
          logo_path: null,
          visibility: 'private',
          team_status: 'draft',
          membership_role: 'captain',
          roster_status: 'starter',
          membership_status: 'active',
          requested_at: '2026-01-01T00:00:00Z',
          joined_at: '2026-01-01T00:00:00Z',
        }],
        error: null,
      })
      .mockResolvedValueOnce({ data: [], error: null });

    await expect(ensureMyPlayerIdentity()).resolves.toEqual({
      profile_id: 'player_a1',
      player_code: 'CA-A1B2C3',
    });
    await expect(listMyPlayerTeams()).resolves.toMatchObject([
      {
        team_id: 'team_0123456789abcdef0123456789abcdef',
        team_name: 'Campus Wolves',
        membership_role: 'captain',
      },
    ]);
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'ensure_my_profile');
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'list_my_team_memberships');
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(3, 'list_managed_team_memberships');
  });

  it('includes authorized managed teams without representing them as memberships', async () => {
    supabaseMock.rpc
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({
        data: [{
          team_id: 'team_0123456789abcdef0123456789abcdef',
          team_name: 'Managed team',
          tag: null,
          game_id: 'game_1',
          game_name: 'Valorant',
          description: '',
          logo_path: null,
          visibility: 'private',
          team_status: 'draft',
          membership_role: 'manager',
          roster_status: 'starter',
          membership_status: 'active',
          requested_at: '2026-03-01T10:00:00Z',
          joined_at: null,
        }],
        error: null,
      });

    await expect(listMyPlayerTeams()).resolves.toMatchObject([{
      team_id: 'team_0123456789abcdef0123456789abcdef',
      membership_role: 'manager',
      membership_status: 'active',
    }]);
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'list_my_team_memberships');
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'list_managed_team_memberships');
  });

  it('sends exact RPC argument names when creating a team', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{ team_id: 'team_0123456789abcdef0123456789abcdef' }],
      error: null,
    });

    await createPlayerTeam({
      teamId: 'team_0123456789abcdef0123456789abcdef',
      name: 'Campus Wolves',
      gameId: 'valorant',
      tag: 'CW',
      description: 'Campus roster',
    });

    expect(supabaseMock.rpc).toHaveBeenCalledWith('create_player_team', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
      p_name: 'Campus Wolves',
      p_game_id: 'valorant',
      p_tag: 'CW',
      p_description: 'Campus roster',
      p_logo_path: null,
    });
  });

  it('normalizes and validates player codes before searching', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{ player_code: 'CA-A1B2C3', username: 'arena', nickname: 'Oyuncu' }],
      error: null,
    });

    await expect(searchPlayerByCode(' ca-a1b2c3 ')).resolves.toEqual({
      player_code: formatPlayerCode('A1B2C3'),
      username: 'arena',
      nickname: 'Oyuncu',
    });
    expect(supabaseMock.rpc).toHaveBeenCalledWith('search_players_by_code', {
      p_player_code: 'CA-A1B2C3',
    });

    await expect(searchPlayerByCode('CA-123')).rejects.toThrow('CA-XXXXXX');
    expect(supabaseMock.rpc).toHaveBeenCalledOnce();
  });

  it('reports an unapplied player-team migration without hiding the RPC error', async () => {
    const error = {
      code: 'PGRST202',
      message: 'Could not find the function public.list_my_team_memberships in the schema cache',
    };
    supabaseMock.rpc.mockResolvedValue({ data: null, error });

    await expect(listMyPlayerTeams()).rejects.toBe(error);
    expect(getPlayerTeamErrorMessage(error)).toContain('0011 ve 0012');
  });

  it('passes the invite RPC the selected team and validated player code', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: null });
    const code = formatPlayerCode('A1B2C3');

    await invitePlayerToTeam('team_0123456789abcdef0123456789abcdef', code);

    expect(supabaseMock.rpc).toHaveBeenCalledWith('invite_player_to_team', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
      p_player_code: code,
    });
  });

  it('uses the authorized RPC for outgoing invitation details and cancellation', async () => {
    supabaseMock.rpc
      .mockResolvedValueOnce({
        data: [{
          player_code: 'CA-A1B2C3',
          username: 'arena',
          nickname: 'Player One',
          avatar_url: 'https://example.invalid/avatar.png',
          requested_at: '2026-03-01T10:00:00Z',
          status: 'invited',
        }],
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: null });
    const teamId = 'team_0123456789abcdef0123456789abcdef';
    const code = formatPlayerCode('A1B2C3');

    await expect(listPendingTeamInvitations(teamId)).resolves.toEqual([{
      player_code: code,
      username: 'arena',
      nickname: 'Player One',
      avatar_url: 'https://example.invalid/avatar.png',
      requested_at: '2026-03-01T10:00:00Z',
      status: 'invited',
    }]);
    await cancelPlayerTeamInvitation(teamId, code);

    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'list_pending_team_invitations', {
      p_team_id: teamId,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'cancel_team_invitation', {
      p_team_id: teamId,
      p_player_code: code,
    });
  });

  it('counts unread notifications through the authenticated notifications policy', async () => {
    const is = vi.fn().mockResolvedValue({ count: 4, error: null });
    const select = vi.fn().mockReturnValue({ is });
    supabaseMock.from.mockReturnValue({ select });

    await expect(countUnreadNotifications()).resolves.toBe(4);
    expect(supabaseMock.from).toHaveBeenCalledWith('notifications');
    expect(select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(is).toHaveBeenCalledWith('read_at', null);
  });

  it('uses the migration RPC names and named parameters for team management', async () => {
    supabaseMock.rpc.mockImplementation(async (name: string) => ({
      data: name === 'update_player_team'
        ? [{ team_id: 'team_0123456789abcdef0123456789abcdef' }]
        : null,
      error: null,
    }));
    const code = formatPlayerCode('A1B2C3');

    await updatePlayerTeam({
      teamId: 'team_0123456789abcdef0123456789abcdef',
      name: 'Campus Wolves',
      gameId: 'valorant',
      tag: 'CW',
      description: '',
      logoPath: 'team/team_0123456789abcdef0123456789abcdef/logo.png',
    });
    await respondToTeamInvitation('team_0123456789abcdef0123456789abcdef', 'accept');
    await respondToTeamInvitation('team_0123456789abcdef0123456789abcdef', 'reject');
    await removePlayerFromTeam('team_0123456789abcdef0123456789abcdef', code);
    await transferPlayerTeamCaptain('team_0123456789abcdef0123456789abcdef', code);

    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, 'update_player_team', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
      p_name: 'Campus Wolves',
      p_game_id: 'valorant',
      p_tag: 'CW',
      p_description: '',
      p_logo_path: 'team/team_0123456789abcdef0123456789abcdef/logo.png',
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, 'accept_team_invitation', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(3, 'reject_team_invitation', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(4, 'remove_team_member', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
      p_player_code: code,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(5, 'transfer_team_captain', {
      p_team_id: 'team_0123456789abcdef0123456789abcdef',
      p_player_code: code,
    });
  });
});
