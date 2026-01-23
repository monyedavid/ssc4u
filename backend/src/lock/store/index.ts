/**
 * Barrel export for lock store implementations.
 *
 * This module provides the ILockStore abstraction and its concrete implementations
 * for different storage backends (SQL, Redis, etc.).
 */

export * from '@/lock/core/interfaces/lock-store.interface';
export * from './sql/sql-lock.store'
