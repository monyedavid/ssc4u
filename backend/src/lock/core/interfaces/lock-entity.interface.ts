/**
 * Abstract representation of an underlying entity's <E> lock.
 * This interface defines the data structure independent of the storage mechanism.
 *
 * Implementations can use:
 * - Database entities (MikroORM, TypeORM, etc.)
 * - Redis hash/JSON structures
 * - In-memory data structures or any other storage provider
 */
export interface ILockEntity {
  key: string; // Serves as primary key - FK to undelrying entities own unique identifier

  owner: number | null // ID of the underlying entites owner (who can force takeover)

  user: number | null; // ID of the user currently holding the lock (null if not acquired)

  userName: string | null; // username of the user currently holding the lock (null if not acquired)

  version: number; // Lock version number for optimistic concurrency control

  acquiredAt: Date | null; // Timestamp when the lock was acquired (null if not currently held) 

  leaseMs: number | null; // Lock lease duration in milliseconds (null if not currently held)

  expiresAt: Date | null; //  Timestamp when the lock will expire (null if not currently held)

}
