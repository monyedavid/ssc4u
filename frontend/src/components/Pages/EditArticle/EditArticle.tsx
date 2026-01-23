import React, { Fragment, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { updateArticle } from '../../../services/conduit';
import { useStore, useDispatch } from '../../../state/storeHooks';
import { ArticleEditor } from '../../ArticleEditor/ArticleEditor';
import {
  startSubmitting,
  updateErrors,
} from '../../ArticleEditor/ArticleEditor.slice';
import { LOCK_CONFIG } from '../../../config/lock.config';
import { LOCK_STATUS } from '../../../constants';
import type { ArticleUpdatesForEditor } from '../../../types/article';
import { MESSAGES } from './constants';
import { useArticleLoader } from './hooks/useArticleLoader';
import { useLockSubscription } from './hooks/useLockSubscription';
import { useLockCleanup } from './hooks/useLockCleanup';
import { ForcedLockModal } from './components/ForcedLockModal';
import { store } from '../../../state/store';
import { LockApiClient, LockEventEmitter, LockHeartbeat, LockPoller, LockService } from '../../../services/lock';

export function EditArticle() {
  const { slug } = useParams<{ slug: string }>();

  // Data loading
  const { loading } = useArticleLoader(slug);

    // Use shared singleton lock service
  const lockService = useMemo(() => {
    const api = new LockApiClient();
    const events = new LockEventEmitter();
    const heartbeat = new LockHeartbeat(api, events);
    const poller = new LockPoller(api, events);
    return new LockService(api, poller, heartbeat, events);
  }, []);

  // Lock lifecycle, forced takeover, backup handlers
  const {
    forced,
    // forcedDraft is maintained inside the hook; not needed here directly
    forcer,
    backupSaved,
    handleBackupSave,
    handleContinue,
  } = useLockSubscription(lockService, slug);

  // Cleanup handlers (unload, hash, visibility)
  useLockCleanup(Boolean(forced), lockService);

  // Auth/ownership info for force unlock capability
  const { user } = useStore(({ app }) => app);
  const { lockInfo } = useStore(({ editor }) => ({ lockInfo: editor.lockInfo }));
  const canForce = !!(slug && lockInfo?.authorId && user?.id && lockInfo.authorId === user.id);

  // Force unlock by article owner
  const handleForceLock = useCallback(() => {
    if (!slug) return;
    lockService.force(slug);
  }, [slug, lockService]);

  const dispatch = useDispatch();

  const handleSubmit = useCallback(async (ev: React.FormEvent) => {
    ev.preventDefault();

    const editorState = store.getState().editor;
    const lockVersion = editorState.lockInfo?.version;

    // Validate lock
    if (typeof lockVersion !== 'number') {
      dispatch(updateErrors({ lock: [MESSAGES.LOCK_REQUIRED_ERROR] }));
      return;
    }

    dispatch(startSubmitting());

    // Build payload with lock version
    const payload: ArticleUpdatesForEditor = { ...editorState.article, lockVersion };

    const result = await updateArticle(slug!, payload);

    // Reusable redirect function
    const redirect = (toSlug: string) => {
      location.hash = `#/article/${toSlug}`;
    };

    result.match({
      err: (errors) => dispatch(updateErrors(errors)),
      ok: ({ slug: newSlug }) => {
        // Get fresh state and release lock if still held
        const fresh = store.getState().editor;
        const hasLock =
          fresh.lockStatus === LOCK_STATUS.GRANTED &&
          typeof fresh.lockInfo?.version === 'number';

        if (hasLock) {
          lockService.release();
          setTimeout(() => redirect(newSlug), LOCK_CONFIG.REDIRECT_AFTER_RELEASE_DELAY_MS);
        } else {
          redirect(newSlug);
        }
      },
    });
  }, [slug, lockService, dispatch]);

  return (
    <Fragment>
      {!loading && (
        <ArticleEditor
          onSubmit={handleSubmit}
          onForceUnlock={canForce && slug ? handleForceLock : undefined}
        />
      )}

      {forced && (
        <ForcedLockModal
          forced={forced}
          forcer={forcer}
          backupSaved={backupSaved}
          onBackupSave={handleBackupSave}
          onContinue={handleContinue}
        />
      )}
    </Fragment>
  );
}
