import React from 'react';
import { Link } from 'react-router-dom';
import { PLATFORM_BRAND } from '../constants/brand';

export const BrandMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <img
    src={PLATFORM_BRAND.logoUrl}
    alt=""
    aria-hidden="true"
    className={className}
    draggable={false}
  />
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
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-bozok-primary/40 bg-[#0b0c0f] p-1 text-bozok-primary shadow-[0_0_18px_rgba(201,164,77,0.08)]">
      <BrandMark className="h-full w-full object-contain" />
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
