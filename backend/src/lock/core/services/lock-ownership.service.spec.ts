import { LockOwnershipService } from './lock-ownership.service';
import { LockRepository } from '../repository/lock-repository';
import { MockLockStore } from '@/lock/test-helpers/mock-lock-store';
import { LockEntityBuilder, TEST_KEYS, TEST_USERS } from '@/lock/test-helpers/lock-test-fixtures';
import { LockError } from '@/lock/core/errors/lock.error';

describe('LockOwnershipService', () => {
  let store: MockLockStore;
  let repo: LockRepository;
  let service: LockOwnershipService;

  beforeEach(() => {
    store = new MockLockStore();
    repo = new LockRepository(store);
    service = new LockOwnershipService(repo);
    store.clear();
  });

  it('throws when lockVersion is missing', async () => {
    await expect(service.checkOwnership(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, undefined)).rejects.toBeInstanceOf(LockError);
  });

  it('throws when no active lock exists', async () => {
    await expect(service.checkOwnership(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 1)).rejects.toBeInstanceOf(LockError);
  });

  it('throws when the lock is held by a different user', async () => {
    const lock = new LockEntityBuilder()
      .withKey(TEST_KEYS.ARTICLE_1)
      .withOwner(TEST_USERS.ALICE.id)
      .withUser(TEST_USERS.BOB.id, TEST_USERS.BOB.name)
      .withVersion(2)
      .build();
    store.setLock(TEST_KEYS.ARTICLE_1, lock);

    await expect(service.checkOwnership(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 2)).rejects.toBeInstanceOf(LockError);
  });

  it('throws when the lock version does not match', async () => {
    const lock = new LockEntityBuilder()
      .withKey(TEST_KEYS.ARTICLE_1)
      .withOwner(TEST_USERS.ALICE.id)
      .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
      .withVersion(3)
      .build();
    store.setLock(TEST_KEYS.ARTICLE_1, lock);

    await expect(service.checkOwnership(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 2)).rejects.toBeInstanceOf(LockError);
  });

  it('passes when user and version match the active lock', async () => {
    const lock = new LockEntityBuilder()
      .withKey(TEST_KEYS.ARTICLE_1)
      .withOwner(TEST_USERS.ALICE.id)
      .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
      .withVersion(4)
      .build();
    store.setLock(TEST_KEYS.ARTICLE_1, lock);

    await expect(service.checkOwnership(TEST_KEYS.ARTICLE_1, TEST_USERS.ALICE.id, 4)).resolves.toBeUndefined();
  });
});
