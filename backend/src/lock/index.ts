/**
 * Lock Module: Entity-agnostic, transport-agnostic lock system with clean layered architecture.
 *
 * ## Architecture
 *
 * ```
 * Core Layer (Business Logic)
 *   ├── services/lock.service.ts           - Transport-agnostic lock operations
 *   ├── repository/lock-repository.ts      - Storage-agnostic repository
 *   ├── interfaces/                        - Contracts (ILockStore, ILockRepository, IEntityResolver)
 *   └── types/                             - Request/Response types
 *
 * Storage Layer (SQL, Redis, etc.)
 *   └── store/sql/
 *       ├── sql-lock-repository.ts         - Injectable wrapper for NestJS
 *       ├── sql-lock.store.ts              - MikroORM implementation of ILockStore
 *       └── entity/lock.entity.ts          - Database entity
 *
 * Transport Layer (HTTP, WebSocket, etc.)
 *   └── transports/http/
 *       ├── core/
 *       │   ├── lock.controller.factory.ts     - Dynamic controller generation
 *       ├── transformers/                      - Response field mapping
 *       └── utils/                             - Long-polling, context extraction
 * ```
 *
 * ## Key Features
 *
 * - Entity-Agnostic: Use with any entity via IEntityResolver
 * - Storage-Agnostic: Swap SQL/Redis/In-Memory via ILockStore
 * - Transport-Agnostic: HTTP/WebSocket/gRPC via factory pattern
 * - Factory Pattern: Generate controllers/modules with configuration
 * - Field Mapping: Transform generic responses to entity-specific fields
 * - Type Safety: Discriminated unions, ILockController interface
 *
 * ## Adding a New Entity
 *
 * 1. Implement `IEntityResolver` for your entity
 * 2. Create DTOs and transform pipes
 * 3. Use factory to create controller and module:
 *
 * ```typescript
 * const controller = createLockController({
 *   controllerRoute: 'entity/lock',
 *   entityName: 'entity',
 *   apiTag: 'entity-lock',
 *   dtos: { AcquireDto, RenewOrReleaseDto },
 *   pipes: { ... },
 *   fieldMapping: { keyField: 'id', ownerField: 'authorId', userField: 'userId' }
 * });
 * ```
 *
 * ## Adding a New Storage Backend (e.g., Redis)
 *
 * 1. Implement `ILockStore` in `storage/redis/redis-lock.store.ts`
 * 2. Create injectable wrapper extending `LockRepository`
 * 3. Create module for DI configuration
 *
 * ## Adding a New Transport (e.g., WebSocket)
 *
 * 1. Create `transports/websocket/` directory
 * 2. Inject `LockService` and delegate operations
 * 3. Extract `ILockContext` from WebSocket connection
 * 4. Handle transport-specific concerns (real-time events, etc.)
 */

// Configuration
export * from './config';

// Types
export * from './core/types';

// Interfaces
export * from './core/interfaces';

// Errors
export * from './core/errors';

// Core implementations (storage-agnostic, transport-agnostic)
export * from './core/repository/lock-repository';
export * from './core/services/lock-ownership.service';
export * from './core/services/lock.service';
export * from './core/utils/lock-utils';

// Store
export * from './store';

// Entity
export * from './store/sql/entity/lock.entity';

// SQL implementations
export * from './store/sql';

// HTTP transport
export * from '../article/lock';
