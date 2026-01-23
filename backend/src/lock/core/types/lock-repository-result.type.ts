import {
  LockGrantedResponse,
  LockConflictResponse,
  LockLostResponse,
  LockReleasedResponse,
} from './lock-response.type';

/**
 * Result type for lock acquisition attempts.
 * Returns euther a granted lock or a conflict with another holder.
 */
export type AcquireResult = LockGrantedResponse | LockConflictResponse;

/**
 * Result type for lock renewal attempts.
 * Returns euther the renewed lock state or why it was lost.
 */
export type RenewResult = LockGrantedResponse | LockLostResponse;

/**
 * Result type for lock release attempts.
 * Returns euther confirmation of release or why it failed.
 */
export type ReleaseResult = LockReleasedResponse | LockLostResponse;
