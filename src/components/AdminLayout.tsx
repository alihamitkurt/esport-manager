import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Gamepad2, Home, Building2, CalendarDays, Menu, Settings, Shield,
  Trophy, Users, UserCog, X, LogOut, ChevronRight,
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
  { id: 'players', label: 'Oyuncular', path: '/admin/players', icon: <Users className="h-4 w-4" /> },
  { id: 'teams', label: 'Takımlar', path: '/admin/teams', icon: <Shield className="h-4 w-4" /> },
  { id: 'tournaments', label: 'Turnuvalar', path: '/admin/tournaments', icon: <Trophy className="h-4 w-4" /> },
  { id: 'events', label: 'Etkinlikler', path: '/admin/events', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'games', label: 'Oyunlar', path: '/admin/games', icon: <Gamepad2 className="h-4 w-4" /> },
  { id: 'organization', label: 'Organizasyon', path: '/admin/organization', icon: <Building2 className="h-4 w-4" /> },
  { id: 'settings', label: 'Sistem ayarları', path: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
];

export const AdminLayout: React.FC = () => {
  const {
    db, diskStatus, lastSavedAt, supabaseEnabled, authUser, handleSignOut,
    handleAddGame, handleUpsertPlayer, handleCreateTournament, notify,
  } = useEsports();
  const navigate = useNavigate();
  const location = useLocation();
  const savedOrganizationName = db.settings.clubName.trim();
  const organizationName =
    savedOrganizationName && savedOrganizationName !== DEFAULT_SETTINGS.clubName
      ? savedOrganizationName : 'Organizasyon adı eklenmedi';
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
  const visibleItems = [
    ...navItems.filter((item) => item.id !== 'events' || canManageEvents),
    ...(canManageAdmins ? [{ id: 'administrators', label: 'Yöneticiler', path: '/admin/administrators', icon: <UserCog className="h-4 w-4" /> }] : []),
  ];
  const savedLabel = supabaseEnabled
    ? diskStatus === 'saved' ? 'Bulut eşitlendi' : diskStatus === 'offline' ? 'Bağlantı yok' : diskStatus === 'saving' ? 'Kaydediliyor' : 'Bulut yükleniyor'
    : diskStatus === 'saved' ? 'Yerel kayıt aktif' : diskStatus === 'offline' ? 'Disk bağlantısı yok' : diskStatus === 'saving' ? 'Kaydediliyor' : 'Veriler yükleniyor';

  return (
    <AdminActionsContext.Provider value={actions}>
      <div className="arena-admin-app min-h-screen bg-bozok-bg text-bozok-text">
        <header className="arena-admin-header sticky top-0 z-40">
          <div className="arena-admin-header-main mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-4">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
                aria-expanded={mobileMenuOpen}
                className="arena-admin-mobile-toggle rounded-xl p-2.5 lg:hidden"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <BrandLockup />
              <span className="arena-admin-brand-divider hidden h-8 w-px sm:block" />
              <div className="hidden min-w-0 sm:block">
                <div className="arena-admin-eyebrow">YÖNETİM MERKEZİ</div>
                <div className="max-w-[220px] truncate text-sm text-white/80">{organizationName}</div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="arena-admin-sync hidden items-center gap-2 rounded-full px-3 py-2 sm:flex" role="status" aria-live="polite">
                <span className={`h-2 w-2 rounded-full ${diskStatus === 'saved' ? 'bg-emerald-400' : diskStatus === 'offline' ? 'bg-rose-400' : 'animate-pulse bg-amber-300'}`} />
                <span>{savedLabel}</span>
              </div>
              {authUser && (
                <button
                  type="button"
                  onClick={() => {
                    void handleSignOut().catch((error: unknown) =>
                      notify(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error')
                    );
                  }}
                  className="arena-admin-logout inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">Oturumu kapat</span>
                </button>
              )}
            </div>
          </div>
          <nav className="arena-admin-nav-wrap" aria-label="Yönetim menüsü">
            <div className="arena-admin-nav-inner mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
              {visibleItems.map((item) => {
                const active = location.pathname === item.path ||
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
                    className={`arena-admin-topnav inline-flex shrink-0 items-center gap-2 rounded-t-xl px-3.5 py-3 text-sm ${active ? 'is-active' : ''}`}
                  >
                    <span className="opacity-75">{item.icon}</span>
                    <span>{item.label}</span>
                    {count !== undefined && <span className="arena-admin-count">{count}</span>}
                  </button>
                );
              })}
            </div>
          </nav>
          {mobileMenuOpen && (
            <>
              <button type="button" aria-label="Menüyü kapat" onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 top-[74px] z-40 bg-black/65 lg:hidden" />
              <div className="arena-admin-mobile-menu absolute inset-x-0 top-full z-50 p-3 shadow-2xl lg:hidden">
                <div className="mb-3 flex items-center gap-3 rounded-xl p-3">
                  <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white/5 text-amber-300">
                    {db.settings.profileImageDataUrl ? <img src={db.settings.profileImageDataUrl} alt={organizationName} className="h-full w-full object-cover" /> : <BrandMark className="h-7 w-7" />}
                  </span>
                  <div className="min-w-0"><div className="truncate text-sm text-white">{organizationName}</div><div className="text-xs text-white/45">{APPLICATION_NAME}</div></div>
                </div>
                {visibleItems.map((item) => {
                  const active = location.pathname === item.path || (item.path !== '/admin' && location.pathname.startsWith(`${item.path}/`));
                  return <button key={item.id} type="button" onClick={() => navigateTo(item.path)} className={`arena-admin-mobile-link flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${active ? 'is-active' : ''}`}>{item.icon}{item.label}<ChevronRight className="ml-auto h-4 w-4 opacity-40" /></button>;
                })}
                <div className="mt-3 border-t border-white/10 px-3 pt-3 text-xs text-white/45">{authUser?.email || 'Yönetim hesabı'} · {savedLabel}{lastSavedAt ? ` · Son kayıt ${new Date(lastSavedAt).toLocaleString('tr-TR')}` : ''}</div>
              </div>
            </>
          )}
        </header>

        <div className="arena-admin-workspace mx-auto min-h-[calc(100vh-120px)] max-w-[1600px] px-4 pb-12 pt-7 sm:px-6 lg:px-8 lg:pt-9">
          <main className="arena-admin-main min-w-0">
            <Outlet context={actions} />
          </main>
          <footer className="arena-admin-footer mt-12 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs">
            <span>{APPLICATION_NAME} <span className="mx-1 opacity-30">/</span> Yönetim alanı</span>
            <span>Son kayıt: {lastSavedAt ? new Date(lastSavedAt).toLocaleString('tr-TR') : 'Henüz kayıt yok'} <span className="mx-1 opacity-30">·</span> Yapımcı: Ayazesd</span>
          </footer>
        </div>

        <GameFormModal isOpen={quickGameOpen} onClose={() => setQuickGameOpen(false)} onSave={(input) => handleAddGame(input)} />
        <PlayerFormModal isOpen={quickPlayerOpen} games={db.games} onClose={() => setQuickPlayerOpen(false)} onSave={(input) => handleUpsertPlayer(input)} />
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
