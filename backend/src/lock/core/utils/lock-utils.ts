import { ILockEntity } from '../interfaces';

// Utility functions for Lock entity `ILockEntity` operations.

/**
 * These are pure functions that can be used by any lock store implementation.
 * Checks if a lock entity is currently active (not expired and has a user).
 *
 * This function narrows the type from `ILockEntity | null` to `ILockEntity` when it returns true,
 * eliminating the need for non-null assertions in calling code.
 */
export function isLockActive(entity: ILockEntity | null, now = Date.now()): entity is ILockEntity {
  if (!entity) return false;
  if (!entity.expiresAt) return false;
  if (!entity.user) return false;

  const expiresAtMs = entity.expiresAt instanceof Date ? entity.expiresAt.getTime() : entity.expiresAt;
  return expiresAtMs > now;
}

// Calculate time-to-live (TTL) in milliseconds for a lock entity.
export function calculateLockTtl(entity: ILockEntity, now = Date.now()): number {
  if (!entity.expiresAt) return 0;

  const expiresAtMs = entity.expiresAt instanceof Date ? entity.expiresAt.getTime() : entity.expiresAt;
  const remaining = expiresAtMs - now;
  return remaining > 0 ? remaining : 0;
}
