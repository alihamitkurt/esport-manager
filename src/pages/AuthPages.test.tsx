import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { ForgotPasswordPage, LoginPage, RegisterPage, VerifyEmailPage } from './AuthPages';

const authMocks = vi.hoisted(() => ({
  handleSignIn: vi.fn(),
  handleSignUp: vi.fn(),
  handleVerifySignUpOtp: vi.fn(),
  handleResendSignupOtp: vi.fn(),
  handleRequestPasswordReset: vi.fn(),
  handleUpdatePassword: vi.fn(),
  notify: vi.fn(),
}));

vi.mock('../context/EsportsContext', () => ({
  useEsports: () => ({
    ...authMocks,
    supabaseEnabled: true,
    authUser: null,
    passwordRecoveryReady: false,
  }),
}));

const confirmedPlayer: User = {
  id: 'player-user',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'player@example.com',
  email_confirmed_at: '2026-01-02T00:00:00.000Z',
};

describe('authentication page UI (mocked auth actions)', () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    vi.stubEnv('VITE_REQUIRE_EMAIL_VERIFICATION', 'false');
  });

  afterEach(async () => {
    if (root) {
      await act(async () => root?.unmount());
      root = undefined;
    }
    container?.remove();
    container = undefined;
    vi.unstubAllEnvs();
  });

  const renderAt = async (path: string) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <MemoryRouter
          initialEntries={[path]}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/profile" element={<h1>Profilim</h1>} />
          </Routes>
        </MemoryRouter>
      );
    });
    return container;
  };

  const setInputValue = (input: HTMLInputElement, value: string) => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    descriptor?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('sends a successful signup with a session directly to the profile when verification is disabled', async () => {
    authMocks.handleSignUp.mockResolvedValue(confirmedPlayer);
    const app = await renderAt('/register');
    const username = app.querySelector('input[autocomplete="username"]') as HTMLInputElement;
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    const passwords = Array.from(app.querySelectorAll('input[autocomplete="new-password"]')) as HTMLInputElement[];
    const terms = app.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => {
      setInputValue(username, 'arena_player');
      setInputValue(email, 'player@example.com');
      setInputValue(passwords[0], 'Arena2026!');
      setInputValue(passwords[1], 'Arena2026!');
      terms.click();
      app.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(authMocks.handleSignUp).toHaveBeenCalledWith(
      'arena_player',
      'player@example.com',
      'Arena2026!'
    );
    expect(app.querySelector('h1')?.textContent).toBe('Profilim');
  });

  it('retains the OTP signup route when email verification is enabled', async () => {
    vi.stubEnv('VITE_REQUIRE_EMAIL_VERIFICATION', 'true');
    authMocks.handleSignUp.mockResolvedValue(null);
    const app = await renderAt('/register');
    const username = app.querySelector('input[autocomplete="username"]') as HTMLInputElement;
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    const passwords = Array.from(app.querySelectorAll('input[autocomplete="new-password"]')) as HTMLInputElement[];
    const terms = app.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => {
      setInputValue(username, 'arena_player');
      setInputValue(email, 'player@example.com');
      setInputValue(passwords[0], 'Arena2026!');
      setInputValue(passwords[1], 'Arena2026!');
      terms.click();
      app.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(app.textContent).toContain('E-postanı doğrula');
    expect(app.textContent).toContain('Kayıt, kod doğrulandığında tamamlanacak.');
  });

  it('allows an unconfirmed user returned by sign in when verification is disabled', async () => {
    authMocks.handleSignIn.mockResolvedValue({
      ...confirmedPlayer,
      email_confirmed_at: undefined,
      confirmed_at: undefined,
    });
    const app = await renderAt('/login');
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    const password = app.querySelector('input[autocomplete="current-password"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(email, 'player@example.com');
      setInputValue(password, 'Arena2026!');
      app.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(authMocks.handleSignIn).toHaveBeenCalledWith('player@example.com', 'Arena2026!');
    expect(app.querySelector('h1')?.textContent).toBe('Profilim');
  });

  it('distributes pasted digits and submits the signup OTP through the auth action', async () => {
    authMocks.handleVerifySignUpOtp.mockResolvedValue(confirmedPlayer);
    const app = await renderAt('/verify-email');
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    const firstDigit = app.querySelector('input[aria-label="Kod hanesi 1"]') as HTMLInputElement;
    await act(async () => setInputValue(email, 'player@example.com'));

    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', {
      value: { getData: () => '12a3456' },
    });
    await act(async () => firstDigit.dispatchEvent(paste));

    const digits = Array.from(app.querySelectorAll('[aria-label^="Kod hanesi"]')) as HTMLInputElement[];
    expect(digits.map((input) => input.value).join('')).toBe('123456');
    await act(async () => {
      app.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(authMocks.handleVerifySignUpOtp).toHaveBeenCalledWith('player@example.com', '123456');
    expect(app.querySelector('h1')?.textContent).toBe('Profilim');
  });

  it('resends signup codes through the auth action and shows a generic confirmation', async () => {
    authMocks.handleResendSignupOtp.mockResolvedValue(undefined);
    const app = await renderAt('/verify-email');
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    await act(async () => setInputValue(email, 'player@example.com'));
    const resendButton = Array.from(app.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Yeni kod gönder')
    ) as HTMLButtonElement;
    await act(async () => resendButton.click());
    expect(authMocks.handleResendSignupOtp).toHaveBeenCalledWith('player@example.com');
    expect(app.textContent).toContain('Eğer adres yeni kayıt için uygunsa doğrulama kodu gönderildi.');
  });

  it('uses a non-enumerating recovery confirmation after the reset request resolves', async () => {
    authMocks.handleRequestPasswordReset.mockResolvedValue(undefined);
    const app = await renderAt('/forgot-password');
    const email = app.querySelector('input[type="email"]') as HTMLInputElement;
    await act(async () => setInputValue(email, 'someone@example.com'));
    await act(async () => {
      app.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(authMocks.handleRequestPasswordReset).toHaveBeenCalledWith('someone@example.com');
    expect(app.textContent).toContain('Bu adres için hesap varsa');
  });
});
