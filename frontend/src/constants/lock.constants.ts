// Lock status values
export const LOCK_STATUS = {
  GRANTED: 'LOCK_GRANTED',
  CONFLICT: 'LOCK_CONFLICT',
  LOST: 'LOCK_LOST',
  RELEASED: 'LOCK_RELEASED',
  TAKEN_OVER: 'LOCK_TAKEN_OVER',
} as const;

// Lock lost reasons
export const LOCK_LOST_REASON = {
  NOT_FOUND: 'not_found',
  NOT_OWNER: 'not_owner',
  EXPIRED_OR_TAKEN: 'expired_or_taken',
  VERSION_MISMATCH: 'version_mismatch',
} as const;

// Client messages
export const LOCK_MESSAGES = {
  CONFLICT_DEFAULT: 'Someone is currently working on this.',
  LOCK_LOST: 'Sorry your lock has been lost',
  OFFLINE: 'No internet',
} as const;

export type LockStatusT = typeof LOCK_STATUS[keyof typeof LOCK_STATUS];
export type LockLostReasonT = typeof LOCK_LOST_REASON[keyof typeof LOCK_LOST_REASON];
