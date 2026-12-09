import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Gamepad2,
  Home,
  Building2,
  CalendarDays,
  Menu,
  Settings,
  Shield,
  Trophy,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Tournament } from '../types/esports';
import { useEsports } from '../context/EsportsContext';
import { APPLICATION_NAME } from '../constants/brand';
import { DEFAULT_SETTINGS } from '../services/storage';
import { supabase } from '../lib/supabase';
import { BrandLockup, BrandMark } from './BozokBrand';
import { GameFormModal } from './GameFormModal';
import { PlayerFormModal } from './PlayerFormModal';
import { TournamentFormModal } from './TournamentFormModal';
import { ToastContainer } from './ToastContainer';

export interface AdminActions {
  onNewGame: () => void;
  onNewPlayer: () => void;
  onNewTournament: () => void;
}

const AdminActionsContext = createContext<AdminActions | null>(null);

export function useAdminActions(): AdminActions {
  const value = useContext(AdminActionsContext);
  if (!value) throw new Error('Yönetim aksiyonları yalnızca yönetim panelinde kullanılabilir.');
  return value;
}

const navItems: Array<{ id: string; label: string; path: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Genel Bakış', path: '/admin', icon: <Home className="h-4 w-4" /> },
  { id: 'players', label: 'Oyuncu Havuzu', path: '/admin/players', icon: <Users className="h-4 w-4" /> },
  { id: 'teams', label: 'Takımlar', path: '/admin/teams', icon: <Shield className="h-4 w-4" /> },
  { id: 'tournaments', label: 'Turnuvalar', path: '/admin/tournaments', icon: <Trophy className="h-4 w-4" /> },
  { id: 'events', label: 'Etkinlikler', path: '/admin/events', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'games', label: 'Oyun Yönetimi', path: '/admin/games', icon: <Gamepad2 className="h-4 w-4" /> },
  { id: 'organization', label: 'Organizasyon profili', path: '/admin/organization', icon: <Building2 className="h-4 w-4" /> },
  { id: 'settings', label: 'Ayarlar / Yedekleme', path: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
];

export const AdminLayout: React.FC = () => {
  const {
    db,
    diskStatus,
    lastSavedAt,
    supabaseEnabled,
    authUser,
    handleSignOut,
    handleAddGame,
    handleUpsertPlayer,
    handleCreateTournament,
    notify,
  } = useEsports();
  const navigate = useNavigate();
  const location = useLocation();
  const savedOrganizationName = db.settings.clubName.trim();
  const organizationName =
    savedOrganizationName && savedOrganizationName !== DEFAULT_SETTINGS.clubName
      ? savedOrganizationName
      : 'Organizasyon adı eklenmedi';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickGameOpen, setQuickGameOpen] = useState(false);
  const [quickPlayerOpen, setQuickPlayerOpen] = useState(false);
  const [quickTournamentOpen, setQuickTournamentOpen] = useState(false);
  const [canManageAdmins, setCanManageAdmins] = useState(false);
  const [canManageEvents, setCanManageEvents] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.rpc('is_platform_super_admin').then(({ data, error }) => {
      if (active) setCanManageAdmins(!error && data === true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.rpc('is_super_admin').then(({ data, error }) => {
      if (active) setCanManageEvents(!error && data === true);
    });
    return () => { active = false; };
  }, []);

  const navigateTo = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
  };
  const actions: AdminActions = {
    onNewGame: () => setQuickGameOpen(true),
    onNewPlayer: () => setQuickPlayerOpen(true),
    onNewTournament: () => setQuickTournamentOpen(true),
  };

  return (
    <AdminActionsContext.Provider value={actions}>
      <div className="arena-admin-app min-h-screen bg-bozok-bg text-bozok-text">
        <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-bozok-border bg-bozok-bg-secondary px-4 lg:hidden">
          <BrandLockup />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileMenuOpen}
            className="rounded-lg p-2 text-bozok-muted hover:bg-bozok-card hover:text-bozok-text"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {mobileMenuOpen && (
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          />
        )}

        <aside
          className={`arena-admin-sidebar fixed inset-y-0 left-0 z-40 flex w-[17rem] flex-col border-r border-bozok-border bg-bozok-bg-secondary transition-transform duration-200 lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-[5rem] items-center justify-between border-b border-bozok-border px-5">
            <BrandLockup />
            <span className="hidden rounded-md border border-bozok-border px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-bozok-muted lg:inline-flex">
              Yönetim
            </span>
          </div>

          <div className="arena-admin-org m-3 rounded-2xl border border-bozok-border bg-bozok-card p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-bozok-primary/30 bg-bozok-primary/10 text-bozok-primary">
                {db.settings.profileImageDataUrl ? (
                  <img
                    src={db.settings.profileImageDataUrl}
                    alt={organizationName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <BrandMark className="h-7 w-7" />
                )}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-bozok-text">
                  {organizationName}
                </div>
                <div className="truncate text-xs text-bozok-muted">
                  {db.settings.clubSlogan || 'Organizasyon çalışma alanı'}
                </div>
              </div>
            </div>
          </div>

          <nav aria-label="Yönetim menüsü" className="flex-1 space-y-1 px-3 py-2">
            <div className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-bozok-muted">
              Çalışma Alanı
            </div>
            {[...navItems.filter((item) => item.id !== 'events' || canManageEvents), ...(canManageAdmins ? [{ id: 'administrators', label: 'Yönetici Yönetimi', path: '/admin/administrators', icon: <UserCog className="h-4 w-4" /> }] : [])].map((item) => {
              const active =
                location.pathname === item.path ||
                (item.path !== '/admin' && location.pathname.startsWith(`${item.path}/`));
              const count =
                item.id === 'players' ? db.players.length :
                item.id === 'teams' ? db.clubTeams.length :
                item.id === 'tournaments' ? db.tournaments.length :
                item.id === 'games' ? db.games.length : undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigateTo(item.path)}
                  className={`arena-admin-nav flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-bozok-primary/40 bg-bozok-primary/10 text-bozok-text'
                      : 'border-transparent text-bozok-muted hover:bg-bozok-card hover:text-bozok-text'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={active ? 'text-bozok-primary' : 'text-bozok-muted'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {count !== undefined && (
                    <span className="rounded-full bg-bozok-bg px-2 py-0.5 text-[10px] text-bozok-muted">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-bozok-border p-4">
            <div className="flex items-center gap-2 text-xs text-bozok-muted" role="status" aria-live="polite">
              <span
                className={`h-2 w-2 rounded-full ${
                  diskStatus === 'saved' ? 'bg-emerald-500' :
                  diskStatus === 'offline' ? 'bg-red-500' :
                  diskStatus === 'saving' ? 'animate-pulse bg-amber-400' : 'animate-pulse bg-amber-400'
                }`}
              />
              {supabaseEnabled
                ? diskStatus === 'saved' ? 'Supabase ile eşitlendi' :
                  diskStatus === 'offline' ? 'Bulut bağlantısı yok' :
                  diskStatus === 'saving' ? 'Buluta kaydediliyor' : 'Bulut yükleniyor'
                : diskStatus === 'saved' ? 'Yerel kayıt aktif' :
                  diskStatus === 'offline' ? 'Disk bağlantısı yok' :
                  diskStatus === 'saving' ? 'Diske kaydediliyor' : 'Yerel veri yükleniyor'}
            </div>
            {lastSavedAt && (
              <div className="mt-1 text-[10px] text-bozok-muted">
                Son kayıt: {new Date(lastSavedAt).toLocaleString('tr-TR')}
              </div>
            )}
            {authUser && (
              <div className="mt-3 border-t border-bozok-border pt-3">
                <div className="truncate text-xs text-bozok-muted">{authUser.email}</div>
                <button
                  type="button"
                  onClick={() => {
                    void handleSignOut().catch((error: unknown) =>
                      notify(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error')
                    );
                  }}
                  className="mt-2 text-xs font-semibold text-bozok-text hover:text-bozok-primary"
                >
                  Çıkış Yap
                </button>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-bozok-border pt-3 text-[10px] font-semibold uppercase tracking-wider text-bozok-muted">
              <span>{APPLICATION_NAME}</span>
              <span>v1.0</span>
            </div>
            <div className="mt-2 text-[10px] text-bozok-muted">Yapımcı: Ayazesd</div>
          </div>
        </aside>

        <div className="min-w-0 pt-14 lg:ml-[17rem] lg:pt-0">
          <div className="arena-admin-workspace mx-auto min-h-screen max-w-[1500px] px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-8">
            <div className="arena-admin-topbar mb-7 hidden items-center justify-between rounded-2xl border border-bozok-border bg-bozok-bg-secondary/80 px-5 py-4 lg:flex">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-bozok-muted">
                  {APPLICATION_NAME} · Yönetim
                </div>
                <div className="mt-1 text-sm text-bozok-text">{db.settings.clubName}</div>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-bozok-primary/20 bg-bozok-primary/5 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-bozok-muted"><Shield className="h-3.5 w-3.5 text-bozok-primary" /> Yönetim Alanı</div>
            </div>
            <main>
              <Outlet context={actions} />
            </main>
          </div>
        </div>

        <GameFormModal
          isOpen={quickGameOpen}
          onClose={() => setQuickGameOpen(false)}
          onSave={(input) => handleAddGame(input)}
        />
        <PlayerFormModal
          isOpen={quickPlayerOpen}
          games={db.games}
          onClose={() => setQuickPlayerOpen(false)}
          onSave={(input) => handleUpsertPlayer(input)}
        />
        <TournamentFormModal
          isOpen={quickTournamentOpen}
          games={db.games}
          onClose={() => setQuickTournamentOpen(false)}
          onSave={(input) => {
            const created: Tournament = handleCreateTournament(input);
            navigate(`/admin/tournaments/${created.id}`);
          }}
        />
        <ToastContainer />
      </div>
    </AdminActionsContext.Provider>
  );
};
