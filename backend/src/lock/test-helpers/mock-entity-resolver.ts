import { IBaseEntityResolver, BaseEntityOwnerResolution } from '../core/interfaces';

// Mock implementation of IEntityResolver for testing.
export class MockEntityResolver implements IBaseEntityResolver {
  private entities = new Map<string, { exists: boolean; owner: number | null }>();

  // Spies with default implementations that use the entities Map
  public findEntityByKeySpy = jest.fn((key: string) => {
    const entity = this.entities.get(key);
    return Promise.resolve(entity?.exists ? { key, owner: entity.owner } : null);
  });

  public resolveEntityAndOwnerSpy = jest.fn((key: string) => {
    const entity = this.entities.get(key);
    if (!entity) {
      return Promise.resolve({ exists: false, owner: null } as BaseEntityOwnerResolution);
    }
    return Promise.resolve({ exists: entity.exists, owner: entity.owner } as BaseEntityOwnerResolution);
  });

  async findEntityByKey(key: string): Promise<unknown | null> {
    return this.findEntityByKeySpy(key);
  }

  async resolveEntityAndOwner(key: string): Promise<BaseEntityOwnerResolution> {
    return this.resolveEntityAndOwnerSpy(key);
  }

  // Test helper methods

  /**
   * Configure an entity in the mock
   * @param key - Entity identifier
   * @param exists - Whether the entity exists
   * @param owner - Owner ID (null if no owner)
   */
  setEntity(key: string, exists: boolean, owner: number | null): void {
    this.entities.set(key, { exists, owner });
    // Reset spy implementations to use updated entities Map
    this.resetSpyImplementations();
  }

  // Mark an entity as not found
  setEntityNotFound(key: string): void {
    this.entities.set(key, { exists: false, owner: null });
    this.resetSpyImplementations();
  }

  // Clear all entities and reset spies
  clear(): void {
    this.entities.clear();
    this.findEntityByKeySpy.mockClear();
    this.resolveEntityAndOwnerSpy.mockClear();
    this.resetSpyImplementations();
  }

  /**
   * Reset spy implementations to use the entities Map
   * Called after setEntity/setEntityNotFound to restore default behavior
   */
  private resetSpyImplementations(): void {
    this.findEntityByKeySpy.mockImplementation((key: string) => {
      const entity = this.entities.get(key);
      return Promise.resolve(entity?.exists ? { key, owner: entity.owner } : null);
    });

    this.resolveEntityAndOwnerSpy.mockImplementation((key: string) => {
      const entity = this.entities.get(key);
      if (!entity) {
        return Promise.resolve({ exists: false, owner: null } as BaseEntityOwnerResolution);
      }
      return Promise.resolve({ exists: entity.exists, owner: entity.owner } as BaseEntityOwnerResolution);
    });
  }
}
