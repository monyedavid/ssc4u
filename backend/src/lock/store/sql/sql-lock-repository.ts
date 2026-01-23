import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { LockRepository } from '@/lock/core/repository/lock-repository';
import { SqlLockStore } from '@/lock/store';

/**
 * SQL-specific implementation of LockRepository.
 *
 * This is a NestJS-injectable wrapper that provides LockRepository
 * configured with SqlLockStore.
 *
 * The wrapper pattern allows:
 * - NestJS dependency injection (via @Injectable and EntityManager)
 * - Instantiation of the generalized LockRepository with SqlLockStore
 * - No need for manual 'ILockStore' provider in the module
 */
@Injectable()
export class SqlLockRepository extends LockRepository {
  constructor(em: EntityManager) {
    const store = new SqlLockStore(em);
    super(store);
  }
}

