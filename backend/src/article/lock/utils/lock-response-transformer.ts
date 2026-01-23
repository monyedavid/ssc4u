import { LockResponse } from '@/lock/core/types';
import { LOCK_STATUS } from '@/lock/core/constants';

/**
 * Article-specific lock response types.
 * Transforms generic lock terminology to Article domain:
 * - key → slug (article identifier)
 * - owner → authorId (article author)
 * - user → userId (lock holder)
 */

export interface ArticleLockGrantedResponse {
  status: typeof LOCK_STATUS.GRANTED;
  slug: string;
  authorId: number | null;
  userId: number;
  userName: string;
  version: number;
  leaseMsRemaining: number;
}

export interface ArticleLockConflictResponse {
  status: typeof LOCK_STATUS.CONFLICT;
  slug: string;
  authorId: number | null;
  userId: number;
  userName: string;
  version: number;
  leaseMsRemaining: number;
}

export interface ArticleLockLostResponse {
  status: typeof LOCK_STATUS.LOST;
  slug: string;
  reason: 'not_found' | 'not_owner' | 'expired_or_taken' | 'version_mismatch';
}

export interface ArticleLockReleasedResponse {
  status: typeof LOCK_STATUS.RELEASED;
  slug: string;
}

export interface ArticleLockTakenOverResponse {
  status: typeof LOCK_STATUS.TAKEN_OVER;
  slug: string;
  authorId: number | null;
  userName: string;
  version: number;
}

/**
 * Union type for all possible article lock responses
 */
export type ArticleLockResponse =
  | ArticleLockGrantedResponse
  | ArticleLockConflictResponse
  | ArticleLockLostResponse
  | ArticleLockReleasedResponse
  | ArticleLockTakenOverResponse;

/**
 * Transforms a generic LockResponse to an Article-specific response.
 *
 * Mapping:
 * - key → slug
 * - owner → authorId
 * - user → userId
 *
 * @param response - Generic lock response from LockService
 * @returns Article-specific lock response
 */
export function transformLockResponse(response: LockResponse): ArticleLockResponse {
  switch (response.status) {
    case LOCK_STATUS.GRANTED:
      return {
        status: LOCK_STATUS.GRANTED,
        slug: response.key,
        authorId: response.owner,
        userId: response.user,
        userName: response.userName,
        version: response.version,
        leaseMsRemaining: response.leaseMsRemaining,
      };

    case LOCK_STATUS.CONFLICT:
      return {
        status: LOCK_STATUS.CONFLICT,
        slug: response.key,
        authorId: response.owner,
        userId: response.user,
        userName: response.userName,
        version: response.version,
        leaseMsRemaining: response.leaseMsRemaining,
      };

    case LOCK_STATUS.LOST:
      return {
        status: LOCK_STATUS.LOST,
        slug: response.key,
        reason: response.reason,
      };

    case LOCK_STATUS.RELEASED:
      return {
        status: LOCK_STATUS.RELEASED,
        slug: response.key,
      };

    case LOCK_STATUS.TAKEN_OVER:
      return {
        status: LOCK_STATUS.TAKEN_OVER,
        slug: response.key,
        authorId: response.owner,
        userName: response.userName,
        version: response.version,
      };

    default: {
      // Exhaustiveness check
      const _exhaustive: never = response;
      throw new Error(`Unhandled lock response status: ${JSON.stringify(_exhaustive)}`);
    }
  }
}

