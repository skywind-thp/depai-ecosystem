import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { AccessState } from '../types/ui';

/**
 * Verifies whether the current authenticated user holds the server-side
 * admin custom claim by querying GET /api/admin/me.
 * This is strictly a UX check; actual authorization is enforced server-side.
 */
export function useAdminAccess(user: User | null): AccessState {
  const [access, setAccess] = useState<AccessState>('checking');

  useEffect(() => {
    let active = true;
    if (!user) {
      setAccess('denied');
      return () => {
        active = false;
      };
    }

    setAccess('checking');
    user
      .getIdToken()
      .then((token) =>
        fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
      )
      .then((response) => {
        if (!active) return;
        if (response.ok) {
          setAccess('allowed');
        } else if (response.status === 401 || response.status === 403) {
          setAccess('denied');
        } else {
          setAccess('error');
        }
      })
      .catch(() => {
        if (active) setAccess('error');
      });

    return () => {
      active = false;
    };
  }, [user]);

  return access;
}
