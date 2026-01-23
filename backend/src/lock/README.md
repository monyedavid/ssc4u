# Article Lock Abstraction Layer

This directory contains storage-agnostic abstractions for the article locking system. The lock system allows users to acquire exclusive locks on articles before editing them, preventing concurrent modification conflicts.

## Architecture

The lock abstraction layer follows the **Repository Pattern** and **Dependency Inversion Principle**, making the system independent of any specific storage implementation (database, Redis, in-memory, etc.).