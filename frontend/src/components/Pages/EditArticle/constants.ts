export const MESSAGES = {
  FORCE_LOCK_TITLE: "You've Been Bumped!",
  FORCE_LOCK_MESSAGE: 'has taken over editing. Save your changes locally before continuing.',
  BACKUP_SUCCESS: 'Draft saved to local storage.',
  BACKUP_INSTRUCTION: 'Restore your backup after re-acquiring the lock when the article becomes available.',
  LOCK_REQUIRED_ERROR: 'Cannot save: no active editing session. Please refresh and try again.',
} as const;
