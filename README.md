# esports-manager

Üniversite ve e-spor topluluklarının oyuncularını, takımlarını ve turnuvalarını yönetmesine yardımcı olan platform.

## Başlangıç

Gereksinimler: Node.js ve npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Uygulama yerel `/api/db` depolamasını kullanabilir; Supabase yapılandırılmadan authentication ekranları ve yönetim alanı erişime açılmaz. Authentication ve oyuncu profilleri için `.env.local` dosyasına Supabase Project URL ve publishable/anon anahtarını girin:

`/api/db`, yalnızca yerel Vite geliştirme/preview sunucusunun disk deposudur ve istekleri loopback bağlantılarıyla sınırlar. `vite build` statik dosyalar üretir; bu middleware Vercel veya başka bir production backend olarak dağıtılmaz. Yerel veri yüklemesi başarısız olursa uygulama kayıtları kilitler; kurtarma ekranından ham veriyi dışa aktarabilir veya açık onayla yeni boş depo oluşturabilirsiniz.

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
VITE_DISCORD_INVITE_URL=
VITE_PLATFORM_NAME=esports-manager
VITE_PLATFORM_DESCRIPTION=E-spor topluluklarını, oyuncuları ve rekabeti bir araya getiren platform.
VITE_PLATFORM_LOGO_URL=
VITE_REQUIRE_EMAIL_VERIFICATION=false
```

`VITE_DISCORD_INVITE_URL` ve `VITE_PLATFORM_*` değişkenleri isteğe bağlı dağıtım varsayılanlarıdır. Platform markası deployment yapılandırmasından ayrı tutulur; merkezi ve çalışma anında değiştirilebilir marka ayarı için ileride güvenli bir global ayar servisi gerekir.

`VITE_REQUIRE_EMAIL_VERIFICATION=false` geliştirme varsayılanıdır: signup oturum oluşturursa kullanıcı doğrudan `/profile` alanına geçer ve giriş/route guard'ları e-posta onay durumuna bakmaz. `true` yapıldığında 6 haneli signup OTP akışı ve doğrulanmamış kullanıcı kontrolleri etkinleşir. Ayarı değiştirince Vite sunucusunu yeniden başlatın; deploy edilen uygulamayı yeniden build edin. Bu ayar yalnızca e-posta doğrulama zorunluluğunu etkiler: yönetim yetkisi her durumda Supabase `app_metadata.role` claim'inden okunur, değiştirilebilir `user_metadata` yetki için kullanılmaz. Rolü olmayan kullanıcıların çalışma alanı JSONB'si yüklenmez.

### Supabase Authentication yapılandırması

1. Supabase Dashboard > **Authentication > Providers > Email** bölümünde e-posta sağlayıcısını etkinleştirin. `VITE_REQUIRE_EMAIL_VERIFICATION=false` iken **Confirm email** ayarını kapatın; Supabase signup cevabında session dönmelidir. Uygulama session yoksa kayıt başarılıymış gibi yönlendirme yapmaz ve ayarları kontrol etmenizi ister. OTP akışını kullanmak için değişkeni `true` yapın ve **Confirm email** ayarını açın.
2. **Authentication > URL Configuration** bölümünde Site URL'yi üretim adresinize ayarlayın. Redirect URL allow-list'e `http://localhost:5173/reset-password` ve üretim adresinizin `/reset-password` rotasını ekleyin.
3. E-posta OTP uzunluğunu **6** olarak ayarlayın. **Authentication > Email Templates > Confirm signup** şablonu, doğrulama bağlantısı yerine token değişkenini göstermelidir. Örnek:

   **Subject:** `esports-manager e-posta doğrulama kodu`

   ```html
   <h2>E-posta adresini doğrula</h2>
   <p>Doğrulama kodun:</p>
   <p style="font-size: 28px; font-weight: bold; letter-spacing: 8px">{{ .Token }}</p>
   <p>Kodu uygulamadaki doğrulama ekranına gir. Bu kodu kimseyle paylaşma.</p>
   ```

   Uygulama signup kodunu `verifyOtp({ type: 'signup' })`, yeniden gönderimi `resend({ type: 'signup' })` ile Supabase'e iletir. Kod uygulama veya tarayıcı depolamasında tutulmaz.
4. **Authentication > Email Templates > Reset Password** şablonunda Supabase recovery bağlantısını (`{{ .ConfirmationURL }}`) kullanın. Bağlantı allow-list'teki `/reset-password` rotasına dönmelidir.
5. Şifre politikası ayarlarında en az 8 karakter ve uygulamanın büyük/küçük harf, rakam, özel karakter kontrolleriyle uyumlu kuralları etkinleştirin.
6. Üretimde güvenilir teslimat için **Authentication > SMTP Settings** bölümünde SMTP sağlayıcınızı yapılandırın. **Authentication > Rate Limits** e-posta gönderim sınırlarını koruyun/uyarlayın. Arayüzdeki 60 saniyelik sayaç yalnızca UX kontrolüdür; gerçek rate limit Supabase tarafından uygulanır. CAPTCHA istenirse provider ayarına ek olarak frontend challenge-token entegrasyonu gerekir; şu an uygulanmış değildir.

Yönetim rolünü kullanıcıya yalnızca güvenilir bir sunucu/özel yönetim işlemiyle Supabase `app_metadata` içine `role: "admin"` olarak verin; **service role anahtarını hiçbir zaman istemciye veya bu repository'ye koymayın**. Kullanıcıların düzenleyebildiği `user_metadata` rol ataması için güvenli değildir. Rol atandıktan sonra kullanıcının oturumu yenilenmeli/giriş yapması gerekir.

`supabase/schema.sql` tablo yapısını değiştirmez; `club_workspaces` için RLS politikalarını satır sahibi **ve** `app_metadata.role = admin` koşuluna bağlar. Güncel politikaların mevcut Supabase projesine yansıması için SQL Editor'da bu dosyanın güncel halini çalıştırın. Çalıştırmadan önce `club_workspaces` üzerindeki ek permissive RLS politikalarını da inceleyin; PostgreSQL permissive politikaları OR ile birleşebilir. Bu, çok üyeli organizasyon migration'ı değildir. Profil alanları `user_metadata.player_profile` içinde kalır; benzersiz kullanıcı adı ve kullanım koşulları kabul zamanının kalıcı/audit edilebilir kaydı mevcut şemayla güvenli biçimde sağlanamaz.

OTP gönderimi/doğrulaması, parola sıfırlama ve canlı RLS davranışı gerçek Supabase proje ayarları ve e-posta sağlayıcısı olmadan uçtan uca doğrulanamaz. Birim/arayüz testleri gerçek Supabase entegrasyon testi olarak değerlendirilmemelidir.

## Komutlar

```powershell
npm run dev
npm run build
npm test
```

## Yerel veri ve gizlilik

Yerel veritabanı `data/` altında tutulur; bu klasör, `.env` dosyaları, bağımlılıklar ve derleme çıktıları Git dışında bırakılır. Kişisel Supabase ayarlarınızı `.env.local` içinde saklayın; `.env.example` yalnızca değişken adlarını içerir.
