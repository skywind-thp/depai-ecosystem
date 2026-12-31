import React from 'react';

export type CoreWidth = 'wide' | 'standard' | 'narrow';
export type CoreSpacing = 'compact' | 'normal' | 'relaxed';

const widths: Record<CoreWidth, string> = {
  wide: 'max-w-[1440px]',
  standard: 'max-w-7xl',
  narrow: 'max-w-4xl',
};
const spacing: Record<CoreSpacing, string> = {
  compact: 'space-y-5 py-5',
  normal: 'space-y-8 py-8',
  relaxed: 'space-y-12 py-10',
};

export const CorePageFrame: React.FC<{
  children: React.ReactNode;
  width?: CoreWidth;
  spacingPreset?: CoreSpacing;
  className?: string;
}> = ({ children, width = 'standard', spacingPreset = 'normal', className = '' }) => (
  <div className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${widths[width]} ${spacing[spacingPreset]} ${className}`}>
    {children}
  </div>
);

export const CoreSection: React.FC<{
  children: React.ReactNode;
  title?: string;
  description?: string;
  className?: string;
}> = ({ children, title, description, className = '' }) => (
  <section className={`min-w-0 ${className}`}>
    {(title || description) && (
      <header className="mb-5 space-y-2">
        {title && <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">{title}</h2>}
        {description && <p className="max-w-3xl text-sm leading-6 text-slate-400">{description}</p>}
      </header>
    )}
    {children}
  </section>
);

export const CoreSurface: React.FC<{
  children: React.ReactNode;
  tone?: 'default' | 'raised' | 'muted';
  className?: string;
}> = ({ children, tone = 'default', className = '' }) => {
  const tones = {
    default: 'cyber-card border border-white/10',
    raised: 'cyber-card-glow border border-cyan-400/20',
    muted: 'border border-white/10 bg-white/[0.03]',
  };
  return <div className={`min-w-0 rounded-2xl p-5 sm:p-6 ${tones[tone]} ${className}`}>{children}</div>;
};

export const CoreResponsiveGrid: React.FC<{
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}> = ({ children, columns = 3, className = '' }) => {
  const cols = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3',
    4: 'grid-cols-2 lg:grid-cols-4',
  };
  return <div className={`grid min-w-0 gap-4 ${cols[columns]} ${className}`}>{children}</div>;
};

export const CorePageHeading: React.FC<{
  eyebrow?: string;
  title: string;
  description?: string;
}> = ({ eyebrow, title, description }) => (
  <header className="min-w-0 space-y-3">
    {eyebrow && <p className="font-mono text-[11px] tracking-[.18em] text-cyan-400">{eyebrow}</p>}
    <h1 className="break-words font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">{title}</h1>
    {description && <p className="max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">{description}</p>}
  </header>
);
