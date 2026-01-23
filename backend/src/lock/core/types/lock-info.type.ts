// Current Lock state derived from ILockEntity
export type LockState = {
  key: string;
  owner: number | null;
  user: number;
  userName: string;
  version: number;
  acquiredAt: number;
  leaseMs: number;
}

/**
 * Extended lock state including time-to-live.
 * Returns null if no active lock exists.
 */
export type GetLockState = (LockState & { ttlMs: number }) | null;
