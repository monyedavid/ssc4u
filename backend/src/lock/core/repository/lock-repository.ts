import { ILockRepository } from '../interfaces/lock-repository.interface';
import { ILockEntity } from '../interfaces/lock-entity.interface';
import { ILockStore } from '../interfaces/lock-store.interface';
import {
  AcquireResult,
  RenewResult,
  ReleaseResult,
  GetLockState,
  LockState,
  LockGrantedResponse,
  LockConflictResponse,
  LockLostResponse,
  LockReleasedResponse,
} from '../types';
import { LOCK_CONFIG } from '../../config';
import { LOCK_DEFAULTS, LOCK_STATUS, LOCK_LOST_REASON, LOCK_ERROR_MESSAGES } from '../constants';
import { LockError } from '../errors/lock.error';

/**
 * Storage+Entity agnostic implementation of the Lock repository.
 * The underlying storage mechanism (SQL, Redis, etc.) is determined by the
 * `ILockStore` implementation passed to the constructor.
 *
 * Features:
 * - `ILockStore` abstraction for all storage operations
 * - Version-based optimistic concurrency control
 * - Force takeover mechanism for owners
 *
 */
export class LockRepository implements ILockRepository {
  constructor(private readonly store: ILockStore) { }

  // Helper: Build Partial<GetLockState>
  private toLockState(lock: ILockEntity): LockState {
    return {
      key: lock.key,
      owner: lock.owner,
      user: lock.user ?? -1,
      userName: lock.userName ?? LOCK_DEFAULTS.UNKNOWN,
      version: lock.version,
      acquiredAt: lock.acquiredAt?.getTime() ?? Date.now(),
      leaseMs: lock.leaseMs ?? LOCK_CONFIG.LEASE_MS,
    };
  }

  async acquire(
    key: string,
    owner: number | null,
    user: number,
    userName: string,
    force = false,
  ): Promise<AcquireResult> {
    const now = Date.now();
    const leaseMs = LOCK_CONFIG.LEASE_MS;
    const expiresAt = new Date(now + leaseMs);

    const existing = await this.store.findLockByKey(key, true);

    // No existing lock -> create new
    if (!existing) {
      const entity: ILockEntity = {
        key,
        owner: owner ?? null,
        user,
        userName,
        version: 1,
        acquiredAt: new Date(now),
        leaseMs,
        expiresAt,
      };
      await this.store.save(entity);
      return {
        status: LOCK_STATUS.GRANTED,
        key,
        owner: entity.owner,
        user: entity.user!,
        userName: entity.userName ?? LOCK_DEFAULTS.UNKNOWN,
        version: entity.version,
        leaseMsRemaining: leaseMs,
      } as LockGrantedResponse;
    }

    // Force takeover path
    if (force) {
      if (owner !== null && user !== owner) {
        // Only the owner can force takeover
        throw new LockError({
          lock: [LOCK_ERROR_MESSAGES.FORCE_TAKEOVER_NOT_OWNER],
          reason: [LOCK_LOST_REASON.NOT_OWNER],
          key: [key],
          holder: [
            JSON.stringify({
              user: existing.user,
              userName: existing.userName,
              version: existing.version,
            }),
          ],
        });
      }

      // Increment version atomically when lock exists (active or expired)
      const newVersion = await this.store.incrementVersion(key);

      existing.user = user;
      existing.userName = userName;
      // Update owner to the provided owner value in force path
      existing.owner = owner ?? existing.owner ?? null;
      existing.acquiredAt = new Date(now);
      existing.leaseMs = leaseMs;
      existing.expiresAt = expiresAt;
      existing.version = newVersion;

      await this.store.save(existing);

      return {
        status: LOCK_STATUS.GRANTED,
        key,
        owner: existing.owner,
        user,
        userName: existing.userName ?? LOCK_DEFAULTS.UNKNOWN,
        version: newVersion,
        leaseMsRemaining: leaseMs,
      } as LockGrantedResponse;
    }

    // Non-force: check active state
    const lock = existing as ILockEntity;
    if (this.store.isActive(existing, now)) {
      if (lock.user === user) {
        // Same user refresh (no version change)
        lock.userName = userName;
        lock.leaseMs = leaseMs;
        lock.expiresAt = expiresAt;

        await this.store.save(lock);

        return {
          status: LOCK_STATUS.GRANTED,
          key,
          owner: lock.owner,
          user,
          userName: lock.userName ?? LOCK_DEFAULTS.UNKNOWN,
          version: lock.version,
          leaseMsRemaining: leaseMs,
        } as LockGrantedResponse;
      }

      // Active and held by another user -> conflict
      return {
        status: LOCK_STATUS.CONFLICT,
        key,
        owner: lock.owner,
        user: lock.user ?? -1,
        userName: lock.userName ?? LOCK_DEFAULTS.UNKNOWN,
        version: lock.version,
        leaseMsRemaining: this.store.calculateTtl(existing, now),
      } as LockConflictResponse;
    } else {
      // Inactive/expired: take over (bump version locally, do not call incrementVersion)
      const newVersion = (lock.version ?? 0) + 1;

      // Preserve owner in non-force path
      lock.user = user;
      lock.userName = userName;
      lock.acquiredAt = new Date(now);
      lock.leaseMs = leaseMs;
      lock.expiresAt = expiresAt;
      lock.version = newVersion;

      await this.store.save(lock);

      return {
        status: LOCK_STATUS.GRANTED,
        key,
        owner: lock.owner,
        user,
        userName: lock.userName ?? LOCK_DEFAULTS.UNKNOWN,
        version: newVersion,
        leaseMsRemaining: leaseMs,
      } as LockGrantedResponse;
    }
  }

  async renew(key: string, user: number, version: number): Promise<RenewResult> {
    const now = Date.now();
    const leaseMs = LOCK_CONFIG.LEASE_MS;
    const lock = await this.store.findLockByKey(key, true);

    if (!this.store.isActive(lock, now)) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.NOT_FOUND,
      } as LockLostResponse;
    }

    if (lock.user !== user) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.NOT_OWNER,
      } as LockLostResponse;
    }

    if (lock.version !== version) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.VERSION_MISMATCH,
      } as LockLostResponse;
    }

    // Extend expiration
    lock.leaseMs = leaseMs;
    lock.expiresAt = new Date(now + leaseMs);

    await this.store.save(lock);

    return {
      status: LOCK_STATUS.GRANTED,
      key,
      owner: lock.owner,
      user: lock.user ?? -1,
      userName: lock.userName ?? LOCK_DEFAULTS.UNKNOWN,
      version: lock.version,
      leaseMsRemaining: leaseMs,
    } as LockGrantedResponse;
  }

  async release(key: string, user: number, version: number): Promise<ReleaseResult> {
    const now = Date.now();
    const lock = await this.store.findLockByKey(key, true);

    if (!this.store.isActive(lock, now)) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.NOT_FOUND,
      } as LockLostResponse;
    }

    if (lock.user !== user) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.NOT_OWNER,
      } as LockLostResponse;
    }

    if (lock.version !== version) {
      return {
        status: LOCK_STATUS.LOST,
        key,
        reason: LOCK_LOST_REASON.VERSION_MISMATCH,
      } as LockLostResponse;
    }

    // Clear holder fields; keep owner and version
    lock.user = null;
    lock.userName = null;
    lock.acquiredAt = null;
    lock.expiresAt = new Date(0);
    lock.leaseMs = null;

    await this.store.save(lock);

    return {
      status: LOCK_STATUS.RELEASED,
      key,
    } as LockReleasedResponse;
  }

  async get(key: string): Promise<GetLockState> {
    const lock = await this.store.findLockByKey(key, false);

    if (!this.store.isActive(lock)) {
      return null;
    }

    return {
      ...this.toLockState(lock),
      ttlMs: this.store.calculateTtl(lock),
    };
  }
}
