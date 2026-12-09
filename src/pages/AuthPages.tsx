import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import {
  EmailVerificationRequiredError,
  getAuthenticatedRedirect,
  getAuthErrorMessage,
  isEmailVerificationRequired,
  validateStrongPassword,
  validateUsername,
} from '../services/auth';
import { BrandLockup } from '../components/BozokBrand';
import { Button, Card, Input } from '../components/ui';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fieldClass = 'block space-y-1.5 text-sm font-medium text-bozok-text';

const AuthShell: React.FC<{
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ eyebrow, title, description, children }) => (
  <main className="relative flex min-h-[calc(100vh-4.25rem)] items-center justify-center overflow-hidden bg-bozok-bg px-4 py-12 text-bozok-text">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(214,40,53,0.16),transparent_58%)]" />
    <Card className="relative w-full max-w-md border-bozok-border bg-bozok-bg-secondary/95 p-6 shadow-2xl sm:p-8">
      <div className="mb-8 flex justify-center">
        <BrandLockup />
      </div>
      <p className="text-center text-xs font-bold uppercase tracking-[0.18em] text-bozok-primary">{eyebrow}</p>
      <h1 className="mt-2 text-center text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
      <p className="mx-auto mt-3 max-w-sm text-center text-sm leading-6 text-bozok-muted">{description}</p>
      <div className="mt-7">{children}</div>
    </Card>
  </main>
);

function isValidEmail(email: string): boolean {
  return emailPattern.test(email.trim());
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  showPassword,
  onToggle,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  showPassword: boolean;
  onToggle: () => void;
}) {
  return (
    <label className={fieldClass}>
      {label}
      <span className="relative block">
        <Input
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="pr-11"
          required
        />
        <button
          type="button"
          aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
          onClick={onToggle}
          className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-bozok-muted hover:text-bozok-text"
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

export const LoginPage: React.FC = () => {
  const { handleSignIn, notify, supabaseEnabled } = useEsports();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!isValidEmail(email)) {
      setError('Geçerli bir e-posta adresi girin.');
      return;
    }
    if (!password) {
      setError('Şifre alanı zorunludur.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await handleSignIn(email.trim(), password);
      notify('Giriş başarılı.');
      navigate(getAuthenticatedRedirect(user, requestedPath), { replace: true });
    } catch (loginError) {
      if (loginError instanceof EmailVerificationRequiredError) {
        navigate('/verify-email', {
          replace: true,
          state: {
            email: loginError.email,
            initialCooldown: loginError.resendFailed ? 0 : 60,
            resendFailed: loginError.resendFailed,
          },
        });
        return;
      }
      setError(getAuthErrorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Hesap güvenliği"
      title="Tekrar hoş geldin"
      description="Oyuncu profiline veya yetkili olduğun yönetim alanına güvenle devam et."
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <label className={fieldClass}>
          E-posta
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ornek@universite.edu.tr"
            required
          />
        </label>
        <PasswordField
          label="Şifre"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          showPassword={showPassword}
          onToggle={() => setShowPassword((value) => !value)}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-semibold text-bozok-primary hover:text-bozok-primary">
            Şifremi unuttum
          </Link>
        </div>
        {error && <p role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">{error}</p>}
        {!supabaseEnabled && (
          <p role="status" className="text-xs leading-5 text-amber-200">
            Giriş servisi yapılandırılmamış. Supabase ayarları tamamlanana kadar yönetim alanına erişilemez.
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-bozok-muted">
        Henüz hesabın yok mu?{' '}
        <Link to="/register" className="font-bold text-bozok-text hover:text-bozok-primary">Kayıt ol</Link>
      </p>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const { handleSignUp, notify } = useEsports();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const usernameError = validateUsername(username.trim());
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Geçerli bir e-posta adresi girin.');
      return;
    }
    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Şifre tekrarı eşleşmiyor.');
      return;
    }
    if (!acceptedTerms) {
      setError('Devam etmek için kullanım koşullarını kabul edin.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await handleSignUp(username.trim(), email.trim(), password);
      if (user) {
        notify('Hesabın oluşturuldu.');
        navigate(getAuthenticatedRedirect(user), { replace: true });
      } else {
        navigate('/verify-email', {
          replace: true,
          state: {
            email: email.trim(),
            initialCooldown: 60,
            notice: 'Doğrulama kodunu e-posta adresinize gönderdik. Kayıt, kod doğrulandığında tamamlanacak.',
          },
        });
      }
    } catch (signupError) {
      setError(getAuthErrorMessage(signupError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Yeni oyuncu hesabı"
      title="Hesabını oluştur"
      description={
        isEmailVerificationRequired()
          ? 'Kayıt işlemi, e-posta adresini doğruladıktan sonra tamamlanır.'
          : 'Oyuncu hesabını oluştur ve e-spor arenasına katıl.'
      }
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <label className={fieldClass}>
          Kullanıcı adı
          <Input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={30}
            placeholder="oyuncu_adi"
            required
          />
          <span className="text-xs font-normal text-bozok-muted">3–30 karakter; harf, rakam, nokta, tire ve alt çizgi.</span>
          <span className="block text-xs font-normal text-amber-200">Kullanıcı adı benzersizliği mevcut veritabanında sunucu tarafında denetlenmiyor.</span>
        </label>
        <label className={fieldClass}>
          E-posta
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ornek@universite.edu.tr"
            required
          />
        </label>
        <PasswordField
          label="Şifre"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          showPassword={showPassword}
          onToggle={() => setShowPassword((value) => !value)}
        />
        <p className="-mt-2 text-xs leading-5 text-bozok-muted">
          En az 8 karakter; büyük/küçük harf, rakam ve özel karakter içermelidir.
        </p>
        <label className={fieldClass}>
          Şifre tekrarı
          <Input
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.target.value)}
            required
          />
        </label>
        <label className="flex items-start gap-2.5 text-sm leading-5 text-bozok-muted">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            className="mt-1 accent-bozok-primary"
          />
          <span>Kullanım koşullarını kabul ediyorum.</span>
        </label>
        {error && <p role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Hesap oluşturuluyor…' : 'Kayıt ol'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-bozok-muted">
        Zaten hesabın var mı?{' '}
        <Link to="/login" className="font-bold text-bozok-text hover:text-bozok-primary">Giriş yap</Link>
      </p>
    </AuthShell>
  );
};

interface VerificationRouteState {
  email?: string;
  initialCooldown?: number;
  notice?: string;
  resendFailed?: boolean;
}

export const VerifyEmailPage: React.FC = () => {
  const { handleVerifySignUpOtp, handleResendSignupOtp, notify } = useEsports();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as VerificationRouteState | null) || {};
  const [email, setEmail] = useState(routeState.email || '');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(routeState.initialCooldown || 0);
  const [error, setError] = useState(routeState.resendFailed ? 'Kod gönderilemedi. Yeniden göndermeyi deneyin.' : '');
  const [notice, setNotice] = useState(routeState.notice || '');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const updateDigits = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setDigits((current) => current.map((item, position) => position === index ? digit : item));
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length: 6 }, (_, index) => pasted[index] || '');
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!isValidEmail(email)) {
      setError('Doğrulama için geçerli e-posta adresinizi girin.');
      return;
    }
    const token = digits.join('');
    if (!/^\d{6}$/.test(token)) {
      setError('E-postadaki 6 haneli kodu girin.');
      return;
    }
    setSubmitting(true);
    try {
      await handleVerifySignUpOtp(email.trim(), token);
      notify('E-posta başarıyla doğrulandı.');
      navigate('/profile', { replace: true });
    } catch (verifyError) {
      setError(getAuthErrorMessage(verifyError));
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setError('');
    setNotice('');
    if (!isValidEmail(email)) {
      setError('Yeni kod istemeden önce geçerli e-posta adresinizi girin.');
      return;
    }
    setResending(true);
    try {
      await handleResendSignupOtp(email.trim());
      setCooldown(60);
      setNotice('Eğer adres yeni kayıt için uygunsa doğrulama kodu gönderildi.');
    } catch (resendError) {
      setError(getAuthErrorMessage(resendError));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      eyebrow="E-posta doğrulaması"
      title="E-postanı doğrula"
      description="E-posta adresine gönderilen 6 haneli kodu gir. Kayıt, kod Supabase tarafından onaylandığında tamamlanır."
    >
      <form noValidate onSubmit={verify} className="space-y-5">
        <label className={fieldClass}>
          E-posta
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <div>
          <p className="mb-2 text-sm font-medium text-bozok-text">6 haneli doğrulama kodu</p>
          <div className="flex justify-between gap-2" role="group" aria-label="6 haneli doğrulama kodu">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => { inputRefs.current[index] = element; }}
                aria-label={`Kod hanesi ${index + 1}`}
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(event) => updateDigits(index, event.target.value)}
                onPaste={handlePaste}
                onKeyDown={(event) => {
                  if (event.key === 'Backspace' && !digits[index] && index > 0) {
                    inputRefs.current[index - 1]?.focus();
                  }
                  if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
                  if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
                }}
                className="h-12 min-w-0 flex-1 rounded-lg border border-bozok-border bg-bozok-bg px-1 text-center text-xl font-bold text-bozok-text outline-none focus:border-bozok-primary"
              />
            ))}
          </div>
        </div>
        {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
        {error && <p role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Kod doğrulanıyor…' : 'E-postayı doğrula'}
        </Button>
      </form>
      <div className="mt-4 flex flex-col items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={cooldown > 0 || resending}
          className="font-semibold text-bozok-primary disabled:cursor-not-allowed disabled:text-bozok-muted"
        >
          {resending ? 'Kod gönderiliyor…' : cooldown > 0 ? `Yeni kod için ${cooldown} saniye bekleyin` : 'Yeni kod gönder'}
        </button>
        <Link to="/login" className="inline-flex items-center gap-1.5 text-bozok-muted hover:text-bozok-text">
          <ArrowLeft className="h-4 w-4" /> Giriş sayfasına dön
        </Link>
      </div>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { handleRequestPasswordReset } = useEsports();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSent(false);
    if (!isValidEmail(email)) {
      setError('Geçerli bir e-posta adresi girin.');
      return;
    }
    setSubmitting(true);
    try {
      await handleRequestPasswordReset(email.trim());
      setSent(true);
    } catch (resetError) {
      setError(getAuthErrorMessage(resetError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Hesap kurtarma"
      title="Şifreni sıfırla"
      description="Hesabına bağlı e-posta adresini gir. Adres uygunsa sıfırlama bağlantısı gönderilir."
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <label className={fieldClass}>
          E-posta
          <Input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        {error && <p role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">{error}</p>}
        {sent && (
          <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">
            Bu adres için hesap varsa, şifre sıfırlama talimatı gönderildi.
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'İstek gönderiliyor…' : 'Sıfırlama bağlantısı gönder'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-bozok-muted hover:text-bozok-text">Giriş sayfasına dön</Link>
      </p>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const { authReady, authUser, passwordRecoveryReady, handleUpdatePassword, notify } = useEsports();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmation) {
      setError('Şifre tekrarı eşleşmiyor.');
      return;
    }
    setSubmitting(true);
    try {
      await handleUpdatePassword(password);
      notify('Şifren başarıyla güncellendi.');
      navigate('/profile', { replace: true });
    } catch (resetError) {
      setError(getAuthErrorMessage(resetError));
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <AuthShell
        eyebrow="Hesap kurtarma"
        title="Bağlantı denetleniyor"
        description="Şifre sıfırlama oturumunun güvenliğini kontrol ediyoruz."
      >
        <p role="status" className="text-center text-sm text-bozok-muted">Lütfen bekleyin…</p>
      </AuthShell>
    );
  }

  if (!passwordRecoveryReady || !authUser) {
    return (
      <AuthShell
        eyebrow="Hesap kurtarma"
        title="Bağlantı geçersiz veya süresi dolmuş"
        description="Yeni bir sıfırlama bağlantısı isteyip e-postanızdaki bağlantıyı bu tarayıcıda açın."
      >
        <Link to="/forgot-password" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-bozok-primary px-4 py-3 text-sm font-bold text-white hover:bg-bozok-primary-hover">
          <KeyRound className="h-4 w-4" /> Yeni bağlantı iste
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Hesap kurtarma"
      title="Yeni şifre belirle"
      description="Hesabın için yeni ve güçlü bir şifre oluştur."
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <PasswordField
          label="Yeni şifre"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          showPassword={showPassword}
          onToggle={() => setShowPassword((value) => !value)}
        />
        <label className={fieldClass}>
          Yeni şifre tekrarı
          <Input
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
        </label>
        <p className="text-xs leading-5 text-bozok-muted">En az 8 karakter; büyük/küçük harf, rakam ve özel karakter.</p>
        {error && <p role="alert" className="rounded-lg border border-bozok-primary/35 bg-bozok-primary/10 px-3 py-2 text-sm text-bozok-primary">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Şifre güncelleniyor…' : 'Şifreyi güncelle'}
        </Button>
      </form>
    </AuthShell>
  );
};
