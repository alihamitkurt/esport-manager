import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import {
  getAuthenticatedRedirect,
  isAdminUser,
  isEmailConfirmed,
  isEmailVerificationRequired,
  needsEmailVerification,
  resolveSignUpResult,
  validateStrongPassword,
  validateUsername,
} from './auth';

const user = (overrides: Partial<User> = {}): User => ({
  id: 'auth-user',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'player@example.com',
  ...overrides,
});

describe('authentication policy helpers', () => {
  it('trusts only the server-managed app_metadata role', () => {
    expect(isAdminUser(user({ user_metadata: { role: 'admin' } }))).toBe(false);
    expect(isAdminUser(user({ app_metadata: { role: 'admin' } }))).toBe(true);
  });

  it('skips email verification when disabled and enforces it when enabled', () => {
    const player = user({ email_confirmed_at: '2026-01-02T00:00:00.000Z' });
    expect(isEmailConfirmed(player)).toBe(true);
    expect(isEmailConfirmed(user({ confirmed_at: '2026-01-02T00:00:00.000Z' }))).toBe(false);
    expect(isEmailVerificationRequired('false')).toBe(false);
    expect(isEmailVerificationRequired('true')).toBe(true);
    expect(needsEmailVerification(user(), false)).toBe(false);
    expect(needsEmailVerification(user(), true)).toBe(true);
    expect(getAuthenticatedRedirect(user(), '/admin/players', false)).toBe('/profile');
    expect(getAuthenticatedRedirect(user(), '/admin/players', true)).toBe('/verify-email');
    expect(getAuthenticatedRedirect(player, '/admin/players')).toBe('/profile');
  });

  it('uses the signup session to choose direct access or the OTP flow', () => {
    const newUser = user();
    expect(resolveSignUpResult(newUser, true, false)).toBe(newUser);
    expect(() => resolveSignUpResult(newUser, false, false)).toThrow(
      'Kayıt yanıtında oturum oluşturulmadı.'
    );
    expect(resolveSignUpResult(newUser, false, true)).toBeNull();
    expect(() => resolveSignUpResult(newUser, true, true)).toThrow(
      'Confirm email ayarını etkinleştirin'
    );
  });

  it('preserves an authorized admin destination only for admin users', () => {
    const admin = user({
      app_metadata: { role: 'admin' },
      email_confirmed_at: '2026-01-02T00:00:00.000Z',
    });
    expect(getAuthenticatedRedirect(admin, '/admin/tournaments')).toBe('/admin/tournaments');
    expect(getAuthenticatedRedirect(admin)).toBe('/admin');
  });

  it('validates usernames and strong passwords before signup', () => {
    expect(validateUsername('player_01')).toBeNull();
    expect(validateUsername('a')).not.toBeNull();
    expect(validateStrongPassword('Arena2026!')).toBeNull();
    expect(validateStrongPassword('password')).not.toBeNull();
  });
});
