import { LockService } from './lock.service';
import { LockRepository } from '../repository/lock-repository';
import { MockLockStore } from '@/lock/test-helpers/mock-lock-store';
import { MockEntityResolver } from '@/lock/test-helpers/mock-entity-resolver';
import { LockEntityBuilder, TEST_KEYS, TEST_USERS, TEST_CONFIG } from '@/lock/test-helpers/lock-test-fixtures';
import { LOCK_STATUS, LOCK_LOST_REASON } from '@/lock/core/constants';
import type { AcquireRequest, RenewOrReleaseRequest, StateRequest } from '@/lock/core/types';
import type { ILockContext } from '@/lock/core/types/lock-context.type';
import type { LockGrantedResponse, LockConflictResponse, LockLostResponse, LockTakenOverResponse } from '@/lock/core/types/lock-response.type';

describe('LockService', () => {
  let store: MockLockStore;
  let resolver: MockEntityResolver;
  let service: LockService;

  beforeEach(() => {
    store = new MockLockStore();
    resolver = new MockEntityResolver();
    const repo = new LockRepository(store);
    service = new LockService(repo, resolver);
    store.clear();
    resolver.clear();
  });

  describe('acquire()', () => {
    it('grants a lock when entity exists and no lock present', async () => {
      resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);
      const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
      const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

      const result = await service.acquire(request, context);

      expect(result.status).toBe(LOCK_STATUS.GRANTED);
      const granted = result as LockGrantedResponse;
      expect(granted.user).toBe(TEST_USERS.ALICE.id);
      expect(granted.owner).toBe(TEST_USERS.ALICE.id);
    });

    it('returns LOST when entity does not exist', async () => {
      resolver.setEntity(TEST_KEYS.ARTICLE_3, false, null);
      const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_3 };
      const context: ILockContext = { user: TEST_USERS.BOB.id, userName: TEST_USERS.BOB.name };

      const result = await service.acquire(request, context);

      expect(result.status).toBe(LOCK_STATUS.LOST);
      const lost = result as LockLostResponse;
      expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
    });

    it('returns CONFLICT when an active lock is held by another user', async () => {
      resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
        .expiresIn(TEST_CONFIG.LEASE_MS)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
      const context: ILockContext = { user: TEST_USERS.CHARLIE.id, userName: TEST_USERS.CHARLIE.name };

      const result = await service.acquire(request, context);

      expect(result.status).toBe(LOCK_STATUS.CONFLICT);
      const conflict = result as LockConflictResponse;
      expect(conflict.user).toBe(TEST_USERS.BOB.id);
      expect(conflict.userName).toBe(TEST_USERS.BOB.name);
    });
  });

  describe('forceAcquire()', () => {
    describe('successful force acquisition', () => {
      it('succeeds when user is entity owner', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(2)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.user).toBe(TEST_USERS.ALICE.id);
        expect(granted.userName).toBe(TEST_USERS.ALICE.name);
        expect(granted.version).toBe(3);
      });

      it('returns GRANTED response with all required fields', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.key).toBe(TEST_KEYS.ARTICLE_1);
        expect(granted.owner).toBe(TEST_USERS.ALICE.id);
        expect(granted.user).toBe(TEST_USERS.ALICE.id);
        expect(granted.userName).toBe(TEST_USERS.ALICE.name);
        expect(granted.version).toBeDefined();
        expect(granted.leaseMsRemaining).toBeDefined();
      });
    });

    describe('authorization failures', () => {
      it('fails when user is not entity owner', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.BOB.id, userName: TEST_USERS.BOB.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_OWNER);
      });

      it('fails when entity has no owner (owner=null)', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_1, true, null);

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_OWNER);
      });
    });

    describe('validation failures', () => {
      it('fails when entity does not exist', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_3, false, null);

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_3 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('fails with null key', async () => {
        const request: AcquireRequest = { key: null as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.forceAcquire(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
        expect(resolver.resolveEntityAndOwnerSpy).not.toHaveBeenCalled();
      });
    });

    describe('error handling', () => {
      it('handles resolver errors', async () => {
        resolver.resolveEntityAndOwnerSpy.mockRejectedValue(new Error('Database connection failed'));

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        await expect(service.forceAcquire(request, context)).rejects.toThrow('Database connection failed');
      });

      it('handles repository errors', async () => {
        resolver.setEntity(TEST_KEYS.ARTICLE_1, true, TEST_USERS.ALICE.id);
        store.saveSpy.mockRejectedValue(new Error('Save failed'));

        const request: AcquireRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        await expect(service.forceAcquire(request, context)).rejects.toThrow('Save failed');
      });
    });
  });

  describe('renew()', () => {
    describe('successful renewal', () => {
      it('succeeds with valid key and version', async () => {
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(1)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.renew(request, context);

        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(1);
        expect(granted.leaseMsRemaining).toBeDefined();
      });
    });

    describe('validation failures', () => {
      it('fails with null key', async () => {
        const request: RenewOrReleaseRequest = { key: null as any, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.renew(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('fails with null version', async () => {
        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: null as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.renew(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('fails with undefined version', async () => {
        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: undefined as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.renew(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });
    });

    describe('error handling', () => {
      it('handles repository errors', async () => {
        store.findLockByKeySpy.mockRejectedValue(new Error('Database error'));

        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        await expect(service.renew(request, context)).rejects.toThrow('Database error');
      });
    });
  });

  describe('release()', () => {
    describe('successful release', () => {
      it('succeeds with valid key and version', async () => {
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(1)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.release(request, context);

        expect(result.status).toBe(LOCK_STATUS.RELEASED);
      });
    });

    describe('validation failures', () => {
      it('fails with null key', async () => {
        const request: RenewOrReleaseRequest = { key: null as any, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.release(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('fails with null version', async () => {
        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: null as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.release(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('fails with undefined version', async () => {
        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: undefined as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.release(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });
    });

    describe('error handling', () => {
      it('handles repository errors', async () => {
        store.findLockByKeySpy.mockRejectedValue(new Error('Database error'));

        const request: RenewOrReleaseRequest = { key: TEST_KEYS.ARTICLE_1, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        await expect(service.release(request, context)).rejects.toThrow('Database error');
      });
    });
  });

  describe('state()', () => {
    describe('lock holder', () => {
      it('returns GRANTED when user holds lock', async () => {
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(2)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(2);
        expect(granted.leaseMsRemaining).toBeDefined();
      });
    });

    describe('no active lock', () => {
      it('returns LOST when no lock exists and no version provided', async () => {
        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('returns LOST when no lock exists but version provided', async () => {
        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1, version: 1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.EXPIRED_OR_TAKEN);
      });
    });

    describe('different user holds lock', () => {
      it('returns CONFLICT when different user holds lock and no version', async () => {
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(3)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.CONFLICT);
        const conflict = result as LockConflictResponse;
        expect(conflict.user).toBe(TEST_USERS.BOB.id);
        expect(conflict.userName).toBe(TEST_USERS.BOB.name);
        expect(conflict.leaseMsRemaining).toBeDefined();
      });

      it('returns TAKEN_OVER when another user holds the lock and client provides version', async () => {
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(5)
          .expiresIn(TEST_CONFIG.LEASE_MS)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1, version: 4 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.TAKEN_OVER);
        const taken = result as LockTakenOverResponse;
        expect(taken.version).toBe(5);
        expect(taken.userName).toBe(TEST_USERS.BOB.name);
      });
    });

    describe('validation failures', () => {
      it('fails with null key', async () => {
        const request: StateRequest = { key: null as any };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);
      });

      it('treats version=0 as version provided', async () => {
        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1, version: 0 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        const result = await service.state(request, context);

        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.EXPIRED_OR_TAKEN);
      });
    });

    describe('error handling', () => {
      it('handles repository errors', async () => {
        store.findLockByKeySpy.mockRejectedValue(new Error('Database error'));

        const request: StateRequest = { key: TEST_KEYS.ARTICLE_1 };
        const context: ILockContext = { user: TEST_USERS.ALICE.id, userName: TEST_USERS.ALICE.name };

        await expect(service.state(request, context)).rejects.toThrow('Database error');
      });
    });
  });
});
