import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { BrandMark } from './BozokBrand';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }
> = ({ variant = 'secondary', className = '', ...props }) => {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bozok-button-primary border border-bozok-primary/70',
    secondary: 'border border-bozok-border bg-bozok-card text-bozok-text hover:border-zinc-600 hover:bg-bozok-secondary',
    ghost: 'border border-transparent text-bozok-muted hover:bg-bozok-card hover:text-bozok-text',
    danger: 'border border-red-900/70 bg-red-950/50 text-red-200 hover:bg-red-900/60',
  };
  return (
    <button
      {...props}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
};

export const Card: React.FC<
  React.HTMLAttributes<HTMLElement> & { as?: 'article' | 'section' | 'div' }
> = ({ as: Element = 'div', className = '', ...props }) => (
  <Element
    {...props}
    className={`rounded-2xl border border-bozok-border bg-bozok-card ${className}`}
  />
);

export const Badge: React.FC<
  React.HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'red' | 'green' | 'amber' }
> = ({ tone = 'neutral', className = '', ...props }) => {
  const tones = {
    neutral: 'border-bozok-border bg-bozok-secondary text-bozok-muted',
    red: 'border-bozok-primary/40 bg-bozok-primary/10 text-red-200',
    green: 'border-emerald-800/70 bg-emerald-950/40 text-emerald-200',
    amber: 'border-amber-800/70 bg-amber-950/40 text-amber-200',
  };
  return (
    <span
      {...props}
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]} ${className}`}
    />
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => (
  <input
    {...props}
    className={`min-h-11 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text placeholder:text-bozok-muted focus:border-bozok-primary focus:outline-none focus:ring-2 focus:ring-bozok-primary/20 ${className}`}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  ...props
}) => (
  <select
    {...props}
    className={`min-h-11 w-full rounded-lg border border-bozok-border bg-bozok-bg px-3 py-2 text-sm text-bozok-text focus:border-bozok-primary focus:outline-none focus:ring-2 focus:ring-bozok-primary/20 ${className}`}
  />
);

export const Avatar: React.FC<{
  name: string;
  src?: string;
  className?: string;
}> = ({ name, src, className = '' }) => (
  <span
    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-bozok-border bg-bozok-secondary text-sm font-bold text-bozok-text ${className}`}
  >
    {src ? (
      <img src={src} alt={name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
    ) : (
      name.trim().slice(0, 2).toLocaleUpperCase('tr-TR') || '?'
    )}
  </span>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Yükleniyor...',
}) => (
  <div
    role="status"
    className="flex min-h-40 items-center justify-center gap-3 text-sm text-bozok-muted"
  >
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-bozok-border border-t-bozok-primary" />
    {label}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-bozok-border bg-bozok-secondary/60 px-6 py-12 text-center">
    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-bozok-border bg-bozok-card text-bozok-primary">
    <BrandMark className="h-7 w-7" />
    </div>
    <h3 className="mt-4 text-base font-bold text-bozok-text">{title}</h3>
    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-bozok-muted">
      {description}
    </p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const Tabs: React.FC<{
  items: Array<{ id: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  label: string;
}> = ({ items, value, onChange, label }) => (
  <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
    {items.map((item) => (
      <button
        key={item.id}
        type="button"
        role="tab"
        aria-selected={value === item.id}
        onClick={() => onChange(item.id)}
        className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
          value === item.id
            ? 'border-bozok-primary/60 bg-bozok-primary/10 text-bozok-text'
            : 'border-bozok-border bg-bozok-card text-bozok-muted hover:text-bozok-text'
        }`}
      >
        {item.label}
      </button>
    ))}
  </div>
);

export const DataTable = <T,>({
  rows,
  columns,
  rowKey,
  caption,
}: {
  rows: T[];
  columns: Array<{
    id: string;
    header: string;
    render: (row: T) => React.ReactNode;
    className?: string;
  }>;
  rowKey: (row: T) => React.Key;
  caption: string;
}) => (
  <div className="overflow-x-auto rounded-xl border border-bozok-border">
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="bg-bozok-secondary text-xs uppercase tracking-wide text-bozok-muted">
        <tr>
          {columns.map((column) => (
            <th key={column.id} scope="col" className={`px-4 py-3 font-semibold ${column.className || ''}`}>
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-bozok-border bg-bozok-card">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="text-bozok-text">
            {columns.map((column) => (
              <td key={column.id} className={`px-4 py-3 ${column.className || ''}`}>
                {column.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Dropdown: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <details className="relative">
    <summary className="flex min-h-10 cursor-pointer list-none items-center rounded-lg border border-bozok-border bg-bozok-card px-3 text-sm font-medium text-bozok-text hover:border-zinc-600">
      {label}
    </summary>
    <div className="absolute right-0 z-30 mt-2 min-w-48 rounded-xl border border-bozok-border bg-bozok-card p-2 shadow-2xl">
      {children}
    </div>
  </details>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl border border-bozok-border bg-bozok-card p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-bozok-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg p-2 text-bozok-muted hover:bg-bozok-secondary hover:text-bozok-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
};
