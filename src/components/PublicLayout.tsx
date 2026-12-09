import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { PLATFORM_BRAND } from '../constants/brand';
import { useEsports } from '../context/EsportsContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { isAdminUser } from '../services/auth';
import { BrandLockup } from './BozokBrand';
import { ProfileMenu } from './ProfileMenu';
import { ToastContainer } from './ToastContainer';
import { NOTIFICATIONS_CHANGED_EVENT, subscribeToMyNotifications } from '../repositories/playerTeamRepository';

const publicLinks = [
  { to: '/', label: 'Keşfet', end: true },
  { to: '/tournaments', label: 'Turnuvalar' },
  { to: '/teams', label: 'Takımlar' },
  { to: '/leaderboard', label: 'Sıralamalar' },
  { to: '/events', label: 'Etkinlikler' },
];

export const PublicLayout: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { authUser, playerProfile, handleSignOut } = useEsports();
  const discordInviteUrl = import.meta.env.VITE_DISCORD_INVITE_URL?.trim();
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!authUser || !isSupabaseConfigured) return;
    let active = true;
    let stop: (() => void) | undefined;
    void subscribeToMyNotifications(() => {
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
    })
      .then((cleanup) => {
        if (active) stop = cleanup;
        else cleanup();
      })
      .catch(() => {
        // The app remains usable when Realtime is temporarily unavailable.
      });
    return () => {
      active = false;
      stop?.();
    };
  }, [authUser?.id]);

  return (
    <div className="min-h-screen bg-bozok-bg text-bozok-text">
      <header className="sticky top-0 z-40 border-b border-bozok-border/90 bg-bozok-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLockup />

          <nav aria-label="Ana navigasyon" className="hidden items-center gap-1 xl:flex">
            {publicLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-bozok-card text-bozok-text'
                      : 'text-bozok-muted hover:bg-bozok-card/70 hover:text-bozok-text'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {authUser ? (
              <ProfileMenu
                email={authUser.email || ''}
                profile={playerProfile}
                onSignOut={handleSignOut}
                canManageOrganization={isAdminUser(authUser)}
              />
            ) : (
              <div className="hidden items-center gap-2 xl:flex">
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-bozok-text transition hover:bg-bozok-card"
                >
                  Giriş yap
                </Link>
                <Link
                  to="/register"
                  className="bozok-button-primary rounded-lg px-4 py-2.5 text-sm font-bold"
                >
                  Kayıt ol
                </Link>
              </div>
            )}

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-bozok-border text-bozok-text hover:bg-bozok-card xl:hidden"
              aria-label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            aria-label="Mobil navigasyon"
            className="border-t border-bozok-border bg-bozok-bg px-4 py-3 xl:hidden"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-1">
              {publicLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      isActive
                        ? 'bg-bozok-card text-bozok-text'
                        : 'text-bozok-muted hover:bg-bozok-card hover:text-bozok-text'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {!authUser && (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-bozok-border pt-3">
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="rounded-lg border border-bozok-border px-3 py-2.5 text-center text-sm font-semibold"
                  >
                    Giriş yap
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="bozok-button-primary rounded-lg px-3 py-2.5 text-center text-sm font-bold"
                  >
                    Kayıt ol
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <main>
        <Outlet />
      </main>
      <ToastContainer includeUndo={false} />

      <footer className="border-t border-bozok-border bg-bozok-bg-secondary">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto] md:items-end lg:px-8">
          <div>
            <BrandLockup />
            <p className="mt-4 max-w-md text-sm leading-6 text-bozok-muted">
              {PLATFORM_BRAND.description}
            </p>
            <p className="mt-2 text-xs text-bozok-muted">
              Üniversite ve e-spor toplulukları için ortak rekabet alanı.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-bozok-muted">
            <Link to="/about" className="hover:text-bozok-text">Hakkımızda</Link>
            <Link to="/news" className="hover:text-bozok-text">Haberler</Link>
            {discordInviteUrl && (
              <a href={discordInviteUrl} target="_blank" rel="noreferrer" className="hover:text-bozok-text">
                Discord topluluğu
              </a>
            )}
          </div>
        </div>
        <div className="border-t border-bozok-border/70 px-4 py-4 text-center text-xs text-bozok-muted">
          © {new Date().getFullYear()} {PLATFORM_BRAND.name}
        </div>
      </footer>
    </div>
  );
};
