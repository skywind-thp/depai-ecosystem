import React from 'react';

export interface StatusNoticeProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
}

export const StatusNotice: React.FC<StatusNoticeProps> = ({ tone = 'info', title, className = '', children, ...props }) => (
  <div {...props} className={['ds-notice', `ds-notice--${tone}`, className].filter(Boolean).join(' ')} role={props.role ?? 'status'}>
    <div className="min-w-0">
      {title && <p className="mb-1 text-sm font-semibold">{title}</p>}
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  </div>
);
