import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useStore } from '../../../../state/storeHooks';
import { store } from '../../../../state/store';
import { setLockState, setOffline } from '../../../ArticleEditor/ArticleEditor.slice';
import { LOCK_CONFIG } from '../../../../config/lock.config';
import { LOCK_STATUS } from '../../../../constants';
import settings from '../../../../config/settings';
import type { ArticleForEditor } from '../../../../types/article';
import { LockService } from 'frontend/src/services/lock';

export interface UseLockSubscriptionResult {
  forced: { slug: string; version: number } | null;
  forcedDraft: ArticleForEditor | null;
  forcer: string | null;
  backupSaved: boolean;
  handleBackupSave: () => void;
  handleContinue: () => void;
}

export function useLockSubscription(lockService: LockService, slug: string | undefined): UseLockSubscriptionResult {
  const dispatch = useDispatch();
  const { loading } = useStore(({ editor }) => ({ loading: editor.loading }));
  const [forced, setForced] = useState<{ slug: string; version: number } | null>(null);
  const [forcedDraft, setForcedDraft] = useState<ArticleForEditor | null>(null);
  const [backupSaved, setBackupSaved] = useState(false);
  const [forcer, setForcer] = useState<string | null>(null);

  // Lock service subscriptions and offline handling
  useEffect(() => {
    // Guard: require auth token
    const token = localStorage.getItem('token');
    if (!token) return;

    // Initialize offline state
    dispatch(setOffline(!navigator.onLine));

    // Browser online/offline listeners
    const onOnline = () => dispatch(setOffline(false));
    const onOffline = () => dispatch(setOffline(true));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Subscribe to lock state updates
    const unsubLockState = lockService.onLockState((msg) => {
      dispatch(setLockState(msg));
      if (msg.status === LOCK_STATUS.GRANTED) {
        lockService.startRenew(LOCK_CONFIG.RENEW_INTERVAL_MS);
      }
    });

    // Connectivity hooks
    const unsubConnect = lockService.onConnect(() => {
      dispatch(setOffline(false));
    });
    const unsubDisconnect = lockService.onDisconnect(() => {
      dispatch(setOffline(true));
    });

    // Forced lock takeover handling
    const unsubForced = lockService.onForcedLock(async (msg) => {
      if (slug && msg.slug !== slug) return;
      const draft = store.getState().editor.article;
      lockService.endRenew();
      dispatch(setLockState({ status: 'LOCK_LOST', slug: msg.slug, reason: 'expired_or_taken' } as any));
      setForced({ slug: msg.slug, version: msg.version ?? 0 });
      setForcedDraft(draft);
      setBackupSaved(false);
      setForcer(msg.userName ?? null);
    });

    // Effect cleanup
    return () => {
      try {
        const { lockInfo, lockStatus } = store.getState().editor;
        if (lockStatus === LOCK_STATUS.GRANTED && typeof lockInfo?.version === 'number') {
          lockService.release();
        }
      } finally {
        unsubLockState?.();
        unsubConnect?.();
        unsubDisconnect?.();
        unsubForced?.();
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        lockService.endRenew();
        setTimeout(() => lockService.disconnect(), LOCK_CONFIG.DISCONNECT_DELAY_MS);
      }
    };
  }, [slug, dispatch]);

  // Acquire lock when article finishes loading
  useEffect(() => {
    if (!loading && slug) {
      lockService.acquire(slug);
      lockService.startRenew(LOCK_CONFIG.RENEW_INTERVAL_MS);
    }
  }, [loading, slug]);

  // Continue after forced-lock: dismiss modal and navigate to article view
  const handleContinue = useCallback(() => {
    const targetSlug = forced?.slug ?? (slug as string);
    setForced(null);
    setForcedDraft(null);
    setForcer(null);
    location.hash = `#/article/${targetSlug}`;
  }, [forced, slug]);

  // Save backup of draft after being force-locked; auto-continue after delay
  const handleBackupSave = useCallback(() => {
    if (!forced || !forcedDraft) return;
    try {
      const key = `article:${forced.slug}:v${forced.version}:${Date.now()}`;
      const payload = { slug: forced.slug, version: forced.version, draft: forcedDraft };
      localStorage.setItem(key, JSON.stringify(payload));
      setBackupSaved(true);
      setTimeout(() => handleContinue(), settings.backupAutoContinueDelay);
    } catch {
      // Silently ignore quota/serialization errors
    }
  }, [forced, forcedDraft, handleContinue]);

  return { forced, forcedDraft, forcer, backupSaved, handleBackupSave, handleContinue };
}
