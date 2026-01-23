import { LockResponse } from '@/lock/core/types';
import { LOCK_STATUS } from '@/lock/core/constants';
import { LockHttpFieldMapping } from '../interfaces';

/**
 * Factory function that converts generic LockResponse objects
 * to entity-specific response objects by remapping field names according to
 * the provided configuration. Transformation maintains the discriminated union structure of LockResponse,
 * allowing type narrowing based on the status field.
 *
 * @param fieldMapping - Configuration specifying how to map generic fields to entity fields
 * @returns Transformer function that converts LockResponse to entity-specific response
 *
 * @example
 * const transformArticleResponse = createLockResponseTransformer({
 *   keyField: 'slug',
 *   ownerField: 'authorId',
 *   userField: 'userId'
 * });
 *
 * const articleResponse = transformArticleResponse(genericLockResponse);
 * // { status: 'LOCK_GRANTED', slug: 'how-to-train-a-dragon', authorId: 123, userId: 456, ... }
 */
export function createLockResponseTransformer<TEntityResponse = any>(
  fieldMapping: LockHttpFieldMapping
): (response: LockResponse) => TEntityResponse {
  const { keyField, ownerField, userField } = fieldMapping;

  return (response: LockResponse): TEntityResponse => {
    switch (response.status) {
      case LOCK_STATUS.GRANTED:
        return {
          status: LOCK_STATUS.GRANTED,
          [keyField]: response.key,
          [ownerField]: response.owner,
          [userField]: response.user,
          userName: response.userName,
          version: response.version,
          leaseMsRemaining: response.leaseMsRemaining,
        } as TEntityResponse;

      case LOCK_STATUS.CONFLICT:
        return {
          status: LOCK_STATUS.CONFLICT,
          [keyField]: response.key,
          [ownerField]: response.owner,
          [userField]: response.user,
          userName: response.userName,
          version: response.version,
          leaseMsRemaining: response.leaseMsRemaining,
        } as TEntityResponse;

      case LOCK_STATUS.LOST:
        return {
          status: LOCK_STATUS.LOST,
          [keyField]: response.key,
          reason: response.reason,
        } as TEntityResponse;

      case LOCK_STATUS.RELEASED:
        return {
          status: LOCK_STATUS.RELEASED,
          [keyField]: response.key,
        } as TEntityResponse;

      case LOCK_STATUS.TAKEN_OVER:
        return {
          status: LOCK_STATUS.TAKEN_OVER,
          [keyField]: response.key,
          [ownerField]: response.owner,
          userName: response.userName,
          version: response.version,
        } as TEntityResponse;

      default: {
        // Exhaustiveness check - ensures all status types are handled
        const _exhaustive: never = response;
        throw new Error(`Unhandled lock response status: ${JSON.stringify(_exhaustive)}`);
      }
    }
  };
}
