/**
 * Result of entity and owner resolution.
 * Distinguish between entity existence and ownership,
 */
export interface BaseEntityOwnerResolution {
  // Does the entity exists? If false, the entity was not found by the given key.
  exists: boolean;

  // Does the entity (if exists), have an owner? - Owner's can force acquire locks
  owner: number | null;
}

/**
 * Resolves entity information for lock operations.
 * Separates entity resolution concerns from lock storage,
 */
export interface IBaseEntityResolver<E = unknown> {
  /**
   * Finds an entity by its unique key.
   *
   * @param key - Entity identifier (e.g., article slug, comment id)
   * @returns Entity if found, null otherwise
   */
  findEntityByKey(key: string): Promise<E | null>;
  
  /**
   * Resolves entity existence and owner.
   * Implementations should/can use findEntityByKey()
   * to build the resolution result.
   *
   * @param key - Entity identifier
   * @returns EntityOwnerResolution with existence and owner info
   */
  resolveEntityAndOwner(key: string): Promise<BaseEntityOwnerResolution>;
}
