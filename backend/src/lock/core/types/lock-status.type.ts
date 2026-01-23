
import { LOCK_STATUS } from '../constants';

/**
 * Lock status constants used throughout the lock system.
 * Centralized in core/constants to avoid drift.
 */
export const LOCK_GRANTED = LOCK_STATUS.GRANTED;
export const LOCK_CONFLICT = LOCK_STATUS.CONFLICT;
export const LOCK_LOST = LOCK_STATUS.LOST;
export const LOCK_RELEASED = LOCK_STATUS.RELEASED;
export const LOCK_TAKEN_OVER = LOCK_STATUS.TAKEN_OVER;
export const LOCK_STATE = LOCK_STATUS.STATE;

// Union type of all possible lock statuses
export type LockStatus =
  | typeof LOCK_GRANTED
  | typeof LOCK_CONFLICT
  | typeof LOCK_LOST
  | typeof LOCK_RELEASED
  | typeof LOCK_STATE
  | typeof LOCK_TAKEN_OVER;
