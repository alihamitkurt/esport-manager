import React from 'react';
import { Link } from 'react-router-dom';
import { PLATFORM_BRAND } from '../constants/brand';

export const BrandMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 48 48"
    fill="none"
    className={className}
  >
    <path d="M12 8h24M12 8v32M12 24h19M12 40h24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <path d="m31 16 5 8-5 8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const BrandLockup: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className = '' }) => (
  <Link
    to="/"
    aria-label={`${PLATFORM_BRAND.name} ana sayfa`}
    className={`inline-flex min-w-0 items-center gap-3 ${className}`}
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-bozok-primary/40 bg-bozok-primary/10 text-bozok-primary">
      {PLATFORM_BRAND.logoUrl ? (
        <img src={PLATFORM_BRAND.logoUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-[inherit] object-contain p-1" />
      ) : (
        <BrandMark className="h-7 w-7" />
      )}
    </span>
    {!compact && (
      <span className="flex min-w-0 flex-col leading-none">
        <span className="truncate text-sm font-black tracking-[0.12em] text-bozok-text">
          {PLATFORM_BRAND.name}
        </span>
      </span>
    )}
  </Link>
);
