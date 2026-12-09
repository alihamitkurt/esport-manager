import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { ExternalLink, Gamepad2, Plus, Shield, Trophy, UserRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useEsports } from '../context/EsportsContext';
import { PlayerAccountProfile, PlayerGameAccount, PlayerSocialLink } from '../types/accountProfile';
import { DEFAULT_SETTINGS } from '../services/storage';
import { Avatar, Badge, Button, Card, EmptyState, Input, LoadingState, Tabs } from '../components/ui';
import { MyTeamsPage } from './PlayerTeamPages';
import { ensureMyPlayerIdentity, listMyTournaments, type MyTournamentRow } from '../repositories/playerTeamRepository';

const profileTabs = [
  { id: 'general', label: 'Genel bilgiler' },
  { id: 'photo', label: 'Profil fotoğrafı' },
  { id: 'university', label: 'Üniversite' },
  { id: 'games', label: 'Oyun hesapları' },
  { id: 'social', label: 'Sosyal medya' },
  { id: 'privacy', label: 'Gizlilik' },
  { id: 'security', label: 'Güvenlik' },
];

const fieldClass = 'block space-y-1.5 text-sm font-medium text-bozok-text';
const hintClass = 'text-xs font-normal leading-5 text-bozok-muted';

function getDisplayName(profile: PlayerAccountProfile, email: string): string {
  return profile.username || email.split('@')[0] || 'Oyuncu';
}

function MyTournamentsPage() {
  const [tournaments, setTournaments] = useState<MyTournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setTournaments(await listMyTournaments());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Turnuva geçmişi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const participationLabel: Record<MyTournamentRow['participation_status'], string> = {
    pending: 'Başvuru bekliyor',
    approved: 'Katılım onaylandı',
    rejected: 'Başvuru reddedildi',
    withdrawn: 'Başvurudan çekildin',
    disqualified: 'Diskalifiye',
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/profile" className="text-sm font-semibold text-bozok-muted hover:text-bozok-text">
        ← Profilime dön
      </Link>
      <header className="mb-6 mt-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Kişisel alan</p>
        <h1 className="mt-2 text-3xl font-black text-bozok-text">Turnuvalarım</h1>
        <p className="mt-2 text-sm text-bozok-muted">Bireysel başvuruların ve aktif üyesi olduğun takımların turnuva kayıtları.</p>
      </header>
      {loading ? (
        <LoadingState label="Turnuva geçmişin yükleniyor..." />
      ) : error ? (
        <Card className="p-5">
          <p role="alert" className="text-sm text-bozok-primary">{error}</p>
          <Button className="mt-4" variant="secondary" onClick={() => void load()}>Yeniden dene</Button>
        </Card>
      ) : tournaments.length === 0 ? (
        <EmptyState
          title="Henüz turnuva kaydın yok"
          description="Bir turnuvaya bireysel başvurduğunda veya aktif üyesi olduğun takım turnuvaya katıldığında kayıtların burada görünecek."
        />
      ) : (
        <section aria-label="Katıldığım turnuvalar" className="grid gap-4 sm:grid-cols-2">
          {tournaments.map((item) => (
            <Card key={item.tournament_id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-bozok-primary">{item.game_name}</p>
                  <h2 className="mt-1 text-lg font-bold text-bozok-text">{item.tournament_name}</h2>
                </div>
                <Badge tone={item.participation_status === 'approved' ? 'green' : item.participation_status === 'rejected' || item.participation_status === 'disqualified' ? 'red' : 'amber'}>
                  {participationLabel[item.participation_status]}
                </Badge>
              </div>
              <p className="mt-3 text-sm text-bozok-muted">
                {item.entry_type === 'team' ? `Takım: ${item.team_name || 'Takım kaydı'}` : 'Bireysel katılım'}
              </p>
              <p className="mt-1 text-xs text-bozok-muted">
                {item.starts_at ? new Date(item.starts_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Tarih henüz açıklanmadı'}
              </p>
              <p className="mt-3 text-xs text-bozok-muted">Turnuva durumu: {item.tournament_status}</p>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}

export const AccountProfilePage: React.FC = () => {
  const { authUser, playerProfile } = useEsports();
  const [playerCode, setPlayerCode] = useState('');
  const [playerCodeError, setPlayerCodeError] = useState('');
  const [copyNotice, setCopyNotice] = useState('');
  const [searchParams] = useSearchParams();

  useEffect(() => {
    let active = true;
    void ensureMyPlayerIdentity()
      .then((identity) => {
        if (active) setPlayerCode(identity.player_code);
      })
      .catch((error: unknown) => {
        if (active) setPlayerCodeError(error instanceof Error ? error.message : 'Oyuncu kodu yüklenemedi.');
      });
    return () => { active = false; };
  }, []);
  const tab = searchParams.get('tab');
  const displayName = getDisplayName(playerProfile, authUser?.email || '');

  if (tab === 'teams') {
    return <MyTeamsPage />;
  }

  if (tab === 'tournaments') return <MyTournamentsPage />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Oyuncu hesabı</p>
        <h1 className="mt-2 text-3xl font-black text-bozok-text">Profilim</h1>
        <p className="mt-2 text-sm text-bozok-muted">Profil görünürlüğünü ve hangi bilgilerin herkese açık olacağını hesap ayarlarından kontrol edebilirsin.</p>
      </header>

      <Card className="mb-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-bozok-primary">Benzersiz oyuncu kodun</p>
            <p className="mt-1 text-xl font-black tracking-wider text-bozok-text">{playerCode || 'Kod hazırlanıyor...'}</p>
            <p className="mt-1 text-xs text-bozok-muted">Takım kaptanları bu kodla seni bulup takım daveti gönderebilir.</p>
            {playerCodeError && <p role="alert" className="mt-2 text-xs text-bozok-primary">{playerCodeError}</p>}
            {copyNotice && <p role="status" className="mt-2 text-xs text-emerald-300">{copyNotice}</p>}
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={!playerCode}
            onClick={() => {
              void navigator.clipboard.writeText(playerCode)
                .then(() => setCopyNotice('Oyuncu kodun kopyalandı.'))
                .catch(() => setCopyNotice('Kopyalama başarısız; kodu seçip elle kopyalayabilirsin.'));
            }}
          >
            <Copy className="h-4 w-4" /> Kodu Kopyala
          </Button>
        </div>
        {!playerProfile.privacy.visible && (
          <p className="mt-3 text-xs leading-5 text-amber-200">
            Kodun hazır. Diğer oyuncuların seni kodla bulabilmesi için Hesap Ayarları → Gizlilik bölümünden profil görünürlüğünü açmalısın.
          </p>
        )}
      </Card>
      <Card className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={displayName} src={playerProfile.avatarUrl} className="h-20 w-20 rounded-2xl text-lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={playerProfile.username ? 'green' : 'amber'}>
                {playerProfile.username ? 'Profil tamamlandı' : 'Profil kurulumu gerekli'}
              </Badge>
              <span className="text-xs text-bozok-muted">E-posta ve özel hesap verileri profilde yayınlanmaz.</span>
            </div>
            <h2 className="mt-3 truncate text-2xl font-black text-bozok-text">
              {playerProfile.username ? `@${playerProfile.username}` : displayName}
            </h2>
            {playerProfile.fullName && <p className="mt-1 text-sm text-bozok-text">{playerProfile.fullName}</p>}
            <p className="mt-1 text-sm text-bozok-muted">
              {playerProfile.university || 'Üniversite bilgisi eklenmedi'}
              {playerProfile.department ? ` · ${playerProfile.department}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {playerProfile.privacy.visible && playerProfile.username && (
              <Link to={`/players/${encodeURIComponent(playerProfile.username)}`}>
                <Button variant="secondary"><ExternalLink className="h-4 w-4" /> Herkese açık profilim</Button>
              </Link>
            )}
            <Link to="/account/settings">
              <Button variant="secondary"><UserRound className="h-4 w-4" /> Profili düzenle</Button>
            </Link>
          </div>
        </div>

        {playerProfile.bio && (
          <p className="mt-6 max-w-3xl whitespace-pre-wrap border-t border-bozok-border pt-5 text-sm leading-6 text-bozok-muted">
            {playerProfile.bio}
          </p>
        )}

        <div className="mt-6 grid gap-4 border-t border-bozok-border pt-6 md:grid-cols-2">
          <section>
            <h3 className="flex items-center gap-2 text-sm font-bold text-bozok-text">
              <Gamepad2 className="h-4 w-4 text-bozok-primary" /> Oyun hesapları
            </h3>
            {playerProfile.games.length ? (
              <ul className="mt-3 space-y-2">
                {playerProfile.games.map((game, index) => (
                  <li key={`${game.game}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-bozok-border bg-bozok-secondary p-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-bozok-text">{game.game}</span>
                      <span className="block truncate text-xs text-bozok-muted">{game.inGameName}</span>
                    </span>
                    <span className="shrink-0 text-xs text-bozok-muted">{game.rank || 'Rank eklenmedi'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-bozok-muted">Henüz oyun hesabı eklenmedi.</p>
            )}
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-sm font-bold text-bozok-text">
              <Trophy className="h-4 w-4 text-bozok-primary" /> Başarımlar ve rekabet geçmişi
            </h3>
            <p className="mt-3 text-sm leading-6 text-bozok-muted">
              Turnuva katılım geçmişini Turnuvalarım bölümünden takip edebilirsin. Profilindeki oyun hesapları ve sosyal bağlantılar, gizlilik tercihlerine göre paylaşılır.
            </p>
          </section>
          <section className="md:col-span-2">
            <h3 className="text-sm font-bold text-bozok-text">Sosyal bağlantılar</h3>
            {playerProfile.socialLinks.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {playerProfile.socialLinks.map((link, index) => (
                  <a key={`${link.platform}-${index}`} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-bozok-border bg-bozok-secondary px-3 py-2 text-sm text-bozok-muted hover:text-bozok-text">
                    {link.platform} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-bozok-muted">Henüz sosyal bağlantı eklenmedi.</p>
            )}
          </section>
        </div>
      </Card>
    </div>
  );
};

export const AccountSettingsPage: React.FC = () => {
  const { authUser, playerProfile, handleUpdatePlayerProfile, handleUpdatePassword } = useEsports();
  const [activeTab, setActiveTab] = useState('general');
  const [profile, setProfile] = useState(playerProfile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const displayName = getDisplayName(profile, authUser?.email || '');

  useEffect(() => setProfile(playerProfile), [playerProfile]);

  const updateGame = (index: number, patch: Partial<PlayerGameAccount>) => {
    setProfile((current) => ({
      ...current,
      games: current.games.map((game, itemIndex) => itemIndex === index ? { ...game, ...patch } : game),
    }));
  };
  const updateSocialLink = (index: number, patch: Partial<PlayerSocialLink>) => {
    setProfile((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((link, itemIndex) => itemIndex === index ? { ...link, ...patch } : link),
    }));
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const nextProfile = {
        ...profile,
        games: profile.games.filter((game) => game.game.trim() || game.inGameName.trim() || game.rank.trim()),
        socialLinks: profile.socialLinks.filter((link) => link.platform.trim() || link.url.trim()),
      };
      await handleUpdatePlayerProfile(nextProfile);
      setProfile(nextProfile);
      setSuccess('Profil bilgileri güvenli şekilde kaydedildi.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Profil kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    try {
      await handleUpdatePassword(newPassword);
      setNewPassword('');
      setPasswordSuccess('Şifren güncellendi.');
    } catch (saveError) {
      setPasswordError(saveError instanceof Error ? saveError.message : 'Şifre güncellenemedi.');
    }
  };

  const togglePrivacy = (key: keyof PlayerAccountProfile['privacy']) => {
    setProfile((current) => ({
      ...current,
      privacy: { ...current.privacy, [key]: !current.privacy[key] },
    }));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Hesap</p>
        <h1 className="mt-2 text-3xl font-black text-bozok-text">Hesap ayarları</h1>
        <p className="mt-2 text-sm text-bozok-muted">Profil ve gizlilik tercihlerin kişisel Supabase hesabında saklanır.</p>
      </header>

      <Tabs items={profileTabs} value={activeTab} onChange={(value) => {
        setActiveTab(value);
        setError('');
        setSuccess('');
      }} label="Hesap ayarları" />

      {activeTab === 'security' ? (
        <Card className="mt-5 max-w-2xl p-5 sm:p-7">
          <form onSubmit={savePassword} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-bozok-text">Şifre güvenliği</h2>
              <p className="mt-1 text-sm text-bozok-muted">Şifre değişikliği mevcut Supabase oturumun üzerinden doğrulanır.</p>
            </div>
            <label className={fieldClass}>
              Yeni şifre
              <Input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
            </label>
            {passwordError && <p role="alert" className="text-sm text-bozok-primary">{passwordError}</p>}
            {passwordSuccess && <p role="status" className="text-sm text-emerald-300">{passwordSuccess}</p>}
            <Button variant="primary" type="submit">Şifreyi güncelle</Button>
          </form>
        </Card>
      ) : (
        <form onSubmit={saveProfile}>
          <Card className="mt-5 p-5 sm:p-7">
            {activeTab === 'general' && (
              <div className="grid gap-5 md:grid-cols-2">
                <label className={fieldClass}>
                  Kullanıcı adı
                  <Input value={profile.username} onChange={(event) => setProfile({ ...profile, username: event.target.value })} minLength={3} maxLength={30} autoComplete="nickname" required />
                  <span className={hintClass}>3–30 karakter, boşluk kullanmadan.</span>
                </label>
                <label className={fieldClass}>
                  Ad ve soyad <span className="font-normal text-bozok-muted">(isteğe bağlı)</span>
                  <Input value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} maxLength={100} autoComplete="name" />
                </label>
                <label className={`${fieldClass} md:col-span-2`}>
                  Biyografi
                  <textarea value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} maxLength={500} rows={4} className="w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text focus:border-bozok-primary focus:outline-none" />
                  <span className={hintClass}>En fazla 500 karakter.</span>
                </label>
              </div>
            )}

            {activeTab === 'photo' && (
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <Avatar name={displayName} src={profile.avatarUrl} className="h-20 w-20 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <label className={fieldClass}>
                    Profil fotoğrafı URL'si
                    <Input type="url" inputMode="url" placeholder="https://..." value={profile.avatarUrl} onChange={(event) => setProfile({ ...profile, avatarUrl: event.target.value })} />
                  </label>
                  <p className={`${hintClass} mt-2`}>Dosya yükleme için Supabase Storage bucket ve erişim politikaları gerekir; bu aşamada dış HTTP(S) görsel adresi kullanılabilir.</p>
                </div>
              </div>
            )}

            {activeTab === 'university' && (
              <div className="grid gap-5 md:grid-cols-2">
                <label className={fieldClass}>
                  Üniversite
                  <Input value={profile.university} onChange={(event) => setProfile({ ...profile, university: event.target.value })} maxLength={120} autoComplete="organization" />
                </label>
                <label className={fieldClass}>
                  Bölüm <span className="font-normal text-bozok-muted">(isteğe bağlı)</span>
                  <Input value={profile.department} onChange={(event) => setProfile({ ...profile, department: event.target.value })} maxLength={120} />
                </label>
                <p className={`${hintClass} md:col-span-2`}>Bu bilgiler kullanıcı tarafından girilir; üniversite üyeliği doğrulanmaz.</p>
              </div>
            )}

            {activeTab === 'games' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-bozok-text">Oyun hesapları</h2>
                  <p className="mt-1 text-sm text-bozok-muted">En fazla 8 oyun ve oyun içi kullanıcı adı ekle.</p>
                </div>
                {profile.games.map((game, index) => (
                  <div key={index} className="grid gap-3 rounded-xl border border-bozok-border bg-bozok-secondary p-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <label className={fieldClass}>Oyun<Input value={game.game} maxLength={60} onChange={(event) => updateGame(index, { game: event.target.value })} /></label>
                    <label className={fieldClass}>Oyun içi ad<Input value={game.inGameName} maxLength={60} onChange={(event) => updateGame(index, { inGameName: event.target.value })} /></label>
                    <label className={fieldClass}>Rank (isteğe bağlı)<Input value={game.rank} maxLength={40} onChange={(event) => updateGame(index, { rank: event.target.value })} /></label>
                    <button type="button" onClick={() => setProfile({ ...profile, games: profile.games.filter((_, itemIndex) => itemIndex !== index) })} className="self-end rounded-lg border border-bozok-border px-3 py-2 text-xs text-bozok-muted hover:text-bozok-text">Kaldır</button>
                  </div>
                ))}
                <Button type="button" variant="secondary" disabled={profile.games.length >= 8} onClick={() => setProfile({ ...profile, games: [...profile.games, { game: '', inGameName: '', rank: '' }] })}>
                  <Plus className="h-4 w-4" /> Oyun hesabı ekle
                </Button>
              </div>
            )}

            {activeTab === 'social' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-bozok-text">Sosyal medya bağlantıları</h2>
                  <p className="mt-1 text-sm text-bozok-muted">Yalnızca HTTP(S) bağlantıları kaydedilir.</p>
                </div>
                {profile.socialLinks.map((link, index) => (
                  <div key={index} className="grid gap-3 rounded-xl border border-bozok-border bg-bozok-secondary p-4 sm:grid-cols-[1fr_2fr_auto]">
                    <label className={fieldClass}>Platform<Input value={link.platform} maxLength={30} onChange={(event) => updateSocialLink(index, { platform: event.target.value })} /></label>
                    <label className={fieldClass}>Bağlantı<Input type="url" value={link.url} maxLength={300} placeholder="https://..." onChange={(event) => updateSocialLink(index, { url: event.target.value })} /></label>
                    <button type="button" onClick={() => setProfile({ ...profile, socialLinks: profile.socialLinks.filter((_, itemIndex) => itemIndex !== index) })} className="self-end rounded-lg border border-bozok-border px-3 py-2 text-xs text-bozok-muted hover:text-bozok-text">Kaldır</button>
                  </div>
                ))}
                <Button type="button" variant="secondary" disabled={profile.socialLinks.length >= 8} onClick={() => setProfile({ ...profile, socialLinks: [...profile.socialLinks, { platform: '', url: '' }] })}>
                  <Plus className="h-4 w-4" /> Bağlantı ekle
                </Button>
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-bozok-text">Gizlilik tercihleri</h2>
                  <p className="mt-1 text-sm leading-6 text-bozok-muted">
                    Profil görünürlüğünü açtığında kullanıcı adın, takma adın, avatarın ve biyografin herkese açık oyuncu dizininde görünür. Gerçek ad, üniversite, oyun hesapları ve sosyal bağlantılar yalnızca ilgili paylaşım seçeneğini açtığında gösterilir. E-posta adresin hiçbir zaman yayınlanmaz.
                  </p>
                </div>
                {([
                  ['visible', 'Profilim herkese açık olduğunda yayınlanabilir olsun'],
                  ['showRealName', 'Ad ve soyadımı göster'],
                  ['showUniversity', 'Üniversite bilgilerimi göster'],
                  ['showGameAccounts', 'Oyun hesaplarımı göster'],
                  ['showSocialLinks', 'Sosyal bağlantılarımı göster'],
                ] as Array<[keyof PlayerAccountProfile['privacy'], string]>).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-bozok-border bg-bozok-secondary p-4">
                    <input type="checkbox" checked={profile.privacy[key]} onChange={() => togglePrivacy(key)} className="mt-0.5 accent-red-600" />
                    <span className="text-sm text-bozok-text">{label}</span>
                  </label>
                ))}
                <p className="text-xs text-bozok-muted">E-posta, hesabın özel kimlik bilgisidir ve bu profil sayfasında hiçbir zaman yayınlanmaz.</p>
              </div>
            )}

            {error && <p role="alert" className="mt-5 text-sm text-bozok-primary">{error}</p>}
            {success && <p role="status" className="mt-5 text-sm text-emerald-300">{success}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-bozok-border pt-5">
              <p className={hintClass}>Hesap: {authUser?.email || 'Doğrulanmış oturum gerekli'}</p>
              <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Değişiklikleri kaydet'}</Button>
            </div>
          </Card>
        </form>
      )}
    </div>
  );
};

export const OrganizationProfilePage: React.FC = () => {
  const { db } = useEsports();
  const savedOrganizationName = db.settings.clubName.trim();
  const organizationName =
    savedOrganizationName && savedOrganizationName !== DEFAULT_SETTINGS.clubName
      ? savedOrganizationName
      : '';
  const stats = [
    { label: 'Oyuncu kaydı', value: db.players.length },
    { label: 'Takım', value: db.clubTeams.length },
    { label: 'Turnuva', value: db.tournaments.length },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-bozok-primary">Çalışma alanı</p>
        <h1 className="mt-2 text-2xl font-black text-bozok-text">Organizasyon profili</h1>
        <p className="mt-2 text-sm text-bozok-muted">Organizasyon kimliği, platform markasından bağımsızdır.</p>
      </header>

      <Card className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar
            name={organizationName || 'Organizasyon'}
            src={db.settings.profileImageDataUrl}
            className="h-20 w-20 rounded-2xl text-lg"
          />
          <div className="min-w-0 flex-1">
            <Badge tone="neutral">Organizasyon çalışma alanı</Badge>
            <h2 className="mt-3 truncate text-2xl font-black text-bozok-text">{organizationName || 'Organizasyon adı eklenmedi'}</h2>
            <p className="mt-1 text-sm text-bozok-muted">{db.settings.clubSlogan || 'Organizasyon açıklaması eklenmedi'}</p>
          </div>
          <Link to="/admin/settings" className="inline-flex items-center gap-2 rounded-lg border border-bozok-border px-4 py-2.5 text-sm font-semibold text-bozok-text hover:bg-bozok-secondary">
            <ExternalLink className="h-4 w-4" /> Kimliği düzenle
          </Link>
        </div>

        <div className="mt-7 grid gap-3 border-t border-bozok-border pt-6 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-bozok-border bg-bozok-secondary p-4">
              <div className="text-xs text-bozok-muted">{stat.label}</div>
              <div className="mt-1 text-2xl font-black text-bozok-text">{stat.value}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-bozok-primary" />
          <div>
            <h2 className="font-bold text-bozok-text">Üyeler ve organizasyon rolleri</h2>
            <p className="mt-2 text-sm leading-6 text-bozok-muted">
              Mevcut Supabase modeli her kullanıcıyı yalnızca kendi JSONB çalışma alanına bağlar. Üyelik, davet veya rol tablosu yoktur; bu nedenle burada üye listesi ya da yetki yönetimi gösterilmiyor. Çoklu organizasyon için veri modeli ve RLS planı migration öncesi ayrıca onaylanmalıdır.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
