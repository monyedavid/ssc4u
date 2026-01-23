# Implementation Plan

## Plan

### Co-Authoring System

- Enable multiple authors to collaborate on articles through a co-authoring relationship
- Allow article owners and designated co-authors to edit content
- Provide Drop down UI for managing co-authors (adding and removing collaborators)
- Display co-author information prominently in the article editor interface
- Validate co-author permissions on both frontend and backend

### Collaborative Editing Lock System

Preventing Concurrent Edits:
- Implement a locking mechanism to prevent multiple users from editing the same article simultaneously
- When a user opens an article for editing, they acquire an exclusive lock
- Other users attempting to edit see a read-only view with a message indicating who currently holds the lock
- Locks automatically expire after a period of inactivity to prevent indefinite blocking

Real-Time Lock Status:
- Provide near or real-time updates about lock status changes to all users viewing the article
- Display clear visual indicators showing whether the editor is locked, who holds the lock, and when it expires
- Notify users immediately when a lock becomes available or is taken by someone else

Heartbeat and Liveness Detection:
- Actively editing users send periodic heartbeat signals to maintain their lock
- Pause renewals when the browser tab is hidden or inactive to conserve resources
- Automatically release locks when users navigate away, close tabs, or finish editing
- Handle network disconnections gracefully with automatic reconnection and status updates

Author Override Capability:
- Allow article owners to forcibly take over locks from other editors when necessary
- When an override occurs, notify the displaced editor and offer them the option to backup their unsaved changes
- Ensure version safety so that stale edits cannot overwrite newer content

Editor State Management:
- Dynamically enable or disable the editor based on lock status
- Show appropriate messages and actions based on the current state (editing, locked by another user, lock lost, etc.)
- Provide retry mechanisms when locks are lost due to network issues or expiration

### Optimistic Concurrency Control

- Use version numbers on articles to prevent conflicting updates
- Validate that the user holds a valid lock before allowing any content changes
- Reject save attempts if the article has been modified by another user since the lock was acquired
- Ensure data integrity even if locks expire or are bypassed

### Architecture and Scalability

- Design the lock system as a reusable, layered architecture that can work with any entity type (not just articles)
- Build transport & store agnostic core logic that can work over HTTP, WebSockets, or other protocols
- Store lock state in the existing MySQL database for simplicity and compatibility with current infrastructure
- Ensure the system is stateless and can scale horizontally behind a load balancer
- Add comprehensive logging and metrics for monitoring lock operations and system health


## Decisions

### 1. Lock System Architecture - Layered Abstraction Model

Decision: Implement a multi-layered lock system with strict separation between entity resolution, business logic, transport, and storage.

Architecture Layers:
- Instance Layer - Entity-specific adapters (e.g., Article lock resolver, DTOs)
- Transport Layer - Protocol adapters (HTTP controller factory, WebSocket handlers)
- Core Layer - Pure business logic (lock state machine, version management, ownership validation)
- Store Layer - Persistence adapters (SQL, Redis, in-memory implementations)

Key Abstraction Benefit: The lock system works with any entity type (articles), any transport protocol (HTTP, WebSockets, gRPC), and any storage backend (MySQL, Redis, in-memory) without modifying core business logic.

Alternatives:
- Entity-specific lock implementations - Duplicate lock logic in each controller/service
- Transport-coupled design - HTTP-specific logic embedded throughout
- Monolithic approach - Single implementation without abstraction layers

Rationale: The layered architecture provides maximum reusability and testability. New entities can adopt the lock system by simply implementing an entity resolver. New storage backends can be added without touching business logic. The abstraction enables unit testing of core logic without framework dependencies.

---

### 2. Lock Storage Backend - MySQL with TTL Semantics

Decision: Store lock state in MySQL using a dedicated `locks` table with time-based expiration semantics.

Alternatives:
- Redis with native TTL - Automatic key expiration and faster operations
- In-memory only - No persistence, simplest implementation
- Message queue-driven - Kafka/RabbitMQ scheduling expiration tasks
- Distributed coordination service - etcd or ZooKeeper for distributed locks

Rationale: MySQL aligns with existing infrastructure (no new services required), provides durable coordination through row-level locking, and supports transactional consistency. While Redis would offer faster TTL operations, the requirement to work within existing infrastructure made MySQL the pragmatic choice. Lock operations are infrequent enough that MySQL performance is adequate.

---

### 3. Real-Time Communication - HTTP Long-Polling

Decision: Use HTTP long-polling for near-real-time lock status updates (25-second timeout, 1-second polling interval).

Alternatives:
- WebSockets (Socket.IO) - True bidirectional real-time communication
- Server-Sent Events (SSE) - Unidirectional server push over HTTP
- Short polling - Regular HTTP requests every few seconds
- Pure optimistic approach - No real-time updates, detect conflicts on save

Rationale: Long-polling provides acceptable latency (typically under 1 second for state changes) while working seamlessly with existing ALB/CloudFront infrastructure. It preserves application statelessness and requires no special proxy configuration. While WebSockets would be ideal for real-time updates, they would require infrastructure changes (WebSocket-aware load balancers, connection state management). The long-polling approach balances responsiveness with operational simplicity.

---

### 4. Lock Ownership Scope - Per-Session/Tab

Decision: Each browser tab or editing session holds its own independent lock.

Alternatives:
- Per-user ownership - Any tab from the same user can renew the shared lock
- Per-device ownership - All sessions on a device share the same lock
- Global user lock - User can only edit one article at a time across all devices

Rationale: Per-session locking prevents accidental concurrent edits when a user opens the same article in multiple tabs. It provides the most granular control and makes ownership semantics unambiguous. Each active editor corresponds to exactly one lock, simplifying reasoning about conflicts.

---

### 5. Co-Author Data Model - Many-to-Many Relationship

Decision: Model co-authorship using a normalized many-to-many relationship between articles and users via a join table.

Alternatives:
- Generic ACL/permissions table - Role-based access control system
- Denormalized array - Store co-author IDs as JSON array on article record
- Separate permissions service - Microservice for authorization

Rationale: The join table approach is straightforward, efficient for queries, and aligns with standard relational database patterns. It provides clear semantics (user X is a co-author of article Y) without over-engineering. The model can evolve toward more complex role-based permissions in the future if needed.

---

### 6. Liveness Detection - Application-Layer Renewal

Decision: Use explicit HTTP renewal requests every 20 seconds (application-layer renewals) to maintain locks, combined with long-polling for state change detection.

Alternatives:
- Transport-layer keep-alive - TCP or WebSocket ping/pong
- Passive monitoring - Track last HTTP activity timestamp
- Client-reported timestamps - Trust client-provided "last active" times

Rationale: Explicit application-layer renewals provide predictable semantics and clear intent (the user is actively editing). They work consistently across all HTTP infrastructure and are easy to debug. The 20-second interval provides a good balance: frequent enough to detect abandonment within reasonable time (5-minute lease / 20-second heartbeat = 15 renewal attempts), but infrequent enough to minimize server load.

---

### 7. Concurrency Control - Hybrid Optimistic/Pessimistic

Decision: Use pessimistic locks for write coordination (only one editor at a time) combined with optimistic concurrency control via version numbers for final write safety.

Alternatives:
- Pure optimistic - No locks, detect conflicts only on save
- Pure pessimistic - Lock and hold throughout entire editing session
- Operational Transform (OT) - Real-time collaborative editing like Google Docs
- Conflict-free Replicated Data Types (CRDTs) - Distributed consensus

Rationale: The hybrid approach provides strong guarantees: pessimistic locks prevent wasted effort (users know immediately if someone else is editing), while version numbers provide safety even if locks fail or expire. This combination offers the best user experience for turn-based collaborative editing without the complexity of true real-time collaboration systems.

---

### 8. Scalability Architecture - Stateless Application Layer

Decision: Design the application layer to be completely stateless, using MySQL as the single source of truth for lock coordination. No session affinity or sticky connections required.

Alternatives:
- Sticky sessions - Pin long-lived connections to specific application instances
- In-memory state - Cache lock state in application memory
- Distributed cache - Share state across instances via Redis/Memcached

Rationale: Stateless design enables horizontal scaling, simplifies deployments (no connection draining concerns), and improves fault tolerance (any instance can serve any request). MySQL row-level locking provides consistent coordination without requiring distributed consensus. While sticky sessions might reduce database load, they complicate scaling and failover.

---

### 9. Force Takeover Capability - Owner-Only Override

Decision: Allow article owners (original authors) to forcibly take over locks from other editors, with notification and draft backup options for displaced users.

Alternatives:
- No force takeover - Wait for locks to expire naturally
- Admin-only override - Require system administrator intervention
- Democratic timeout - Allow anyone to take over after extended inactivity
- Request-based - Current holder must approve takeover

Rationale: Owners need the ability to regain control of their content, especially in cases of stuck sessions or urgent updates. Limiting this power to owners prevents abuse while providing a clear escape hatch. The displaced editor receives immediate notification and can backup their work, minimizing data loss risk.

---

### 10. Lock Lifecycle Management - Automatic Expiration with Manual Release

Decision: Locks automatically expire after 5 minutes of inactivity, but editors can release locks immediately when done (save, navigate away, close tab).

Alternatives:
- Manual-only release - Locks persist until explicitly released
- Short-lived locks - Very short TTL (30-60 seconds) with frequent renewal
- Indefinite locks - No expiration, cleanup via background job
- Adaptive TTL - Adjust expiration based on editing patterns

Rationale: Automatic expiration prevents indefinite blocking from crashed tabs or network failures, while manual release enables quick transitions between editors. The 5-minute TTL provides a safety net without being disruptive to legitimate editing sessions (heartbeat every 20 seconds = 15 renewal attempts before expiration). Best-effort manual release improves responsiveness but system correctness doesn't depend on it.

## Notes

### Lock System Abstraction - Easy Migration Path

The lock system's layered architecture makes it trivial to upgrade implementations without changing business logic:

Current Implementation (Assessment Constraints):
- Store: MySQL with time-based TTL semantics
- Transport: HTTP long-polling (25s timeout)
- Infrastructure: Works with existing ALB/CloudFront setup

Production Upgrade Path (Minimal Code Changes):

The abstraction layers mean you can swap implementations independently:

1. Storage Layer Upgrade: MySQL → Redis
   - Implement `RedisLockStore` (implements `ILockStore` interface)
   - Native TTL support via Redis `EXPIRE` commands
   - Faster lock operations and automatic cleanup
   - Core business logic unchanged - LockService and LockRepository remain identical
   - Change required: Update module wiring to inject `RedisLockStore` instead of `SqlLockStore`

2. Transport Layer Upgrade: HTTP Long-Polling → WebSockets
   - Implement WebSocket gateway (similar to existing HTTP controller factory)
   - True bidirectional real-time communication
   - Lower latency for lock status updates
   - Core business logic unchanged - LockService methods work identically
   - Change required: Add WebSocket transport adapter, update frontend lock service to use Socket.IO

3. Mix and Match Combinations:
   - MySQL + WebSockets - Fast migration without Redis
   - Redis + HTTP Long-Polling - Better storage, same transport
   - Redis + WebSockets - Full production optimization

What Makes This Easy:
- Core lock logic (LockService, LockRepository, LockOwnershipService) depends only on interfaces
- New implementations just implement `ILockStore` or create new transport adapters
- Entity resolvers, DTOs, and business rules remain unchanged
- Can run both implementations side-by-side during migration (gradual rollout)

Example: Switching to Redis + WebSockets
```
1. Add Redis to infrastructure
2. Implement RedisLockStore (~100 lines)
3. Update module to inject RedisLockStore
4. Add WebSocket gateway using existing controller factory pattern
5. Update frontend to connect via Socket.IO
6. Deploy and test - core logic untouched
```

### Additional Implementation Notes

Optimistic Concurrency Control:
- Version numbers on articles provide defense-in-depth
- Even if locks fail or expire, stale writes are rejected
- Example: User A's save with version=7 fails once User B saves version=8

Editor Lifecycle:
- `Online` means active tab with network connectivity sending renewals
- Hidden/minimized tabs pause renewals to conserve bandwidth
- Locks naturally expire after 5 minutes if not renewed
- Manual release on navigation/close provides quick transitions

Lock Ownership:
- Per-session ownership prevents multi-tab conflicts by same user
- Version matching prevents race conditions during renewals
- Force takeover limited to article owners (prevents abuse)
- Displaced editors get backup notification before losing work

Observability:
- CloudWatch metrics: lock operations, active long-polls, lock contentions
- Structured logs with context: slug, user, version, operation, result
- ALB metrics: connection errors, timeouts, target health
- Aurora metrics: CPU, connections, replication lag (if using MySQL)

Polling Configuration (Current Implementation):
- Long-poll timeout: 25 seconds (balance responsiveness vs server load)
- Poll interval tick: 1 second (version check frequency)
- Heartbeat interval: 20 seconds (15 attempts before 5-min expiration)
- Reconnect backoff: 1s → 10s exponential with jitter
- Note: These aggressive settings mimic real-time behavior for assessment purposes. Production could relax these with WebSockets.