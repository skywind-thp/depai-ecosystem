import React from 'react';

export interface SectionHeadingProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  id?: string;
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ title, description, eyebrow, actions, id, className = '' }) => (
  <div className={['ds-section-heading', className].filter(Boolean).join(' ')}>
    <div>
      {eyebrow && <p className="ds-section-heading__eyebrow">{eyebrow}</p>}
      <h2 id={id} className="ds-section-heading__title">{title}</h2>
      {description && <p className="ds-section-heading__description">{description}</p>}
    </div>
    {actions && <div>{actions}</div>}
  </div>
);
