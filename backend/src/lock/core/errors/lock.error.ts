/**
 * Custom error thrown when lock validation fails.
 *
 * Domain-specific error from the core layer.
 * Transport layers (HTTP, WebSocket, etc.) should catch this error
 * and convert it to transport-appropriate responses.
 */
export class LockError extends Error {
  //  User-facing error messages
  public readonly lock: string[];

  // Machine-readable reason codes. Values: 'missing_version', 'not_found', 'not_owner', 'version_mismatch'
  public readonly reason: string[];

  // Failed ownership check entity
  public readonly key: string[];

  // Current lock holder information (JSON string)
  public readonly holder?: string[];

  // Status code recommendation for transport layer (HTTP)
  public readonly statusCode: number;

  constructor(params: {
    lock: string[];
    reason: string[];
    key: string[];
    holder?: string[];
    statusCode?: number;
  }) {
    super(params.lock[0] || 'Lock ownership validation failed');

    this.name = 'LockError'; // Debugging: Error name
    this.lock = params.lock;
    this.reason = params.reason;
    this.key = params.key;
    this.holder = params.holder;
    this.statusCode = params.statusCode ?? 423;

    Object.setPrototypeOf(this, LockError.prototype);
  }

  // transport layer helper: Convert error to HTTP exception format
  toHttpExceptionBody() {
    return {
      errors: {
        lock: this.lock,
        reason: this.reason,
        key: this.key,
        ...(this.holder && { holder: this.holder }),
      },
    };
  }
}
