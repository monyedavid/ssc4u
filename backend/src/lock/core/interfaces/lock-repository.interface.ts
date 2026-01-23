import { AcquireResult, RenewResult, ReleaseResult, GetLockState } from '../types';

/**
 * Abstract repository interface for an entities Lock operations.
 * This interface defines the contract that all Lock repository implementations must follow,
 * regardless of the underlying storage mechanism (database, Redis, in-memory, etc.).
 */
export interface ILockRepository {
  /**
   * Attempts to acquire a lock on an an entity.
   *
   * Behavior:
   * - On no lock exists: creates and grants lock
   * - On lock exists but expired: takes over and grants lock
   * - On lock exists and held by same user: refreshes expiration and grants lock
   * - On lock exists and held by different user: returns conflict (unless force=true)
   * - On `force=true` and `user===owner`: forcefully takes over lock from any holder
   *
   * @param key - Entity identifier
   * @param owner - Entity's owner
   * @param user - The requesting user's ID
   * @param userName - The requesting user's username
   * @param force - If true, allows owner to forcefully take over the lock
   * @returns AcquireResult with either LOCK_GRANTED or LOCK_CONFLICT status
   */
  acquire(
    key: string,
    owner: number | null,
    user: number,
    userName: string,
    force?: boolean,
  ): Promise<AcquireResult>;

  /**
   * Extends the expiration time of an existing lock.
   *
   * Requirements for renewal:
   * - Lock exists and is active
   * - Requesting user owns the lock (user matches)
   * - Version matches (optimistic concurrency)
   *
   * @param key - The an entity identifier
   * @param user - The requesting user's ID
   * @param version - The expected lock version
   * @returns RenewResult with either LockGrantedResponse or LockLostResponse
   */
  renew(key: string, user: number, version: number): Promise<RenewResult>;

  /**
   * Releases an active lock, making the an entity available for others to lock.
   *
   * Validates:
   * - Lock exists and is active
   * - Requesting user owns the lock (user matches)
   * - Version matches (optimistic concurrency)
   *
   * @param key - The an entity identifier
   * @param user - The requesting user's ID
   * @param version - The expected lock version
   * @returns ReleaseResult with either LockReleasedResponse or LockLostResponse
   */
  release(key: string, user: number, version: number): Promise<ReleaseResult>;

  /**
   * Retrieves the current lock information for an an entity.
   *
   * @param key - The an entity identifier
   * @returns Lock information with TTL if active, null if no active lock exists
   */
  get(key: string): Promise<GetLockState>;
}
