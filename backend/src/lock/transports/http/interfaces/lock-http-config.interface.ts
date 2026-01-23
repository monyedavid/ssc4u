/**
 * Configuration maps generic lock field names to entity-specific
 * field names, allowing the same lock logic to work with different
 * domain models.
 *
 * @example
 * // For Article entity:
 * {
 *   keyField: 'slug',      // key → slug
 *   ownerField: 'authorId', // owner → authorId
 *   userField: 'userId'     // user → userId
 * }
 */
export interface LockHttpFieldMapping {
  keyField: string; // Maps the generic 'key' field to entity-specific identifier field.

  ownerField: string; // Maps the generic 'owner' field to entity-specific owner field.

  userField: string; // Maps the generic 'user' field to entity-specific user field.
}
