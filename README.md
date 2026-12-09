# esport-manager

E-spor topluluklarını, oyuncuları, üniversite takımlarını ve turnuvaları bir araya getiren web platformu.

## Teknoloji

- React 19 + TypeScript
- Vite
- Tailwind CSS 4
- Supabase Auth, PostgreSQL, Row Level Security and Storage
- Vitest

## Gereksinimler

- Node.js (LTS önerilir)
- npm

## Yerel geliştirme

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

`.env.example` dosyası bağlı Supabase projesinin URL'si ve yalnızca tarayıcıda kullanılabilen publishable anahtarla önceden yapılandırılmıştır. Kopyaladıktan sonra ek anahtar girmeniz gerekmez:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

**Asla** Supabase secret/service-role anahtarını `VITE_*` değişkenlerine, Git'e veya tarayıcı koduna koymayın. Gerçek `.env.local` dosyası Git tarafından yok sayılır.

## Komutlar

```powershell
npm run dev
npm test
npm run build
npm run preview
```

## Supabase

Bağlı Supabase projesi: `opnxoophwpgfjvubllka`.

`supabase/migrations/` altındaki 0001–0014 and 0016 sıralı migration dosyaları 9 Aralık 2026 tarihinde bağlı projeye uygulandı ve Supabase migration geçmişinde doğrulandı. Bu kurulum tabloları, RLS politikalarını, RPC fonksiyonlarını ve Storage bucket/politikalarını oluşturur. Demo oyun, üniversite veya kullanıcı verisi eklemez.

Detaylar, erişim modeli, migration sırası ve yerel veritabanı test adımları için [Supabase README](supabase/README.md) dosyasına bakın.

## Güvenlik notları

- Public şemadaki uygulama tablolarında RLS etkin.
- Gizli profil alanları doğrudan anonim API'ye açılmaz.
- Public RPC'ler yalnızca allowlist alanlar döndürmek üzere tasarlanmıştır.
- Secret/service-role anahtarları yalnızca güvenilir sunucu tarafında tutulmalıdır.
