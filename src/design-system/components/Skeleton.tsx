import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLSpanElement> {
  width?: string | number;
  height?: string | number;
  circle?: boolean;
}

export const Skeleton: React.FC<SkeletonProps> = ({ width, height, circle = false, className = '', style, ...props }) => (
  <span
    {...props}
    aria-hidden="true"
    className={['ds-skeleton', circle ? 'rounded-full' : '', className].filter(Boolean).join(' ')}
    style={{ width, height, ...style }}
  />
);
