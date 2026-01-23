/**
 * Barrel export for all lock-related types.
 * These types are storage-agnostic and can be used with any lock implementation.
 */

// Unified response types (used by both repository and transport)
export * from './lock-response.type';
export * from './lock-repository-result.type';

// Status constants
export * from './lock-status.type';

// State types
export * from './lock-info.type';
export * from './lock-taken-over.type';

// context and requests
export * from './lock-context.type';
export * from './lock-request.type';
