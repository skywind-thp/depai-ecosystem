import React from 'react';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
}

export const IconButton: React.FC<IconButtonProps> = ({ className = '', type = 'button', ...props }) => (
  <button {...props} type={type} className={['ds-icon-button', className].filter(Boolean).join(' ')} />
);
