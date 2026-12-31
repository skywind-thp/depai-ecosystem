import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'raised' | 'interactive' | 'glow';
}

export const Card: React.FC<CardProps> = ({ variant = 'default', className = '', children, ...props }) => (
  <div {...props} className={['ds-card', variant === 'default' ? '' : `ds-card--${variant}`, className].filter(Boolean).join(' ')}>
    {children}
  </div>
);
