import { LockRepository } from './lock-repository';
import { MockLockStore } from '@/lock/test-helpers/mock-lock-store';
import { LockEntityBuilder, TEST_KEYS, TEST_USERS, TEST_CONFIG } from '@/lock/test-helpers/lock-test-fixtures';
import { LOCK_STATUS, LOCK_LOST_REASON } from '@/lock/core/constants';
import type { LockGrantedResponse, LockLostResponse } from '@/lock/core/types/lock-response.type';

describe('LockRepository', () => {
  let store: MockLockStore;
  let repo: LockRepository;

  beforeEach(() => {
    store = new MockLockStore();
    repo = new LockRepository(store);
    store.clear();
  });

  describe('acquire()', () => {
    it('grants a new lock when none exists', async () => {
      const result = await repo.acquire(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, TEST_USERS.ALICE.id, TEST_USERS.ALICE.name);

      expect(result.status).toBe(LOCK_STATUS.GRANTED);
      expect(result.version).toBe(1);
      expect(result.user).toBe(TEST_USERS.ALICE.id);
      expect(store.saveSpy).toHaveBeenCalledTimes(1);
      const saved = store.getLock(TEST_KEYS.ARTICLE_1);
      expect(saved?.version).toBe(1);
      expect(saved?.user).toBe(TEST_USERS.ALICE.id);
    });

    it('returns conflict when an active lock is held by another user', async () => {
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      const result = await repo.acquire(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, TEST_USERS.CHARLIE.id, TEST_USERS.CHARLIE.name);

      expect(result.status).toBe(LOCK_STATUS.CONFLICT);
      expect(result.user).toBe(TEST_USERS.BOB.id);
      expect(result.userName).toBe(TEST_USERS.BOB.name);
      expect(result.version).toBe(activeLock.version);
      expect(store.saveSpy).not.toHaveBeenCalled();
    });

    describe('force takeover', () => {
      it('succeeds when user is owner', async () => {
        // Setup: Active lock held by BOB (user=2), ALICE is owner (owner=1)
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(2)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: ALICE (owner) forces acquire
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name,
          true // force
        );

        // Expected: GRANTED, version incremented (2→3), user changed to ALICE
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(3);
        expect(granted.user).toBe(TEST_USERS.ALICE.id);
        expect(granted.userName).toBe(TEST_USERS.ALICE.name);

        // Verify: incrementVersionSpy called, saveSpy called with new user/version
        expect(store.incrementVersionSpy).toHaveBeenCalledTimes(1);
        expect(store.incrementVersionSpy).toHaveBeenCalledWith(TEST_KEYS.ARTICLE_1);
        expect(store.saveSpy).toHaveBeenCalledTimes(1);

        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(3);
        expect(saved?.user).toBe(TEST_USERS.ALICE.id);
      });

      it('fails when user is not owner', async () => {
        // Setup: Active lock held by BOB (user=2), owner=1
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: CHARLIE (not owner) attempts force acquire
        // Expected: Throws LockError with FORCE_TAKEOVER_NOT_OWNER message
        await expect(
          repo.acquire(
            TEST_KEYS.ARTICLE_1,
            TEST_USERS.ALICE.id,
            TEST_USERS.CHARLIE.id,
            TEST_USERS.CHARLIE.name,
            true // force
          )
        ).rejects.toThrow();

        // Verify: Lock state unchanged, version not incremented
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.user).toBe(TEST_USERS.BOB.id); // Still BOB
        expect(saved?.version).toBe(1); // Version unchanged
      });

      it('with no existing lock creates new lock', async () => {
        // Setup: No existing lock
        // Action: ALICE forces acquire
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name,
          true // force
        );

        // Expected: GRANTED, version=1 (same as non-forced)
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(1);
        expect(granted.user).toBe(TEST_USERS.ALICE.id);

        // Verify: New lock created with version=1
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(1);
      });

      it('refreshes lock metadata (acquiredAt, expiresAt, leaseMs)', async () => {
        // Setup: Active lock with old timestamps (acquired 2 minutes ago)
        const twoMinutesAgo = new Date(Date.now() - 120000);
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(5)
          .build();
        activeLock.acquiredAt = twoMinutesAgo;
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Wait a small amount to ensure time has advanced
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Action: ALICE forces acquire
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name,
          true // force
        );

        // Expected: GRANTED, acquiredAt updated to now, expiresAt = now + 5min
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.leaseMsRemaining).toBe(TEST_CONFIG.LEASE_MS);

        // Verify: Timestamps refreshed, leaseMs set to 300000
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.acquiredAt).toBeInstanceOf(Date);
        expect(saved?.acquiredAt && saved.acquiredAt.getTime()).toBeGreaterThan(twoMinutesAgo.getTime());
        expect(saved?.leaseMs).toBe(TEST_CONFIG.LEASE_MS);
      });

      it('updates userName', async () => {
        // Setup: Active lock with userName='Alice Old'
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, 'Alice Old')
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: ALICE forces acquire with new userName
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          'Alice New',
          true // force
        );

        // Expected: GRANTED, userName updated to 'Alice New'
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.userName).toBe('Alice New');

        // Verify: Saved entity has updated userName
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.userName).toBe('Alice New');
      });

      it('on expired lock still increments version', async () => {
        // Setup: Expired lock (expiresAt in past), owner=1
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(4)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: ALICE forces acquire
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name,
          true // force
        );

        // Expected: GRANTED, version incremented (even though lock was expired)
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(5);

        // Verify: Version incremented via incrementVersionSpy
        expect(store.incrementVersionSpy).toHaveBeenCalledTimes(1);
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(5);
      });

      it('updates owner field to match current owner', async () => {
        // Setup: Active lock with stale owner value (owner=5, should be 1)
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(5) // Stale value
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: ALICE forces acquire (owner=1)
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name,
          true // force
        );

        // Expected: GRANTED, owner field updated to 1 in saved entity
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.owner).toBe(TEST_USERS.ALICE.id);

        // Verify: Saved entity has owner=1
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.owner).toBe(TEST_USERS.ALICE.id);
      });
    });

    describe('expired lock takeover', () => {
      it('takes over expired lock and increments version', async () => {
        // Setup: Expired lock with version=2, user=BOB
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .withVersion(2)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: CHARLIE acquires
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.CHARLIE.id,
          TEST_USERS.CHARLIE.name
        );

        // Expected: GRANTED, version=3, user=CHARLIE
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(3);
        expect(granted.user).toBe(TEST_USERS.CHARLIE.id);
        expect(granted.userName).toBe(TEST_USERS.CHARLIE.name);

        // Verify: Version incremented, new user assigned, timestamps refreshed
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(3);
        expect(saved?.user).toBe(TEST_USERS.CHARLIE.id);
        expect(saved?.acquiredAt).toBeInstanceOf(Date);
        expect(saved?.expiresAt && saved.expiresAt.getTime()).toBeGreaterThan(Date.now());
      });

      it('updates all metadata correctly on expired lock', async () => {
        // Setup: Expired lock with stale data
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: CHARLIE acquires
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.CHARLIE.id,
          TEST_USERS.CHARLIE.name
        );

        // Expected: GRANTED with fresh acquiredAt, expiresAt, leaseMs
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.leaseMsRemaining).toBe(TEST_CONFIG.LEASE_MS);

        // Verify: All timestamps updated, leaseMs=300000
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.acquiredAt).toBeInstanceOf(Date);
        expect(saved?.expiresAt).toBeInstanceOf(Date);
        expect(saved?.leaseMs).toBe(TEST_CONFIG.LEASE_MS);
      });

      it('preserves owner field on expired lock takeover', async () => {
        // Setup: Expired lock with owner=1
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: CHARLIE acquires
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.CHARLIE.id,
          TEST_USERS.CHARLIE.name
        );

        // Expected: GRANTED, owner remains 1 (entity owner doesn't change)
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.owner).toBe(TEST_USERS.ALICE.id);

        // Verify: Saved entity has original owner value
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.owner).toBe(TEST_USERS.ALICE.id);
      });

      it('with null version initializes to 1', async () => {
        // Setup: Expired lock with version=null (edge case)
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
          .expired()
          .build();
        // Manually set version to null to simulate edge case
        (expiredLock as any).version = null;
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: ALICE acquires
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.BOB.id,
          TEST_USERS.BOB.name
        );

        // Expected: GRANTED, version=1
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(1);

        // Verify: Version calculated as (null ?? 0) + 1 = 1
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(1);
      });
    });

    describe('same user refresh', () => {
      it('refreshes expiration without version increment', async () => {
        // Setup: Active lock held by ALICE (version=3)
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(3)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Wait to ensure time advances
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Action: ALICE acquires again (same user)
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name
        );

        // Expected: GRANTED, version=3 (unchanged), expiresAt refreshed
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.version).toBe(3);
        expect(granted.user).toBe(TEST_USERS.ALICE.id);

        // Verify: Version NOT incremented, incrementVersionSpy not called
        expect(store.incrementVersionSpy).not.toHaveBeenCalled();
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(3);
        expect(saved?.expiresAt && saved.expiresAt.getTime()).toBeGreaterThan(activeLock.expiresAt!.getTime());
      });

      it('updates userName on same user refresh', async () => {
        // Setup: Active lock with userName='Alice Old'
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, 'Alice Old')
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: ALICE acquires with new userName
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          'Alice New'
        );

        // Expected: GRANTED, userName='Alice New', version unchanged
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.userName).toBe('Alice New');
        expect(granted.version).toBe(1); // Unchanged from initial version

        // Verify: userName updated in saved entity
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.userName).toBe('Alice New');
      });

      it('updates leaseMs and expiresAt on same user refresh', async () => {
        // Setup: Active lock with leaseMs=300000, expiresAt = now + 2 minutes (due to time passing)
        const twoMinutesFromNow = Date.now() + 120000;
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .expiresIn(120000) // 2 minutes
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Wait to ensure time advances
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Action: ALICE acquires again
        const result = await repo.acquire(
          TEST_KEYS.ARTICLE_1,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.id,
          TEST_USERS.ALICE.name
        );

        // Expected: GRANTED, expiresAt = now + 5 minutes, leaseMs=300000
        expect(result.status).toBe(LOCK_STATUS.GRANTED);
        const granted = result as LockGrantedResponse;
        expect(granted.leaseMsRemaining).toBe(TEST_CONFIG.LEASE_MS);

        // Verify: Expiration extended to full lease duration
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.leaseMs).toBe(TEST_CONFIG.LEASE_MS);
        expect(saved?.expiresAt && saved.expiresAt.getTime()).toBeGreaterThan(twoMinutesFromNow);
      });
    });
  });

  describe('renew()', () => {
    it('renews an active lock for the same user and version', async () => {
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .withVersion(2)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      // Ensure time advances enough to observe an updated expiresAt
      await new Promise((resolve) => setTimeout(resolve, 5));

      const result = await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 2);

      expect(result.status).toBe(LOCK_STATUS.GRANTED);
      const granted = result as LockGrantedResponse;
      expect(granted.version).toBe(2);
      expect(granted.user).toBe(TEST_USERS.ALICE.id);
      const saved = store.getLock(TEST_KEYS.ARTICLE_1);
      expect(saved?.expiresAt && saved.expiresAt.getTime()).toBeGreaterThan(activeLock.expiresAt!.getTime());
    });

    it('returns LOST when a different user attempts renewal', async () => {
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .withVersion(3)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      const result = await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.BOB.id, 3);

      expect(result.status).toBe(LOCK_STATUS.LOST);
      const lost = result as LockLostResponse;
      expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_OWNER);
    });

    describe('version mismatch', () => {
      it('fails when lock version is higher than provided version', async () => {
        // Setup: Active lock with version=5
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(5)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: renew with version=4
        const result = await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 4);

        // Expected: LOST with reason=VERSION_MISMATCH
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.VERSION_MISMATCH);

        // Verify: Lock state unchanged, saveSpy not called
        expect(store.saveSpy).not.toHaveBeenCalled();
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(5);
      });

      it('fails when lock version is lower than provided version (edge case)', async () => {
        // Setup: Active lock with version=3
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(3)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: renew with version=5
        const result = await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 5);

        // Expected: LOST with reason=VERSION_MISMATCH
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.VERSION_MISMATCH);

        // Verify: Lock state unchanged
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.version).toBe(3);
      });
    });

    describe('expired/missing lock', () => {
      it('fails when lock exists but is expired', async () => {
        // Setup: Expired lock (expiresAt in past)
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(1)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: renew
        const result = await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1);

        // Expected: LOST with reason=NOT_FOUND (isActive returns false)
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);

        // Verify: Lock state unchanged
        expect(store.saveSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('release()', () => {
    it('releases when user and version match', async () => {
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .withVersion(4)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 4);

      expect(result.status).toBe(LOCK_STATUS.RELEASED);
      const saved = store.getLock(TEST_KEYS.ARTICLE_1);
      expect(saved?.user).toBeNull();
      expect(saved?.expiresAt?.getTime()).toBe(0);
    });

    describe('validation failures', () => {
      it('fails with version mismatch', async () => {
        // Setup: Active lock with version=7, user=1
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(7)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: release with version=6
        const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 6);

        // Expected: LOST with reason=VERSION_MISMATCH
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.VERSION_MISMATCH);

        // Verify: Lock NOT released, user still set
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.user).toBe(TEST_USERS.ALICE.id);
        expect(saved?.version).toBe(7);
      });

      it('fails when no lock exists (null check)', async () => {
        // Setup: No lock in store
        // Action: release
        const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1);

        // Expected: LOST with reason=NOT_FOUND
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_FOUND);

        // Verify: No error thrown, graceful degradation
        expect(result).toBeDefined();
      });

      it('fails when called by different user', async () => {
        // Setup: Active lock held by ALICE (user=1)
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(1)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: BOB attempts release
        const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.BOB.id, 1);

        // Expected: LOST with reason=NOT_OWNER
        expect(result.status).toBe(LOCK_STATUS.LOST);
        const lost = result as LockLostResponse;
        expect(lost.reason).toBe(LOCK_LOST_REASON.NOT_OWNER);

        // Verify: Lock NOT released, user still ALICE
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.user).toBe(TEST_USERS.ALICE.id);
      });
    });

    describe('state cleanup', () => {
      it('sets all lock fields to null/epoch correctly', async () => {
        // Setup: Active lock with all fields populated
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(1)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: release
        const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1);

        // Expected: RELEASED, user=null, userName=null, acquiredAt=null, expiresAt=epoch(0), leaseMs=null
        expect(result.status).toBe(LOCK_STATUS.RELEASED);

        // Verify: All fields cleared as specified
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.user).toBeNull();
        expect(saved?.userName).toBeNull();
        expect(saved?.acquiredAt).toBeNull();
        expect(saved?.expiresAt?.getTime()).toBe(0);
        expect(saved?.leaseMs).toBeNull();
      });

      it('preserves owner and version fields', async () => {
        // Setup: Active lock with owner=1, version=3
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .withVersion(3)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: release
        const result = await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 3);

        // Expected: RELEASED, owner=1 (unchanged), version=3 (unchanged)
        expect(result.status).toBe(LOCK_STATUS.RELEASED);

        // Verify: Owner and version NOT cleared on release
        const saved = store.getLock(TEST_KEYS.ARTICLE_1);
        expect(saved?.owner).toBe(TEST_USERS.ALICE.id);
        expect(saved?.version).toBe(3);
      });
    });
  });

  describe('get()', () => {
    it('returns null for inactive/expired lock', async () => {
      const expiredLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_2)
        .withOwner(TEST_USERS.ALICE.id)
        .expired()
        .build();
      store.setLock(TEST_KEYS.ARTICLE_2, expiredLock);

      const result = await repo.get(TEST_KEYS.ARTICLE_2);

      expect(result).toBeNull();
    });

    it('returns lock state with ttl for active lock', async () => {
      const ttlMs = TEST_CONFIG.LEASE_MS;
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .expiresIn(ttlMs)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      const result = await repo.get(TEST_KEYS.ARTICLE_1);

      expect(result).not.toBeNull();
      expect(result?.key).toBe(TEST_KEYS.ARTICLE_1);
      expect(result?.ttlMs).toBeGreaterThan(0);
      expect(result?.user).toBe(TEST_USERS.ALICE.id);
    });

    describe('TTL calculation', () => {
      it('returns accurate TTL for active lock', async () => {
        // Setup: Active lock expiring in 240 seconds (4 minutes)
        const ttlMs = 240000;
        const activeLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .expiresIn(ttlMs)
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

        // Action: get at specific timestamp
        const result = await repo.get(TEST_KEYS.ARTICLE_1);

        // Expected: Lock state with ttlMs close to 240000 (±100ms tolerance)
        expect(result).not.toBeNull();
        expect(result?.ttlMs).toBeGreaterThan(ttlMs - 100);
        expect(result?.ttlMs).toBeLessThanOrEqual(ttlMs);
      });

      it('returns null for lock with negative TTL', async () => {
        // Setup: Lock with expiresAt = now - 10 seconds
        const expiredLock = new LockEntityBuilder()
          .withKey(TEST_KEYS.ARTICLE_1)
          .withOwner(TEST_USERS.ALICE.id)
          .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
          .expired()
          .build();
        store.setLock(TEST_KEYS.ARTICLE_1, expiredLock);

        // Action: get
        const result = await repo.get(TEST_KEYS.ARTICLE_1);

        // Expected: null (isActive returns false for expired lock)
        expect(result).toBeNull();
      });
    });
  });

  describe('store interactions', () => {
    it('acquire calls findLockByKey with forUpdate=true', async () => {
      // Setup: Empty store
      // Action: acquire
      const result = await repo.acquire(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, TEST_USERS.ALICE.id, TEST_USERS.ALICE.name);

      // Expected: GRANTED
      expect(result.status).toBe(LOCK_STATUS.GRANTED);

      // Verify: findLockByKeySpy(key, true) called (pessimistic lock)
      expect(store.findLockByKeySpy).toHaveBeenCalledTimes(1);
      expect(store.findLockByKeySpy).toHaveBeenCalledWith(TEST_KEYS.ARTICLE_1, true);
    });

    it('get calls findLockByKey with forUpdate=false', async () => {
      // Setup: Active lock
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      // Action: get
      const result = await repo.get(TEST_KEYS.ARTICLE_1);

      // Expected: Lock state returned
      expect(result).not.toBeNull();

      // Verify: findLockByKeySpy(key, false) called (read-only)
      expect(store.findLockByKeySpy).toHaveBeenCalledTimes(1);
      expect(store.findLockByKeySpy).toHaveBeenCalledWith(TEST_KEYS.ARTICLE_1, false);
    });

    it('force acquire increments version atomically via store.incrementVersion()', async () => {
      // Setup: Active lock with version=4
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
        .withVersion(4)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);

      // Action: force acquire
      const result = await repo.acquire(
        TEST_KEYS.ARTICLE_1,
        TEST_USERS.ALICE.id,
        TEST_USERS.ALICE.id,
        TEST_USERS.ALICE.name,
        true // force
      );

      // Expected: GRANTED with version=5
      expect(result.status).toBe(LOCK_STATUS.GRANTED);
      const granted = result as LockGrantedResponse;
      expect(granted.version).toBe(5);

      // Verify: incrementVersionSpy(key) called once, version incremented atomically
      expect(store.incrementVersionSpy).toHaveBeenCalledTimes(1);
      expect(store.incrementVersionSpy).toHaveBeenCalledWith(TEST_KEYS.ARTICLE_1);
    });

    it('save is called exactly once per successful operation', async () => {
      // Test acquire
      await repo.acquire(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, TEST_USERS.ALICE.id, TEST_USERS.ALICE.name);
      expect(store.saveSpy).toHaveBeenCalledTimes(1);

      // Reset and test renew
      store.clear();
      const activeLock = new LockEntityBuilder()
        .withKey(TEST_KEYS.ARTICLE_1)
        .withOwner(TEST_USERS.ALICE.id)
        .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
        .build();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);
      await repo.renew(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1);
      expect(store.saveSpy).toHaveBeenCalledTimes(1);

      // Reset and test release
      store.clear();
      store.setLock(TEST_KEYS.ARTICLE_1, activeLock);
      await repo.release(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1);
      expect(store.saveSpy).toHaveBeenCalledTimes(1);
    });
  });
});
