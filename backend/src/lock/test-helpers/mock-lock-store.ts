import { ILockStore, ILockEntity } from '../core/interfaces';
import { isLockActive, calculateLockTtl } from '../core/utils/lock-utils';

// In-memory (Map-based storage (key → ILockEntity)) mock implementation of ILockStore for testing.
export class MockLockStore implements ILockStore {
  private locks = new Map<string, ILockEntity>();

  // Jest spies with default implementations that use the locks Map
  public findLockByKeySpy = jest.fn((key: string, _forUpdate: boolean) => {
    const entity = this.locks.get(key);
    return Promise.resolve(entity ? { ...entity } : null);
  });

  public saveSpy = jest.fn((entity: ILockEntity) => {
    // Store a copy to prevent external mutations
    this.locks.set(entity.key, {
      ...entity,
      acquiredAt: entity.acquiredAt ? new Date(entity.acquiredAt.getTime()) : null,
      expiresAt: entity.expiresAt ? new Date(entity.expiresAt.getTime()) : null,
    });
    return Promise.resolve();
  });

  public incrementVersionSpy = jest.fn((key: string) => {
    const entity = this.locks.get(key);
    if (!entity) {
      // If entity doesn't exist, create it with version 1
      const newEntity: ILockEntity = {
        key,
        owner: null,
        user: null,
        userName: null,
        version: 1,
        acquiredAt: null,
        expiresAt: null,
        leaseMs: null,
      };
      this.locks.set(key, newEntity);
      return Promise.resolve(1);
    }

    const newVersion = entity.version + 1;
    entity.version = newVersion;
    return Promise.resolve(newVersion);
  });

  async findLockByKey(key: string, forUpdate: boolean): Promise<ILockEntity | null> {
    return this.findLockByKeySpy(key, forUpdate);
  }

  async save(entity: ILockEntity): Promise<void> {
    return this.saveSpy(entity);
  }

  async incrementVersion(key: string): Promise<number> {
    return this.incrementVersionSpy(key);
  }

  isActive(entity: ILockEntity | null, now = Date.now()): entity is ILockEntity {
    return isLockActive(entity, now);
  }

  calculateTtl(entity: ILockEntity, now = Date.now()): number {
    return calculateLockTtl(entity, now);
  }

  // Test helper methods

  // Directly set a lock in the store for test setup
  setLock(key: string, entity: ILockEntity): void {
    this.locks.set(key, {
      ...entity,
      acquiredAt: entity.acquiredAt ? new Date(entity.acquiredAt.getTime()) : null,
      expiresAt: entity.expiresAt ? new Date(entity.expiresAt.getTime()) : null,
    });
    this.resetSpyImplementations();
  }

  // Clear all locks and reset spies
  clear(): void {
    this.locks.clear();
    this.findLockByKeySpy.mockClear();
    this.saveSpy.mockClear();
    this.incrementVersionSpy.mockClear();
    this.resetSpyImplementations();
  }

  // Get the current state of a lock (for assertions)
  getLock(key: string): ILockEntity | undefined {
    const entity = this.locks.get(key);
    return entity ? { ...entity } : undefined;
  }

  /**
   * Reset spy implementations to use the locks Map
   * Called after setLock to restore default behavior
   */
  private resetSpyImplementations(): void {
    this.findLockByKeySpy.mockImplementation((key: string, _forUpdate: boolean) => {
      const entity = this.locks.get(key);
      return Promise.resolve(entity ? { ...entity } : null);
    });

    this.saveSpy.mockImplementation((entity: ILockEntity) => {
      this.locks.set(entity.key, {
        ...entity,
        acquiredAt: entity.acquiredAt ? new Date(entity.acquiredAt.getTime()) : null,
        expiresAt: entity.expiresAt ? new Date(entity.expiresAt.getTime()) : null,
      });
      return Promise.resolve();
    });

    this.incrementVersionSpy.mockImplementation((key: string) => {
      const entity = this.locks.get(key);
      if (!entity) {
        const newEntity: ILockEntity = {
          key,
          owner: null,
          user: null,
          userName: null,
          version: 1,
          acquiredAt: null,
          expiresAt: null,
          leaseMs: null,
        };
        this.locks.set(key, newEntity);
        return Promise.resolve(1);
      }

      const newVersion = entity.version + 1;
      entity.version = newVersion;
      return Promise.resolve(newVersion);
    });
  }
}
