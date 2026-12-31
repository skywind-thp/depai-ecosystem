import React from 'react';
import type { AccessState } from '../shared/types/ui';

interface AccessStateViewProps {
  access: Exclude<AccessState, 'allowed'>;
  kicker?: string;
  title?: string;
  actionHref?: string;
  actionLabel?: string;
}

/**
 * Shared guard view for loading, unauthorized, and verification-error states.
 * Note: Client-side guards only control UX; authoritative checks remain server-side.
 */
export const AccessStateView: React.FC<AccessStateViewProps> = ({
  access,
  kicker = 'DEPAI CMS',
  title = 'Visual Page Builder',
  actionHref = '#/admin',
  actionLabel = 'Mở cổng quản trị',
}) => {
  const message =
    access === 'checking'
      ? 'Đang xác minh quyền quản trị...'
      : access === 'denied'
        ? 'Bạn cần đăng nhập bằng tài khoản có quyền admin.'
        : 'Không thể xác minh quyền quản trị.';

  return (
    <section className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 text-center">
      <p className="page-kicker">{kicker}</p>
      <h1 className="mt-3 text-2xl font-semibold text-white">{title}</h1>
      <p role={access === 'checking' ? 'status' : 'alert'} className="mt-3 text-sm text-slate-400">
        {message}
      </p>
      <a href={actionHref} className="button-secondary mt-6">
        {actionLabel}
      </a>
    </section>
  );
};
