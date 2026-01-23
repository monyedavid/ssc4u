# Lock System Architecture

## Overview

The lock system provides a hybrid (optimistic semantics + pessimistic storage) locking for collaborative editing. It is **entity-agnostic**, **transport-agnostic**, and **store-agnostic**, with strict separation between business logic, storage, and transport adapters.

## Architecture Pattern

The system follows a layered architecture with dependency inversion:

```
┌─────────────────────────────────────────────────────────────┐
│  Instance Layer (Entity-Specific)                           │
│  - Entity resolvers (IBaseEntityResolver implementations)   │
│  - DTOs, pipes, field mapping configuration                 │
│  - Entity-specific module wiring                            │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Transport Layer (HTTP etc.)                                │
│  - Controller factory (createLockController)                │
│  - Response transformers + interceptor (LockError mapping)  │
│  - Transport utilities (long-polling, context extraction)   │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Core Layer (Business Logic)                                │
│  - LockService (operations)                                 │
│  - LockRepository (store-agnostic persistence logic)        │
│  - LockOwnershipService (ownership validation)              │
│  - Interfaces, types, constants, errors                     │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Store Layer (SQL, Redis, In-Memory, etc.)                  │
│  - ILockStore implementations                               │
│  - SQL store + repository + ownership wrappers              │
│  - ORM entities and transactional behavior                  │
└─────────────────────────────────────────────────────────────┘
```

### Key Architectural Principle
1. Dependency inversion: Core depends on interfaces, not concrete stores/transports.
2. Separation of concerns: Entity resolution, lock operations, storage, and transport are isolated.
3. Open/closed: New entities, transports, and stores are added without modifying core logic.
4. Explicit composition: Entity modules wire dependencies directly (no module factory).
5. Unified error model: `LockError` represents domain failures and is translated by transports.

## Layer Responsibilities

### Core Layer (`/core`)

Transport-agnostic, store-agnostic lock behavior.

#### Key Components

- `services/lock.service.ts` - LockService
  - Methods: `acquire()`, `forceAcquire()`, `renew()`, `release()`, `state()`
  - Uses `IBaseEntityResolver` for existence/ownership resolution.
  - Uses `ILockRepository` for persistence and lock state transitions.
  - Returns discriminated union `LockResponse` for normal outcomes.

- `repository/lock-repository.ts` - LockRepository
  - Pure TypeScript class, no NestJS dependencies.
  - Implements lock state transitions using `ILockStore`.
  - Handles optimistic concurrency and force takeover.

- `services/lock-ownership.service.ts` - LockOwnershipService
  - Validates ownership for protected operations (e.g., article edits).
  - Throws `LockError` when validation fails.

- `interfaces/`
  - `ILockRepository`, `ILockStore`
  - `IBaseEntityResolver` (entity resolution, ownership)
  - `ILockOwnershipService` (ownership validation)

- `errors/lock.error.ts`
  - Domain error containing machine-readable reasons and HTTP hints.
  - Transport layers translate this into transport-specific responses.

### 2. Store Layer (`/store`)

Storage-specific implementations and NestJS wiring.

#### SQL Implementation (`/store/sql`)

- `sql-lock.store.ts` - SqlLockStore
  - Implements `ILockStore` using MikroORM.
  - Transactional operations and `SELECT FOR UPDATE` for concurrency.

- `sql-lock-repository.ts` - SqlLockRepository
  - NestJS-injectable wrapper that extends `LockRepository`.
  - Instantiates `SqlLockStore` with `EntityManager`.

- `sql-lock-ownership.service.ts` - SqlLockOwnershipService
  - NestJS-injectable wrapper extending `LockOwnershipService`.

- Entity modules wire the SQL store/repository/ownership providers directly.

### 3. Transport Layer (`/transports/http`)

Purpose: HTTP adapter with field mapping and error translation.

- `core/lock.controller.factory.ts` - createLockController()
  - Generates a fully-decorated NestJS controller class.
  - Injects DTOs, transform pipes, response mapping, and long-polling.

- `transformers/response-transformer.factory.ts`
  - Maps generic `LockResponse` fields to entity-specific response fields.

- `transformers/generic-transform.interceptor.ts`
  - Applies response mapping and converts `LockError` to `HttpException (423)`.

- `utils/long-poll.helper.ts`
  - Implements HTTP long-polling for lock state.

- `utils/context-extractor.ts`
  - Extracts `ILockContext` from HTTP requests.

### 4. Instance Layer (Entity-Specific)

Example: Article locks (`/article/lock`)

- `ArticleEntityResolver` implements `IBaseEntityResolver`.
- `ArticleLockController` created via `createLockController`.
- `ArticleLockModule` wires `LockService`, `SqlLockRepository`, and the resolver directly.

## Data Flow: Lock Acquisition via HTTP

```
1. HTTP Request
   POST /articles/lock/lock.acquire
   Body: { slug: "my-article" }

   ↓

2. Controller (Factory-Generated)
   - DTO validation + transform pipe
   - extractLockContext() → ILockContext
   - Delegates to LockService

   ↓

3. LockService.acquire()
   - resolveEntityAndOwner(key)
   - delegates to LockRepository.acquire()

   ↓

4. LockRepository.acquire()
   - store.findLockByKey(key, forUpdate=true)
   - evaluates lock state + version
   - store.save(entity) / store.incrementVersion()

   ↓

5. SqlLockStore
   - Transaction + SELECT FOR UPDATE
   - Insert/update lock row

   ↓

6. Response Transformation
   - LockResponse → entity response via TransformInterceptor
   - LockError → HttpException(423) with structured body

   ↓

7. HTTP Response
   { status: "LOCK_GRANTED", slug: "my-article", authorId: 42, ... }
```

## Extending the System

Add a new entity
1. Implement `IBaseEntityResolver`
2. Create DTOs + transform pipes
3. Use `createLockController` for the transport adapter
4. Wire a module that injects `LockService` with `SqlLockRepository` + resolver

Add a new store
1. Implement `ILockStore`
2. Create a repository wrapper extending `LockRepository`
3. Provide a module with interface tokens

Add a new transport
1. Adapt LockService to the new transport
2. Extract `ILockContext`
3. Translate `LockError` into transport-specific errors

## Benefits

1. Clear layering: entity resolution, core logic, store, and transport are isolated.
2. Explicit wiring: entity modules are transparent, avoiding hidden module factories.
3. Reusable core: pure TypeScript classes enable unit testing without framework mocks.
4. Consistent errors: `LockError` standardizes domain failures across transports.
5. Pluggable stores: SQL, Redis, or in-memory stores can be added with no core changes.
