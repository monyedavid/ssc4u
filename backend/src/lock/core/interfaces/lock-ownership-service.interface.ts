/**
 * Abstract service interface for lock ownership validation.
 * This interface defines the contract for validating that a user owns
 * a lock before performing protected operations (e.g., updating an entity).
 *
 * Implementations should throw LockOwnershipError when validation fails:
 * 
 * Validation failures:
 *   - version is undefined/null (missing lock version)
 *   - No active lock exists for the key
 *   - Lock is held by a different user
 *   - Lock version doesn't match (stale lock)
 */
export interface ILockOwnershipService {
  /**
   * Validates that the specified user owns the active lock for an entity.
   *
   * @param key - The entity identifier
   * @param user - The user ID to validate ownership
   * @param version - The expected lock version (must be defined)
   * @throws LockOwnershipError on validation failures.
   */
  checkOwnership(key: string, user: number, version: number | null | undefined): Promise<void>;
}
