import { useEffect } from 'react';
import { store } from '../../../../state/store';
import { LOCK_STATUS } from '../../../../constants';
import { LOCK_CONFIG } from '../../../../config/lock.config';
import { LockService } from 'frontend/src/services/lock';

/**
 * Consolidates:
 *  - Page unload handler
 *  - Hash change handler
 *  - Visibility change handler
 */
export function useLockCleanup(forced: boolean, lockService: LockService): void {

  // Unload + hashchange cleanup
  useEffect(() => {
    const releaseLockIfHeld = () => {
      const state = store.getState().editor;
      const hasLock =
        state.lockStatus === LOCK_STATUS.GRANTED &&
        typeof state.lockInfo?.version === 'number';
      if (hasLock) lockService.release();
      lockService.endRenew();
    };

    const onBeforeUnloadorHasChange = () => {
      try {
        releaseLockIfHeld();
      } finally {
        lockService.endRenew();
      }
    };

    window.addEventListener('beforeunload', onBeforeUnloadorHasChange);
    window.addEventListener('hashchange', () => onBeforeUnloadorHasChange);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnloadorHasChange);
      window.addEventListener('hashchange', () => onBeforeUnloadorHasChange);
    };
  }, []);

  // Visibility change handling
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden || forced) {
        lockService.endRenew();
      } else {
        lockService.startRenew(LOCK_CONFIG.RENEW_INTERVAL_MS);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [forced]);
}
