import { LockMode } from '@mikro-orm/core';
import { SqlLockStore } from './sql-lock.store';
import { LockEntity } from './entity/lock.entity';
import { LockError } from '@/lock/core/errors';
import { LOCK_ERROR_MESSAGES, LOCK_LOST_REASON } from '@/lock/core/constants';
import type { ILockEntity } from '@/lock/core/interfaces';

describe('SqlLockStore', () => {
  let store: SqlLockStore;
  let mockRepository: any;
  let mockInnerEm: any;
  let mockEm: any;

  const TEST_KEY = 'article-test-key';

  const createMockLockEntity = (overrides: Partial<LockEntity> = {}): LockEntity => {
    const entity = new LockEntity();
    entity.key = TEST_KEY;
    entity.owner = 1;
    entity.user = 2;
    entity.userName = 'testuser';
    entity.version = 1;
    entity.acquiredAt = new Date();
    entity.expiresAt = new Date(Date.now() + 300000); // 5 minutes from now
    entity.leaseMs = 300000;
    entity.createdAt = new Date();
    entity.updatedAt = new Date();
    return Object.assign(entity, overrides);
  };

  beforeEach(() => {
    mockRepository = {
      findOne: jest.fn(),
      create: jest.fn((data: any) => Object.assign(new LockEntity(), data)),
      persist: jest.fn(),
    };

    mockInnerEm = {
      getRepository: jest.fn().mockReturnValue(mockRepository),
      flush: jest.fn(),
    };

    mockEm = {
      fork: jest.fn().mockReturnValue({
        transactional: jest.fn((callback: any) => callback(mockInnerEm)),
      }),
    };

    store = new SqlLockStore(mockEm as any);
  });

  describe('findLockByKey()', () => {
    it('returns null when lock does not exist', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await store.findLockByKey(TEST_KEY, false);

      expect(result).toBeNull();
      expect(mockRepository.findOne).toHaveBeenCalledWith(
        { key: TEST_KEY },
        { lockMode: undefined }
      );
    });

    it('returns mapped ILockEntity when lock exists', async () => {
      const mockEntity = createMockLockEntity();
      mockRepository.findOne.mockResolvedValue(mockEntity);

      const result = await store.findLockByKey(TEST_KEY, false);

      expect(result).not.toBeNull();
      expect(result?.key).toBe(TEST_KEY);
      expect(result?.owner).toBe(1);
      expect(result?.user).toBe(2);
      expect(result?.userName).toBe('testuser');
      expect(result?.version).toBe(1);
    });

    it('uses PESSIMISTIC_WRITE lock mode when forUpdate is true', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await store.findLockByKey(TEST_KEY, true);

      expect(mockRepository.findOne).toHaveBeenCalledWith(
        { key: TEST_KEY },
        { lockMode: LockMode.PESSIMISTIC_WRITE }
      );
    });

    it('uses no lock mode when forUpdate is false', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await store.findLockByKey(TEST_KEY, false);

      expect(mockRepository.findOne).toHaveBeenCalledWith(
        { key: TEST_KEY },
        { lockMode: undefined }
      );
    });

    it('correctly maps all entity fields to interface', async () => {
      const now = new Date();
      const expiresAt = new Date(Date.now() + 300000);
      const mockEntity = createMockLockEntity({
        key: 'custom-key',
        owner: 10,
        user: 20,
        userName: 'customuser',
        version: 5,
        acquiredAt: now,
        expiresAt: expiresAt,
        leaseMs: 600000,
      });
      mockRepository.findOne.mockResolvedValue(mockEntity);

      const result = await store.findLockByKey('custom-key', false);

      expect(result).toEqual({
        key: 'custom-key',
        owner: 10,
        user: 20,
        userName: 'customuser',
        version: 5,
        acquiredAt: now,
        expiresAt: expiresAt,
        leaseMs: 600000,
      });
    });
  });

  describe('save()', () => {
    it('creates new lock entity when none exists', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      const newEntity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
        leaseMs: 300000,
      };

      await store.save(newEntity);

      expect(mockRepository.findOne).toHaveBeenCalledWith({ key: TEST_KEY });
      expect(mockRepository.create).toHaveBeenCalled();
      expect(mockRepository.persist).toHaveBeenCalled();
      expect(mockInnerEm.flush).toHaveBeenCalled();
    });

    it('updates existing lock entity when found', async () => {
      const existingEntity = createMockLockEntity();
      mockRepository.findOne.mockResolvedValue(existingEntity);
      const updatedData: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 3, // Different user
        userName: 'newuser',
        version: 2,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
        leaseMs: 300000,
      };

      await store.save(updatedData);

      expect(existingEntity.user).toBe(3);
      expect(existingEntity.userName).toBe('newuser');
      expect(existingEntity.version).toBe(2);
      expect(mockRepository.create).not.toHaveBeenCalled();
      expect(mockRepository.persist).not.toHaveBeenCalled();
      expect(mockInnerEm.flush).toHaveBeenCalled();
    });

    it('sets createdAt and updatedAt for new entities', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      const newEntity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
        leaseMs: 300000,
      };

      await store.save(newEntity);

      const createCall = mockRepository.create.mock.calls[0][0];
      expect(createCall.createdAt).toBeInstanceOf(Date);
      expect(createCall.updatedAt).toBeInstanceOf(Date);
    });

    it('calls flush to persist changes', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      const newEntity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
        leaseMs: 300000,
      };

      await store.save(newEntity);

      expect(mockInnerEm.flush).toHaveBeenCalledTimes(1);
    });
  });

  describe('incrementVersion()', () => {
    it('increments version and returns new value', async () => {
      const existingEntity = createMockLockEntity({ version: 5 });
      mockRepository.findOne.mockResolvedValue(existingEntity);

      const result = await store.incrementVersion(TEST_KEY);

      expect(result).toBe(6);
      expect(existingEntity.version).toBe(6);
      expect(mockInnerEm.flush).toHaveBeenCalled();
    });

    it('throws LockError when lock does not exist', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(store.incrementVersion(TEST_KEY)).rejects.toThrow(LockError);

      try {
        await store.incrementVersion(TEST_KEY);
      } catch (error) {
        expect(error).toBeInstanceOf(LockError);
        const lockError = error as LockError;
        expect(lockError.lock).toContain(LOCK_ERROR_MESSAGES.NO_ACTIVE_LOCK);
        expect(lockError.reason).toContain(LOCK_LOST_REASON.NOT_FOUND);
      }
    });

    it('handles null version by treating as 0', async () => {
      const existingEntity = createMockLockEntity({ version: null as any });
      mockRepository.findOne.mockResolvedValue(existingEntity);

      const result = await store.incrementVersion(TEST_KEY);

      expect(result).toBe(1);
      expect(existingEntity.version).toBe(1);
    });

    it('uses PESSIMISTIC_WRITE lock mode', async () => {
      const existingEntity = createMockLockEntity();
      mockRepository.findOne.mockResolvedValue(existingEntity);

      await store.incrementVersion(TEST_KEY);

      expect(mockRepository.findOne).toHaveBeenCalledWith(
        { key: TEST_KEY },
        { lockMode: LockMode.PESSIMISTIC_WRITE }
      );
    });
  });

  describe('isActive()', () => {
    it('returns true for active lock with user and future expiry', () => {
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 300000), // Future
        leaseMs: 300000,
      };

      const result = store.isActive(entity);

      expect(result).toBe(true);
    });

    it('returns false for null entity', () => {
      const result = store.isActive(null);

      expect(result).toBe(false);
    });

    it('returns false for expired lock', () => {
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() - 1000), // Past
        leaseMs: 300000,
      };

      const result = store.isActive(entity);

      expect(result).toBe(false);
    });

    it('returns false for lock without user', () => {
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: null,
        userName: null,
        version: 1,
        acquiredAt: null,
        expiresAt: new Date(Date.now() + 300000),
        leaseMs: null,
      };

      const result = store.isActive(entity);

      expect(result).toBe(false);
    });
  });

  describe('calculateTtl()', () => {
    it('returns positive TTL for active lock', () => {
      const ttlMs = 300000; // 5 minutes
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + ttlMs),
        leaseMs: ttlMs,
      };

      const result = store.calculateTtl(entity);

      // Allow 100ms tolerance for test execution time
      expect(result).toBeGreaterThan(ttlMs - 100);
      expect(result).toBeLessThanOrEqual(ttlMs);
    });

    it('returns 0 for expired lock', () => {
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() - 1000), // Past
        leaseMs: 300000,
      };

      const result = store.calculateTtl(entity);

      expect(result).toBe(0);
    });

    it('returns 0 for lock without expiresAt', () => {
      const entity: ILockEntity = {
        key: TEST_KEY,
        owner: 1,
        user: 2,
        userName: 'testuser',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: null,
        leaseMs: 300000,
      };

      const result = store.calculateTtl(entity);

      expect(result).toBe(0);
    });
  });
});
