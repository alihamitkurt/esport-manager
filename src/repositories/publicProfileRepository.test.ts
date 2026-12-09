import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPublicPlayerProfile, listPublicPlayerProfiles } from './publicProfileRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { rpc: vi.fn() },
}));

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

describe('publicProfileRepository', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lists only public profiles returned by the public RPC', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [
        {
          profile_id: 'player_1',
          username: 'arena_player',
          nickname: 'Arena',
          avatar_path: 'https://cdn.example/avatar.png',
          bio: 'Valorant player',
        },
        { profile_id: 'private-row-without-username', username: null, nickname: 'Hidden' },
      ],
      error: null,
    });

    await expect(listPublicPlayerProfiles()).resolves.toEqual([{
      profile_id: 'player_1',
      username: 'arena_player',
      nickname: 'Arena',
      avatar_path: 'https://cdn.example/avatar.png',
      bio: 'Valorant player',
    }]);
    expect(supabaseMock.rpc).toHaveBeenCalledWith('list_public_profiles', {
      p_limit: 100,
      p_offset: 0,
    });
  });

  it('loads a public profile by normalized username and maps privacy-filtered fields', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{
        profile_id: 'player_1',
        username: 'arena_player',
        nickname: 'Arena',
        avatar_path: 'javascript:alert(1)',
        bio: 'Competitive player',
        full_name: null,
        university_name: 'Bozok Üniversitesi',
        game_accounts: [{ game: 'VALORANT', in_game_name: 'Arena#TR', rank: 'Ascendant' }],
        social_links: [{ platform: 'Twitch', url: 'https://twitch.tv/arena' }],
      }],
      error: null,
    });

    await expect(getPublicPlayerProfile(' @arena_player ')).resolves.toMatchObject({
      username: 'arena_player',
      avatar_path: null,
      full_name: null,
      university_name: 'Bozok Üniversitesi',
      game_accounts: [{ game: 'VALORANT', in_game_name: 'Arena#TR', rank: 'Ascendant' }],
      social_links: [{ platform: 'Twitch', url: 'https://twitch.tv/arena' }],
    });
    expect(supabaseMock.rpc).toHaveBeenCalledWith('get_public_profile', {
      p_username: 'arena_player',
    });
  });

  it('returns null for missing profiles and rejects unsafe social URLs', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{
        profile_id: 'player_1',
        username: 'arena_player',
        nickname: 'Arena',
        game_accounts: [],
        social_links: [{ platform: 'Bad link', url: 'javascript:alert(1)' }],
      }],
      error: null,
    });

    const profile = await getPublicPlayerProfile('arena_player');
    expect(profile?.social_links).toEqual([]);
    expect(await getPublicPlayerProfile('')).toBeNull();
    expect(supabaseMock.rpc).toHaveBeenCalledOnce();
  });

  it('surfaces database errors rather than presenting an empty directory', async () => {
    const error = new Error('RPC unavailable');
    supabaseMock.rpc.mockResolvedValue({ data: null, error });
    await expect(listPublicPlayerProfiles()).rejects.toBe(error);
  });
});
