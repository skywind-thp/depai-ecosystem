import { useCallback } from 'react';
import type { User } from 'firebase/auth';

export interface ApiRequestOptions extends RequestInit {
  requireAuth?: boolean;
}

/**
 * Creates a reusable JSON API requester that attaches Firebase ID token
 * when available (or throws when requireAuth is true and no user exists).
 */
export function useApiClient(user: User | null) {
  return useCallback(
    async <T = Record<string, unknown>>(path: string, init: ApiRequestOptions = {}): Promise<T> => {
      const { requireAuth = false, headers: customHeaders, ...rest } = init;
      if (requireAuth && !user) {
        throw new Error('Phiên đăng nhập không hợp lệ.');
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(customHeaders as Record<string, string> | undefined),
      };

      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(path, {
        ...rest,
        headers,
        cache: 'no-store',
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
            ? result.error
            : `Request failed (${response.status}).`;
        throw new Error(message);
      }

      return result as T;
    },
    [user]
  );
}
