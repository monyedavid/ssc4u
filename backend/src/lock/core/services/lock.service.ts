import { Logger } from '@nestjs/common';
import { ILockRepository } from '../interfaces/lock-repository.interface';
import { IBaseEntityResolver } from '../interfaces/base-entity-resolver.interface';
import {
  ILockContext,
  AcquireRequest,
  RenewOrReleaseRequest,
  StateRequest,
  LockResponse,
  LockGrantedResponse,
  LockConflictResponse,
  LockLostResponse,
  LockTakenOverResponse,
} from '../types';
import { LOCK_STATUS, LOCK_LOST_REASON } from '../constants';

/**
 * LockService - Core business logic for lock operations.
 *
 * This service is transport-agnostic and contains all the business logic
 * for acquiring, renewing, releasing, and querying lock state.
 *
 * It can be used by any transport layer (HTTP, WebSocket, gRPC, etc.)
 * by providing the appropriate context and request objects.
 *
 * The service depends on ILockRepository and IEntityResolver interfaces,
 * allowing it to work with any lock storage backend (SQL, Redis, in-memory, etc.)
 * and any entity type (Article, Comment, Post, etc.) without modification.
 */
export class LockService {
  private readonly logger = new Logger(LockService.name);

  constructor(
    private readonly locks: ILockRepository,
    private readonly resolver: IBaseEntityResolver,
  ) { }

  /**
   * Acquire a lock on an entity.
   */
  async acquire(
    request: AcquireRequest,
    context: ILockContext,
  ): Promise<LockResponse> {
    try {
      const { key } = request;
      const { user, userName } = context;

      if (!key) {
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      // Resolve entity existence and owner
      const resolution = await this.resolver.resolveEntityAndOwner(key);

      if (!resolution.exists) {
        // Entity not found
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      const owner = resolution.owner;
      const result = await this.locks.acquire(key, owner, user, userName);

      if (result.status === LOCK_STATUS.GRANTED) {
        this.logger.log('Lock acquired', {
          key,
          user,
          userName,
          owner,
          version: result.version,
        });

        return {
          status: LOCK_STATUS.GRANTED,
          key,
          owner: result.owner,
          user,
          userName,
          version: result.version,
          leaseMsRemaining: result.leaseMsRemaining,
        } as LockGrantedResponse;
      }

      this.logger.warn('Lock acquisition conflict', {
        key,
        requestUser: user,
        currentHolder: result.user,
        currentVersion: result.version,
      });

      return {
        status: LOCK_STATUS.CONFLICT,
        key,
        owner: result.owner,
        user: result.user,
        userName: result.userName,
        version: result.version,
        leaseMsRemaining: result.leaseMsRemaining,
      } as LockConflictResponse;
    } catch (error) {
      this.logger.error('Failed to acquire lock', {
        key: request?.key,
        user: context?.user,
        userName: context?.userName,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      // If entity resolution failed, it's expected
      if (error instanceof Error && error.message.includes('Entity not found')) {
        return { status: LOCK_STATUS.LOST, key: request?.key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      // For unexpected errors, re-throw to surface them
      throw error;
    }
  }

  /**
   * Force acquire a lock (owner only).
   */
  async forceAcquire(
    request: AcquireRequest,
    context: ILockContext,
  ): Promise<LockResponse> {
    try {
      const { key } = request;
      const { user, userName } = context;

      if (!key) {
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      // Resolve entity existence and owner
      const resolution = await this.resolver.resolveEntityAndOwner(key);

      if (!resolution.exists) {
        // Entity not found
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      if (resolution.owner === null) {
        // Entity exists but has no owner - cannot force acquire
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_OWNER } as LockLostResponse;
      }

      const owner = resolution.owner;
      if (owner !== user) {
        // Only the entity owner can force acquire
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_OWNER } as LockLostResponse;
      }

      const result = await this.locks.acquire(key, owner, user, userName, true);
      if (result.status === LOCK_STATUS.GRANTED) {
        this.logger.log('Lock force acquired', {
          key,
          user,
          userName,
          owner,
          version: result.version,
        });

        return {
          status: LOCK_STATUS.GRANTED,
          key,
          owner: result.owner,
          user,
          userName,
          version: result.version,
          leaseMsRemaining: result.leaseMsRemaining,
        } as LockGrantedResponse;
      }

      return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.EXPIRED_OR_TAKEN } as LockLostResponse;
    } catch (error) {
      this.logger.error('Failed to force acquire lock', {
        key: request?.key,
        user: context?.user,
        userName: context?.userName,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      // If entity resolution failed, it's expected
      if (error instanceof Error && error.message.includes('Entity not found')) {
        return { status: LOCK_STATUS.LOST, key: request?.key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
      }

      // For unexpected errors, re-throw to surface them
      throw error;
    }
  }

  /**
   * Renew an existing lock.
   * Returns the current lock state after renewal.
   */
  async renew(
    request: RenewOrReleaseRequest,
    context: ILockContext,
  ): Promise<LockResponse> {
    const { key, version } = request;
    const { user } = context;

    if (!key || !version) {
      return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
    }

    this.logger.debug('Lock renew', {
      key,
      requestUser: user,
      requestVersion: version,
    });


    return await this.locks.renew(key, user, version);
  }

  /**
   * Release a lock.
   */
  async release(
    request: RenewOrReleaseRequest,
    context: ILockContext,
  ): Promise<LockResponse> {
    const { key, version } = request;
    const { user } = context;

    if (!key || !version) {
      return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
    }

    this.logger.debug('Lock release', {
      key,
      requestUser: user,
      requestVersion: version,
    });

    return await this.locks.release(key, user, version);
  }

  /**
   * Get lock state (single check, no long-polling).
   * Long-polling logic should be handled by the transport layer.
   */
  async state(
    request: StateRequest,
    context: ILockContext,
  ): Promise<LockResponse> {
    const { key, version } = request;
    const { user } = context;

    if (!key) {
      return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
    }

    const currentLock = await this.locks.get(key);

    if (!currentLock) {
      // No active lock
      if (typeof version === 'number') {
        return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.EXPIRED_OR_TAKEN } as LockLostResponse;
      }
      return { status: LOCK_STATUS.LOST, key, reason: LOCK_LOST_REASON.NOT_FOUND } as LockLostResponse;
    }

    const currentLockHolder = currentLock.user === user;
    if (currentLockHolder) {
      return {
        status: LOCK_STATUS.GRANTED,
        key: currentLock.key,
        owner: currentLock.owner,
        user: currentLock.user,
        userName: currentLock.userName,
        version: currentLock.version,
        leaseMsRemaining: currentLock.ttlMs,
      } as LockGrantedResponse;
    } else {
      // Not the owner
      if (typeof version === 'number') {
        // They used to own or tried to acquire -> notify takeover
        return {
          status: LOCK_STATUS.TAKEN_OVER,
          key: currentLock.key,
          owner: currentLock.owner,
          userName: currentLock.userName,
          version: currentLock.version,
        } as LockTakenOverResponse;
      }

      // Just inform holder/ttl as conflict
      return {
        status: LOCK_STATUS.CONFLICT,
        key: currentLock.key,
        owner: currentLock.owner,
        user: currentLock.user,
        userName: currentLock.userName,
        version: currentLock.version,
        leaseMsRemaining: currentLock.ttlMs,
      } as LockConflictResponse;
    }

  }
}
