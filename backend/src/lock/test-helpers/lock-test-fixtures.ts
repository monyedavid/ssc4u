import { ILockEntity } from '../core/interfaces';
import { LOCK_CONFIG } from '../config';

// Test constants for lock system testing
export const TEST_KEYS = {
  ARTICLE_1: 'article-how-to-train-your-dragon',
  ARTICLE_2: 'article-the-art-of-testing',
  ARTICLE_3: 'article-does-not-exist',
};

export const TEST_USERS = {
  ALICE: { id: 1, name: 'alice' },
  BOB: { id: 2, name: 'bob' },
  CHARLIE: { id: 3, name: 'charlie' },
};

export const TEST_CONFIG = {
  LEASE_MS: LOCK_CONFIG.LEASE_MS,
  HEARTBEAT_MS: LOCK_CONFIG.HEARTBEAT_MS,
};

/**
 * Fluent builder for creating test lock entities with sensible defaults.
 *
 * Example usage:
 * const lock = new LockEntityBuilder()
 *   .withUser(TEST_USERS.ALICE.id, TEST_USERS.ALICE.name)
 *   .withVersion(5)
 *   .expired()
 *   .build();
 */
export class LockEntityBuilder {
  private entity: ILockEntity = {
    key: TEST_KEYS.ARTICLE_1,
    owner: TEST_USERS.ALICE.id,
    user: TEST_USERS.ALICE.id,
    userName: TEST_USERS.ALICE.name,
    version: 1,
    acquiredAt: new Date(),
    expiresAt: new Date(Date.now() + TEST_CONFIG.LEASE_MS),
    leaseMs: TEST_CONFIG.LEASE_MS,
  };

  withKey(key: string): this {
    this.entity.key = key;
    return this;
  }

  withOwner(owner: number | null): this {
    this.entity.owner = owner;
    return this;
  }

  withUser(user: number | null, userName: string | null = null): this {
    this.entity.user = user;
    this.entity.userName = userName;
    return this;
  }

  withVersion(version: number): this {
    this.entity.version = version;
    return this;
  }

  // Sets the lock as expired (expiresAt in the past)
  expired(): this {
    this.entity.expiresAt = new Date(Date.now() - 1000);
    return this;
  }

  // Sets the lock as released (user=null, expiresAt=0, etc.)
  released(): this {
    this.entity.user = null;
    this.entity.userName = null;
    this.entity.acquiredAt = null;
    this.entity.expiresAt = new Date(0);
    this.entity.leaseMs = null;
    return this;
  }

  /**
   * Sets expiration to a specific time in the future
   * @param ms - Milliseconds from now when lock expires
   */
  expiresIn(ms: number): this {
    this.entity.expiresAt = new Date(Date.now() + ms);
    return this;
  }

  // Builds lock entity
  build(): ILockEntity {
    return {
      ...this.entity,
      acquiredAt: this.entity.acquiredAt ? new Date(this.entity.acquiredAt.getTime()) : null,
      expiresAt: this.entity.expiresAt ? new Date(this.entity.expiresAt.getTime()) : null,
    };
  }
}
