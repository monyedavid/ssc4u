import { EntityManager, LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import { ILockStore } from '@/lock/core/interfaces/lock-store.interface';
import { ILockEntity } from '@/lock/core/interfaces/lock-entity.interface';
import { isLockActive, calculateLockTtl } from '@/lock/core/utils/lock-utils';
import { LockEntity } from './entity/lock.entity';
import { LockError } from '@/lock/core/errors';
import { LOCK_ERROR_MESSAGES, LOCK_LOST_REASON } from '@/lock/core/constants';

/**
 * SQL-based implementation of ILockStore using MikroORM.
 *
 * Feature:
 * - Uses pessimistic write locks for concurrency control (SELECT FOR UPDATE)
 * - Wraps operations in transactions for atomicity
 * - Maps between LockEntity (database entity with audit fields) and ILockEntity (interface)
 * - Handles both create and update operations in save()
 * - Delegates business logic helpers to pure utility functions (isLockActive, calculateLockTtl)
 */
@Injectable()
export class SqlLockStore implements ILockStore {
  constructor(private readonly em: EntityManager) {}

  async findLockByKey(key: string, forUpdate: boolean): Promise<ILockEntity | null> {
    const fork = this.em.fork();
    return fork.transactional(async (tx) => {
      const repo = tx.getRepository(LockEntity);
      const lockMode = forUpdate ? LockMode.PESSIMISTIC_WRITE : undefined;
      const ent = await repo.findOne({ key }, { lockMode });

      if (!ent) return null;

      const mapped: ILockEntity = {
        key: ent.key,
        owner: ent.owner,
        user: ent.user,
        userName: ent.userName,
        version: ent.version,
        acquiredAt: ent.acquiredAt,
        expiresAt: ent.expiresAt,
        leaseMs: ent.leaseMs,
      };
      return mapped;
    });
  }

  async save(entity: ILockEntity): Promise<void> {
    const fork = this.em.fork();
    await fork.transactional(async (tx) => {
      const repo = tx.getRepository(LockEntity);
      const existing = await repo.findOne({ key: entity.key });

      if (existing) {
        existing.owner = entity.owner;
        existing.user = entity.user;
        existing.userName = entity.userName;
        existing.version = entity.version;
        existing.acquiredAt = entity.acquiredAt;
        existing.expiresAt = entity.expiresAt;
        existing.leaseMs = entity.leaseMs;
        await tx.flush();
      } else {
        const data: Partial<LockEntity> = {
          key: entity.key,
          owner: entity.owner,
          user: entity.user,
          userName: entity.userName,
          version: entity.version,
          acquiredAt: entity.acquiredAt,
          expiresAt: entity.expiresAt,
          leaseMs: entity.leaseMs,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const created = repo.create(data as LockEntity);
        repo.persist(created);
        await tx.flush();
      }
    });
  }

  async incrementVersion(key: string): Promise<number> {
    const fork = this.em.fork();
    return fork.transactional(async (tx) => {
      const repo = tx.getRepository(LockEntity);
      const ent = await repo.findOne({ key }, { lockMode: LockMode.PESSIMISTIC_WRITE });

      if (!ent) {
        throw new LockError({
          lock: [LOCK_ERROR_MESSAGES.NO_ACTIVE_LOCK],
          reason: [LOCK_LOST_REASON.NOT_FOUND],
          key: [key],
        });
      }

      const newVersion = (ent.version ?? 0) + 1;
      ent.version = newVersion;
      await tx.flush();
      return newVersion;
    });
  }

  isActive(entity: ILockEntity | null, now = Date.now()): entity is ILockEntity {
    return isLockActive(entity, now);
  }

  calculateTtl(entity: ILockEntity, now = Date.now()): number {
    return calculateLockTtl(entity, now);
  }
}
