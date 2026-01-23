import { AcquireRequest, RenewOrReleaseRequest, StateRequest, LockResponse } from '@/lock/core/types';
import type { AuthedRequest } from '../utils/context-extractor';

/**
 * Interface for lock HTTP controllers.
 * Defines the contract that all lock controllers must implement,
 * providing type safety for the controller factory return type.
 *
 * Controllers implementing this interface expose five lock operations:
 * - acquire: Request a lock on an entity
 * - force: Force takeover a lock (owner only)
 * - renew: Extend the lease time on an existing lock
 * - release: Release a held lock
 * - state: Query the current lock state (with long-polling support - Defaulted due to time constraints;)
 *
 * Note: 
 * The actual HTTP response types are transformed by interceptors based on
 * entity-specific field mappings, but the controller methods always return the
 * generic LockResponse type internally.
 */
export interface ILockController {
  /**
   * Acquire a lock on an entity.
   *
   * @param request - Acquire request with entity key
   * @param req - HTTP request with authentication data
   * @returns Lock response (GRANTED, CONFLICT, or LOST)
   */
  acquire(request: AcquireRequest, req: AuthedRequest): Promise<LockResponse>;

  /**
   * Force acquire a lock (owner only).
   *
   * @param request - Acquire request with entity key
   * @param req - HTTP request with authentication data
   * @returns Lock response (GRANTED, CONFLICT, or LOST)
   */
  force(request: AcquireRequest, req: AuthedRequest): Promise<LockResponse>;

  /**
   * Renew an existing lock lease.
   *
   * @param request - Renew request with key and version
   * @param req - HTTP request with authentication data
   * @returns Lock response (GRANTED, CONFLICT, or LOST)
   */
  renew(request: RenewOrReleaseRequest, req: AuthedRequest): Promise<LockResponse>;

  /**
   * Release a held lock.
   *
   * @param request - Release request with key and version
   * @param req - HTTP request with authentication data
   * @returns Lock response (RELEASED or LOST)
   */
  release(request: RenewOrReleaseRequest, req: AuthedRequest): Promise<LockResponse>;

  /**
   * Query lock state (+ long-polling support).
   * This reduces network traffic and provides near-real-time lock state
   * updates to clients without requiring them to poll repeatedly.
   *
   * @param request - State request with key and optional version
   * @param req - HTTP request with authentication data
   * @returns Lock response (GRANTED, CONFLICT, TAKEN_OVER, or LOST)
   */
  state(request: StateRequest, req: AuthedRequest): Promise<LockResponse>;
}
