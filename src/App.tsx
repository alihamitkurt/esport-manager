import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useOutletContext,
} from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { AppSection, TournamentTab } from './types/esports';
import { EsportsProvider, useEsports } from './context/EsportsContext';
import type { AdminActions } from './components/AdminLayout';
import { APPLICATION_NAME, PLATFORM_BRAND } from './constants/brand';
import { LoadingState } from './components/ui';
import { applyThemeToDocument } from './themes/themes';
import {
  getAuthenticatedRedirect,
  isAdminUser,
  needsEmailVerification,
} from './services/auth';
import { downloadTextFile, exportTournamentBackupJson } from './services/exportService';
import type { StorageAdapter } from './services/storage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const PlayersPage = lazy(() => import('./pages/PlayersPage').then((module) => ({ default: module.PlayersPage })));
const ClubTeamsPage = lazy(() => import('./pages/ClubTeamsPage').then((module) => ({ default: module.ClubTeamsPage })));
const TournamentsPage = lazy(() => import('./pages/TournamentsPage').then((module) => ({ default: module.TournamentsPage })));
const GamesPage = lazy(() => import('./pages/GamesPage').then((module) => ({ default: module.GamesPage })));
const AdminEventsPage = lazy(() => import('./pages/AdminEventsPage').then((module) => ({ default: module.AdminEventsPage })));
const AdminReportsPage = lazy(() => import('./pages/AdminReportsPage').then((module) => ({ default: module.AdminReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const AdminManagementPage = lazy(() => import('./pages/AdminManagementPage').then((module) => ({ default: module.AdminManagementPage })));
const AdminLayout = lazy(() => import('./components/AdminLayout').then((module) => ({ default: module.AdminLayout })));
const LoginPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.RegisterPage })));
const VerifyEmailPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then((module) => ({ default: module.ResetPasswordPage })));
const PublicLayout = lazy(() => import('./components/PublicLayout').then((module) => ({ default: module.PublicLayout })));
const PublicHomePage = lazy(() => import('./pages/PublicHomePage').then((module) => ({ default: module.PublicHomePage })));
const PublicAboutPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicAboutPage })));
const PublicEventsPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicEventsPage })));
const PublicLeaderboardPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicLeaderboardPage })));
const PublicNewsPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicNewsPage })));
const PublicPlayerDetailPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicPlayerDetailPage })));
const PublicPlayersPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicPlayersPage })));
const PublicTeamDetailPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicTeamDetailPage })));
const PublicTeamsPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicTeamsPage })));
const PublicTournamentDetailPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicTournamentDetailPage })));
const AccountProfilePage = lazy(() => import('./pages/AccountPages').then((module) => ({ default: module.AccountProfilePage })));
const AccountSettingsPage = lazy(() => import('./pages/AccountPages').then((module) => ({ default: module.AccountSettingsPage })));
const NotificationsPage = lazy(() => import('./pages/PlayerTeamPages').then((module) => ({ default: module.NotificationsPage })));
const FriendsPage = lazy(() => import('./pages/FriendsPage').then((module) => ({ default: module.FriendsPage })));
const MyTeamDetailPage = lazy(() => import('./pages/PlayerTeamPages').then((module) => ({ default: module.MyTeamDetailPage })));
const OrganizationProfilePage = lazy(() => import('./pages/AccountPages').then((module) => ({ default: module.OrganizationProfilePage })));
const PublicTournamentsPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.PublicTournamentsPage })));

const publicRouteTitles: Record<string, string> = {
  '/': 'Ana Sayfa',
  '/players': 'Oyuncular',
  '/teams': 'Takımlar',
  '/tournaments': 'Turnuvalar',
  '/leaderboard': 'Sıralamalar',
  '/events': 'Etkinlikler',
  '/news': 'Topluluk',
  '/about': 'Hakkımızda',
  '/login': 'Giriş',
  '/register': 'Kayıt ol',
  '/verify-email': 'E-posta doğrulama',
  '/forgot-password': 'Şifremi unuttum',
  '/reset-password': 'Şifreyi yenile',
  '/profile': 'Profilim',
  '/account/settings': 'Hesap ayarları',
  '/notifications': 'Bildirimler',
  '/friends': 'Arkadaşlarım',
  '/admin': 'Yönetim',
  '/admin/organization': 'Organizasyon profili',
  '/admin/players': 'Oyuncu Yönetimi',
  '/admin/teams': 'Takım Yönetimi',
  '/admin/tournaments': 'Turnuva Yönetimi',
  '/admin/games': 'Oyun Yönetimi',
  '/admin/events': 'Etkinlik Yönetimi',
  '/admin/reports': 'Şikâyet Yönetimi',
  '/admin/settings': 'Ayarlar',
  '/admin/administrators': 'Yönetici Yönetimi',
};

const AppEffects: React.FC = () => {
  const { db } = useEsports();
  const location = useLocation();

  useEffect(() => {
    applyThemeToDocument(db.settings.themeId);
  }, [db.settings.themeId]);

  useEffect(() => {
    const title = publicRouteTitles[location.pathname] || APPLICATION_NAME;
    document.title = `${title} · ${APPLICATION_NAME}`;
  }, [location.pathname]);

  useEffect(() => {
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = PLATFORM_BRAND.description;
  }, []);

  return null;
};

const AdminAccessGate: React.FC = () => {
  const {
    supabaseEnabled,
    authReady,
    authUser,
    databaseReady,
    workspaceError,
    storageError,
    rawStorageData,
    db,
    handleRetryCloudLoad,
    handleRetryStorageLoad,
    handleStartEmptyDatabase,
    handleSignOut,
    notify,
  } = useEsports();
  const location = useLocation();
  const loadError = supabaseEnabled ? workspaceError : storageError;

  if (!authReady) {
    return <LoadingState label="Bulut oturumu denetleniyor..." />;
  }

  if (
    loadError &&
    (!supabaseEnabled ||
      (authUser && !needsEmailVerification(authUser) && isAdminUser(authUser)))
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bozok-bg px-4 text-bozok-text">
        <section className="w-full max-w-xl rounded-2xl border border-bozok-border bg-bozok-card p-6">
          <h1 className="text-lg font-semibold">Veritabanı güvenli biçimde yüklenemedi</h1>
          <p role="alert" className="mt-2 text-sm text-bozok-muted">{loadError}</p>
          <p className="mt-3 text-xs text-bozok-muted">
            Mevcut kayıtların üzerine yazılmasını önlemek için normal kayıt işlemleri durduruldu.
            Ham veri mevcutsa önce dışa aktarın veya yüklemeyi yeniden deneyin.
          </p>
          {rawStorageData && (
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'esports-manager-ham-veri.txt',
                  rawStorageData,
                  'text/plain;charset=utf-8'
                )
              }
              className="mt-4 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800"
            >
              Ham veriyi indir
            </button>
          )}
          {(db.games.length > 0 ||
            db.players.length > 0 ||
            db.tournaments.length > 0 ||
            (db.invalidTournaments?.length ?? 0) > 0 ||
            db.clubTeams.length > 0) && (
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'esports-manager-kurtarilabilir-yedek.json',
                  exportTournamentBackupJson(db),
                  'application/json;charset=utf-8'
                )
              }
              className="mt-4 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800"
            >
              Yüklenebilen veriyi yedekle
            </button>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={supabaseEnabled ? handleRetryCloudLoad : handleRetryStorageLoad}
              className="bozok-button-primary rounded-lg px-3 py-2 text-sm font-medium"
            >
              Yeniden Dene
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  !window.confirm(
                    'Bu işlem mevcut verinin üzerine boş bir veritabanı yazar. Ham veriyi indirdiğinizden emin olun. Devam edilsin mi?'
                  )
                ) return;
                void handleStartEmptyDatabase().catch((error: unknown) =>
                  notify(
                    error instanceof Error ? error.message : 'Boş veritabanı oluşturulamadı.',
                    'error'
                  )
                );
              }}
              className="rounded-lg border border-rose-900 bg-rose-950/50 px-3 py-2 text-sm font-medium text-rose-200 hover:bg-rose-900/70"
            >
              Boş veritabanıyla devam et
            </button>
            {supabaseEnabled && authUser && (
              <button
                type="button"
                onClick={() => {
                  void handleSignOut().catch((error: unknown) =>
                    notify(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error')
                  );
                }}
                className="rounded-lg border border-bozok-border px-3 py-2 text-sm text-bozok-muted hover:bg-bozok-secondary"
              >
                Çıkış Yap
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }

  if (!authUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (needsEmailVerification(authUser)) {
    return <Navigate to="/verify-email" replace state={{ email: authUser.email || '' }} />;
  }

  if (!isAdminUser(authUser)) {
    return <Navigate to="/profile" replace />;
  }

  if (!databaseReady) {
    return <LoadingState label={supabaseEnabled ? 'Bulut çalışma alanı yükleniyor...' : 'Yerel veritabanı yükleniyor...'} />;
  }

  return <Outlet />;
};

const PublicAuthGate: React.FC = () => {
  const { authReady, authUser } = useEsports();
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  if (location.pathname === '/login' && search.get('mode') === 'signup') {
    return <Navigate to="/register" replace />;
  }

  if (!authReady) {
    return <LoadingState label="Oturum denetleniyor..." />;
  }

  if (authUser) {
    if (needsEmailVerification(authUser)) {
      return <Navigate to="/verify-email" replace state={{ email: authUser.email || '' }} />;
    }
    return <Navigate to={getAuthenticatedRedirect(authUser, from)} replace />;
  }

  return <Outlet />;
};

const AuthenticatedAccountRoutes: React.FC = () => {
  const { authReady, authUser } = useEsports();
  const location = useLocation();

  if (!authReady) {
    return <LoadingState label="Hesap oturumu denetleniyor..." />;
  }
  if (!authUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (needsEmailVerification(authUser)) {
    return <Navigate to="/verify-email" replace state={{ email: authUser.email || '' }} />;
  }
  return <Outlet />;
};

const AdminDashboardRoute: React.FC = () => {
  const actions = useOutletContext<AdminActions>();
  const navigate = useNavigate();
  const paths: Record<AppSection, string> = {
    dashboard: '/admin',
    players: '/admin/players',
    teams: '/admin/teams',
    tournaments: '/admin/tournaments',
    games: '/admin/games',
    organization: '/admin/organization',
    settings: '/admin/settings',
  };
  return (
    <DashboardPage
      onNavigate={(section) => navigate(paths[section])}
      onOpenTournament={(id) => navigate(`/admin/tournaments/${id}`)}
      onNewGame={actions.onNewGame}
      onNewPlayer={actions.onNewPlayer}
      onNewTournament={actions.onNewTournament}
    />
  );
};

const AdminTournamentsRoute: React.FC = () => {
  const { tournamentId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TournamentTab>('overview');

  return (
    <TournamentsPage
      selectedTournamentId={tournamentId || null}
      onSelectTournament={(id) => navigate(id ? `/admin/tournaments/${id}` : '/admin/tournaments')}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
    />
  );
};

const PublicNotFound: React.FC = () => (
  <div className="mx-auto max-w-3xl px-4 py-20 text-center">
    <h1 className="text-3xl font-black text-bozok-text">Sayfa bulunamadı</h1>
    <p className="mt-3 text-sm text-bozok-muted">Aradığınız sayfa mevcut değil.</p>
    <Link to="/" className="bozok-button-primary mt-6 inline-flex rounded-lg px-4 py-2.5 text-sm font-bold">
      Ana sayfaya dön
    </Link>
  </div>
);

const AdminNotFound: React.FC = () => <Navigate to="/admin" replace />;

const AppRoutes: React.FC = () => (
  <>
    <AppEffects />
    <Suspense fallback={<LoadingState label={`${APPLICATION_NAME} yükleniyor...`} />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<PublicHomePage />} />
          <Route path="players" element={<PublicPlayersPage />} />
          <Route path="players/:id" element={<PublicPlayerDetailPage />} />
          <Route path="teams" element={<PublicTeamsPage />} />
          <Route path="teams/:id" element={<PublicTeamDetailPage />} />
          <Route path="tournaments" element={<PublicTournamentsPage />} />
          <Route path="tournaments/:id" element={<PublicTournamentDetailPage />} />
          <Route path="leaderboard" element={<PublicLeaderboardPage />} />
          <Route path="events" element={<PublicEventsPage />} />
          <Route path="news" element={<PublicNewsPage />} />
          <Route path="about" element={<PublicAboutPage />} />
          <Route element={<AuthenticatedAccountRoutes />}>
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="profile/teams/:teamId" element={<MyTeamDetailPage />} />
            <Route path="account/settings" element={<AccountSettingsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="friends" element={<FriendsPage />} />
          </Route>
          <Route path="*" element={<PublicNotFound />} />
        </Route>
        <Route element={<PublicAuthGate />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/admin" element={<AdminAccessGate />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboardRoute />} />
            <Route path="players" element={<PlayersPage />} />
            <Route path="teams" element={<ClubTeamsPage />} />
            <Route path="tournaments" element={<AdminTournamentsRoute />} />
            <Route path="tournaments/:tournamentId" element={<AdminTournamentsRoute />} />
            <Route path="games" element={<GamesPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="organization" element={<OrganizationProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="administrators" element={<AdminManagementPage />} />
            <Route path="*" element={<AdminNotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  </>
);

export function App({
  initialAuthUser = null,
  storageAdapter,
}: {
  initialAuthUser?: User | null;
  storageAdapter?: StorageAdapter;
} = {}) {
  return (
    <BrowserRouter>
      <EsportsProvider adapter={storageAdapter} initialAuthUser={initialAuthUser}>
        <AppRoutes />
      </EsportsProvider>
    </BrowserRouter>
  );
}

export default App;
