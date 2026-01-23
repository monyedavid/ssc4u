import { ILockEntity } from './lock-entity.interface';

/**
 * Abstract storage interface for lock persistence.
 * This interface is focused purely on lock data operations,
 * with no base-entity-specific concerns.
 * 
 * This interface defines the contract that all lock storage implementations must follow,
 * allowing the lock repository to work with different storage backends (SQL, Redis, etc.)
 * without being coupled to any specific technology.
 *
 * Implementations must ensure:
 * - Thread-safety/concurrency control appropriate to the storage backend
 * - Atomicity of operations where required
 * - Proper handling of lock expiration
 */
export interface ILockStore {
  /**
   * Finds a lock entity by key.
   *
   * @param key - underlying entities identifier
   * @param forUpdate - acquires an exclusive lock (e.g., SELECT FOR UPDATE in SQL)
   * @returns lock entity if found, null otherwise
   */
  findLockByKey(key: string, forUpdate: boolean): Promise<ILockEntity | null>;

  /**
   * Saves (creates or updates) a lock entity.
   *
   * @param entity - The lock entity to save
   */
  save(entity: ILockEntity): Promise<void>;

  /**
   * Atomically increments the version number for a lock.
   * For optimistic concurrency control.
   * 
   * Implementations should throw a LockError (or equivalent domain error)
   * if the lock does not exist.
   *
   * @param key - underlying entities identifier
   * @returns The new version number after incrementing
   */
  incrementVersion(key: string): Promise<number>;

  /**
   * Determines if a lock entity is currently active.
   * A lock is considered active if:
   * - The entity exists (not null)
   * - It has a userId (someone holds the lock)
   * - It has an expiresAt timestamp
   * - The expiration time is in the future
   *
   * @param entity - The lock entity to check (can be null)
   * @param now - Current timestamp in milliseconds (defaults to Date.now())
   * @returns True if the lock is active (and entity is not null), false otherwise
   */
  isActive(entity: ILockEntity | null, now?: number): entity is ILockEntity;

  /**
   * Calculates the time-to-live (TTL) for a lock entity.
   *
   * @param entity - The lock entity
   * @param now - Current timestamp in milliseconds (defaults to Date.now())
   * @returns Remaining TTL in milliseconds, or 0 if expired/invalid
   */
  calculateTtl(entity: ILockEntity, now?: number): number;
}
