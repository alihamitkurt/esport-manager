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

`.env.example` dosyası bağlı Supabase projesinin URL'si ve yalnızca tarayıcıda kullanılabilen publishable anahtarla önceden yapılandırılmıştır. Kopyaladıktan sonra ek anahtar girmeniz gerekmez.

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

`supabase/migrations/` altındaki 0001–0014 ve 0016–0035 sürümlü migration dosyaları 9 Aralık 2026 tarihinde bağlı projeye uygulandı ve Supabase migration geçmişinde doğrulandı. 0015, yalnızca mevcut proje sahibine ilk Süper Yönetici rolünü vermek için kullanılan, depoya eklenmeyen tek seferlik bootstrap işlemidir. Sonraki migration'lar profil eşitleme, takım/arkadaşlık altyapısı, yönetici rolleri, çalışma alanı düzeltmeleri, bildirim Realtime yayını ve eski turnuva verilerinin ilişkisel tablolara güvenli eşitlenmesini kapsar. Demo oyun, üniversite veya kullanıcı verisi eklenmez.

Detaylar, erişim modeli, migration sırası, Edge Function ve yerel veritabanı test adımları için [Supabase README](supabase/README.md) dosyasına bakın.

## Güvenlik notları

- Public şemadaki uygulama tablolarında RLS etkin.
- Gizli profil alanları doğrudan anonim API'ye açılmaz.
- Public RPC'ler yalnızca allowlist alanlar döndürmek üzere tasarlanmıştır.
- Secret/service-role anahtarları yalnızca güvenilir sunucu tarafında tutulmalıdır.

### Turnuva verisi eşitlemesi

Admin panelindeki mevcut ayrıntılı turnuva editörü (katılımcılar, kadrolar, fikstür, turnuva ağacı, dış turnuva sonuçları ve notlar) korunur. Her başarılı bulut çalışma alanı kaydından sonra turnuva özetleri Supabase'in normalize `public.tournaments` tablosuna güvenli biçimde yansıtılır. Böylece herkese açık turnuva sayfaları yeni kayıtları aynı veritabanı kaynağından okuyabilir.

Eski turnuva JSON'u kayıpsız uyumluluk için özel `legacy_payload` alanında tutulur; herkese açık RPC yanıtlarına eklenmez. Eski kayıttan kaldırılan turnuvalar silinmez, yalnızca arşivlenir.

### Turnuva alt kayıtlarının normalize edilmesi

`0031` ve sonraki migration'lar ile turnuva katılımcıları, turnuvaya özel takım/kadro kayıtları, fikstürler, skorlar, eleme ağacı ve dış turnuva dereceleri ilişkisel tablolara eşitlenir. Eski oyuncu ve takım anlık görüntüleri korunur; küresel kulüp takımları üzerine yazılmaz. Kaldırılan kayıtlar fiziksel olarak silinmez, arşivlenir. Eşitleme yalnızca platform yöneticileri tarafından çalıştırılabilir.
