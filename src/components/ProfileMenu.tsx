import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LogOut,
  Settings,
  Shield,
  Swords,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { PlayerAccountProfile } from '../types/accountProfile';
import { countUnreadNotifications, NOTIFICATIONS_CHANGED_EVENT, subscribeToMyNotifications } from '../repositories/playerTeamRepository';
import { Avatar } from './ui';

interface ProfileMenuProps {
  email: string;
  profile: PlayerAccountProfile;
  onSignOut: () => Promise<void>;
  canManageOrganization: boolean;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  email,
  profile,
  onSignOut,
  canManageOrganization,
}) => {
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadCountError, setUnreadCountError] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const displayName = profile.username || email.split('@')[0] || 'Hesap';
  const location = useLocation();

  const refreshUnreadCount = useCallback(async () => {
    try {
      setUnreadCount(await countUnreadNotifications());
      setUnreadCountError('');
    } catch (error) {
      setUnreadCountError(
        error instanceof Error ? error.message : 'Okunmamış bildirim sayısı yüklenemedi.'
      );
    }
  }, []);

  useEffect(() => {
    void refreshUnreadCount();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, refreshUnreadCount);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, refreshUnreadCount);
  }, [location.key, open, refreshUnreadCount]);

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    const subscription = subscribeToMyNotifications(() => { void refreshUnreadCount(); });
    if (subscription && typeof subscription.then === 'function') {
      void subscription
        .then((cleanup) => {
          if (active) stop = cleanup;
          else cleanup();
        })
        .catch(() => {
          // The unread count still refreshes on navigation when Realtime is unavailable.
        });
    }
    return () => {
      active = false;
      stop?.();
    };
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const itemClass =
    'flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm text-bozok-muted transition hover:bg-bozok-secondary hover:text-bozok-text';

  return (
    <div ref={menuRef} className="relative flex items-center gap-1">
      <Link
        to="/notifications"
        aria-label={`Bildirimler${unreadCount ? `, ${unreadCount} okunmamış` : ''}`}
        title="Bildirimler"
        className="flex h-10 w-10 items-center justify-center rounded-lg text-bozok-muted transition hover:bg-bozok-card hover:text-bozok-text"
      >
        <span className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-bozok-primary px-1 text-center text-[10px] font-bold leading-4 text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
      </Link>
      <button
        type="button"
        aria-label="Profil menüsü"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setSignOutError('');
          setOpen((value) => !value);
        }}
        className="flex min-h-10 items-center gap-2 rounded-full border border-bozok-border bg-bozok-card py-1 pl-1 pr-2 text-left transition hover:border-bozok-primary/50"
      >
        <Avatar name={displayName} src={profile.avatarUrl} className="h-8 w-8 rounded-full text-xs" />
        <ChevronDown className={`hidden h-4 w-4 text-bozok-muted sm:block transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Profil menüsü"
          className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-bozok-border bg-bozok-card p-2 shadow-2xl"
        >
          <div className="flex items-center gap-3 border-b border-bozok-border px-3 py-3">
            <Avatar name={displayName} src={profile.avatarUrl} className="h-11 w-11 rounded-full" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-bozok-text">{displayName}</div>
              <div className="truncate text-xs text-bozok-muted">{email}</div>
              <div className="mt-1 text-[11px] text-bozok-primary">Kişisel hesap</div>
            </div>
          </div>

          <nav className="space-y-0.5 py-2">
            <Link role="menuitem" to="/profile" onClick={() => setOpen(false)} className={itemClass}>
              <UserRound className="h-4 w-4" /> Profilim
            </Link>
            <Link role="menuitem" to="/profile?tab=teams" onClick={() => setOpen(false)} className={itemClass}>
              <Shield className="h-4 w-4" /> Takımlarım
            </Link>
            <Link role="menuitem" to="/profile?tab=tournaments" onClick={() => setOpen(false)} className={itemClass}>
              <Trophy className="h-4 w-4" /> Turnuvalarım
            </Link>
            <Link role="menuitem" to="/friends" onClick={() => setOpen(false)} className={itemClass}>
              <Users className="h-4 w-4" /> Arkadaşlarım
            </Link>
            <Link role="menuitem" to="/notifications" onClick={() => setOpen(false)} className={itemClass}>
              <Bell className="h-4 w-4" /> Bildirimler
              {unreadCount > 0 && <span className="ml-auto text-xs font-semibold text-bozok-primary">{unreadCount}</span>}
            </Link>
            <Link role="menuitem" to="/account/settings" onClick={() => setOpen(false)} className={itemClass}>
              <Settings className="h-4 w-4" /> Hesap ayarları
            </Link>
          </nav>

          {canManageOrganization && (
            <div className="border-t border-bozok-border py-2">
              <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className={itemClass}>
                <Swords className="h-4 w-4" /> Organizasyon yönetimi
              </Link>
            </div>
          )}

          {signOutError && <p role="alert" className="px-3 py-2 text-xs text-red-300">{signOutError}</p>}
          {unreadCountError && <p role="alert" className="px-3 py-2 text-xs text-red-300">{unreadCountError}</p>}
          <div className="border-t border-bozok-border pt-2">
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setSignOutError('');
                void onSignOut()
                  .then(() => setOpen(false))
                  .catch((error: unknown) =>
                    setSignOutError(error instanceof Error ? error.message : 'Çıkış yapılamadı.')
                  );
              }}
              className={`${itemClass} w-full text-left`}
            >
              <LogOut className="h-4 w-4" /> Çıkış yap
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
