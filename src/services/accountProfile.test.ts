import { describe, expect, it } from 'vitest';
import {
  EMPTY_PLAYER_ACCOUNT_PROFILE,
  readPlayerAccountProfile,
  validatePlayerAccountProfile,
} from '../types/accountProfile';

describe('player account profile metadata', () => {
  it('defaults to a private, empty profile without inventing account details', () => {
    const profile = readPlayerAccountProfile({ email: 'private@example.com' });
    expect(profile).toEqual(EMPTY_PLAYER_ACCOUNT_PROFILE);
    expect(profile.privacy.visible).toBe(false);
  });

  it('keeps only safe profile and social URLs when reading editable user metadata', () => {
    const profile = readPlayerAccountProfile({
      player_profile: {
        username: 'player_one',
        avatarUrl: 'javascript:alert(1)',
        socialLinks: [
          { platform: 'Website', url: 'https://example.com/profile' },
          { platform: 'Unsafe', url: 'javascript:alert(1)' },
        ],
      },
    });
    expect(profile.avatarUrl).toBe('');
    expect(profile.socialLinks).toEqual([{ platform: 'Website', url: 'https://example.com/profile' }]);
  });

  it('rejects invalid handles and non-http social links before persistence', () => {
    const invalidHandle = { ...EMPTY_PLAYER_ACCOUNT_PROFILE, username: 'two words' };
    expect(validatePlayerAccountProfile(invalidHandle)).toContain('Kullanıcı adı');

    const invalidLink = {
      ...EMPTY_PLAYER_ACCOUNT_PROFILE,
      username: 'player_one',
      socialLinks: [{ platform: 'Website', url: 'javascript:alert(1)' }],
    };
    expect(validatePlayerAccountProfile(invalidLink)).toContain('Sosyal bağlantılar');
  });
});
