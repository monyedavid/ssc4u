import { Injectable } from '@nestjs/common';
import { LockOwnershipService } from '@/lock/core/services/lock-ownership.service';
import { SqlLockRepository } from './sql-lock-repository';

/**
 * SQL-specific implementation of LockOwnershipService.
 *
 * This is a NestJS-injectable wrapper that provides LockOwnershipService
 * configured with SqlArticleLockRepository.
 *
 * The wrapper pattern allows:
 * - NestJS dependency injection (via @Injectable and SqlArticleLockRepository)
 * - Instantiation of the generalized LockOwnershipService with the SQL repository
 * - No need for manual repository provider configuration
 */
@Injectable()
export class SqlLockOwnershipService extends LockOwnershipService {
  constructor(repo: SqlLockRepository) {
    super(repo);
  }
}


