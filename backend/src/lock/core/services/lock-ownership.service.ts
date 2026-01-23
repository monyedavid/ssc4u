import { ILockOwnershipService } from '../interfaces/lock-ownership-service.interface';
import { ILockRepository } from '../interfaces/lock-repository.interface';
import { LOCK_LOST_REASON, LOCK_ERROR_MESSAGES } from '../constants';
import { LockError } from '../errors/lock.error';

/**
 * Storage-agnostic implementation of the lock ownership service.
 * It takes an ILockRepository implementation via constructor injection.
 *
 * Validates lock ownership before allowing protected operations.
 */

/* eslint-disable @typescript-eslint/no-unused-vars */
export class LockOwnershipService implements ILockOwnershipService {
  constructor(private readonly locks: ILockRepository) {}

  /**
   * Ensures the provided user/version own the current lock for the key.
   * Throws a `LockOwnershipError` with a descriptive reason otherwise.
   */
  async checkOwnership(key: string, user: number, version: number | undefined): Promise<void> {
    if (version === undefined || version === null) {
      throw new LockError({
        lock: ['Missing lockVersion. Acquire a lock before editing.'],
        reason: ['missing_version'],
        key: [key],
        statusCode: 423
      });
    }

    const current = await this.locks.get(key);
    if (!current) {
      throw new LockError({
        lock: [LOCK_ERROR_MESSAGES.NO_ACTIVE_LOCK],
        reason: [LOCK_LOST_REASON.NOT_FOUND],
        key: [key],
        statusCode: 423
      });
    }

    if (current.user !== user) {
      throw new LockError({
        lock: [LOCK_ERROR_MESSAGES.NOT_LOCK_HOLDER],
        reason: [LOCK_LOST_REASON.NOT_OWNER],
        key: [key],
        statusCode: 423,
        holder: [JSON.stringify({ user: current.user, userName: current.userName, version: current.version })],
      });
    }

    if (current.version !== version) {
      throw new LockError({
        lock: [LOCK_ERROR_MESSAGES.VERSION_MISMATCH],
        reason: [LOCK_LOST_REASON.VERSION_MISMATCH],
        key: [key],
        statusCode: 423,
        holder: [JSON.stringify({ user: current.user, userName: current.userName, version: current.version })],
      });
    }
  }
}
