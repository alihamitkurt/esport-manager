import type { User } from '@supabase/supabase-js';

export class EmailVerificationRequiredError extends Error {
  constructor(
    readonly email: string,
    readonly resendFailed: boolean
  ) {
    super('E-posta adresiniz doğrulanmamış.');
    this.name = 'EmailVerificationRequiredError';
  }
}

export function isAdminUser(user: Pick<User, 'app_metadata'> | null | undefined): boolean {
  return user?.app_metadata.role === 'admin';
}

export function isEmailConfirmed(
  user: Pick<User, 'email_confirmed_at'> | null | undefined
): boolean {
  return Boolean(user?.email_confirmed_at);
}

export function isEmailVerificationRequired(
  configuredValue = import.meta.env.VITE_REQUIRE_EMAIL_VERIFICATION
): boolean {
  return configuredValue === 'true';
}

export function needsEmailVerification(
  user: Pick<User, 'email_confirmed_at'> | null | undefined,
  required = isEmailVerificationRequired()
): boolean {
  return required && !isEmailConfirmed(user);
}

export function resolveSignUpResult(
  user: User,
  hasSession: boolean,
  requireEmailVerification = isEmailVerificationRequired()
): User | null {
  if (requireEmailVerification) {
    if (hasSession || isEmailConfirmed(user)) {
      throw new Error(
        'E-posta doğrulaması zorunlu ancak Supabase signup oturum açtı. Supabase Dashboard’da Confirm email ayarını etkinleştirin.'
      );
    }
    return null;
  }

  if (!hasSession) {
    throw new Error(
      'Kayıt yanıtında oturum oluşturulmadı. Supabase Dashboard’da Confirm email ayarını kapatıp tekrar deneyin.'
    );
  }
  return user;
}

export function getAuthenticatedRedirect(
  user: User,
  requestedPath?: string,
  requireEmailVerification = isEmailVerificationRequired()
): '/admin' | '/profile' | string {
  if (needsEmailVerification(user, requireEmailVerification)) return '/verify-email';
  if (isAdminUser(user)) {
    return requestedPath?.startsWith('/admin') ? requestedPath : '/admin';
  }
  return '/profile';
}

export function validateUsername(username: string): string | null {
  if (!/^[\p{L}\p{N}._-]{3,30}$/u.test(username)) {
    return 'Kullanıcı adı 3–30 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanın.';
  }
  return null;
}

export function validateStrongPassword(password: string): string | null {
  if (password.length < 8) return 'Şifre en az 8 karakter olmalıdır.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    return 'Şifre en az bir küçük ve bir büyük harf içermelidir.';
  }
  if (!/\d/.test(password) || !/[^a-zA-Z0-9]/.test(password)) {
    return 'Şifre en az bir rakam ve bir özel karakter içermelidir.';
  }
  return null;
}

export function getAuthErrorCode(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('code' in error)) return '';
  return typeof error.code === 'string' ? error.code : '';
}

export function getAuthErrorMessage(error: unknown): string {
  const code = getAuthErrorCode(error);
  if (code === 'invalid_credentials') return 'E-posta veya şifre hatalı.';
  if (code === 'weak_password') return 'Şifreniz güvenlik gereksinimlerini karşılamıyor.';
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
    return 'Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyin.';
  }
  if (code === 'otp_expired' || code === 'otp_not_found' || code === 'invalid_otp') {
    return 'Kodun süresi dolmuş veya kod geçersiz. Yeni kod isteyin.';
  }
  if (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    code === 'user_not_found' ||
    code === 'email_not_found'
  ) {
    return 'İstek tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.';
  }
  if (code) return 'İşlem tamamlanamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.';
  if (error instanceof Error && error.message) return error.message;
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
}
