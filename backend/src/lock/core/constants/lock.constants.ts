// Lock status values
export const LOCK_STATUS = {
  GRANTED: 'LOCK_GRANTED',
  CONFLICT: 'LOCK_CONFLICT',
  LOST: 'LOCK_LOST',
  RELEASED: 'LOCK_RELEASED',
  TAKEN_OVER: 'LOCK_TAKEN_OVER',
  STATE: 'LOCK_STATE'
} as const;

// Lock lost reasons
export const LOCK_LOST_REASON = {
  NOT_FOUND: 'not_found',
  NOT_OWNER: 'not_owner',
  EXPIRED_OR_TAKEN: 'expired_or_taken',
  VERSION_MISMATCH: 'version_mismatch',
  NO_OWNER: 'no_owner',
} as const;

// Default/fallback values
export const LOCK_DEFAULTS = {
  UNKNOWN: 'unknown',
} as const;

// Error messages
export const LOCK_ERROR_MESSAGES = {
  FORCE_TAKEOVER_NOT_OWNER: 'Only the owner can force takeover',
  NO_ACTIVE_LOCK: 'No active lock found',
  NOT_LOCK_HOLDER: 'You do not hold this lock',
  VERSION_MISMATCH: 'Lock version does not match',
} as const;
