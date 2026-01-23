// Lock System Configuration
export const LOCK_CONFIG = {
  /**
   * Lock lease duration in milliseconds. - How long a lock remains valid before it expires.
   * Default: 5 minutes
   */
  LEASE_MS: Number(process.env.LOCK_LEASE ?? 5 * 60 * 1000),

  /**
   * Lock renewal interval in milliseconds. -  How often clients should renew their locks to keep them alive.
   * Default: 20 seconds
   */
  HEARTBEAT_MS: Number(process.env.LOCK_HEARTBEAT ?? 20 * 1000),
};

//  HTTP Long-Polling Configuration
export const LOCK_LONGPOLL_CONFIG = {
  /**
   * Maximum duration to hold a long-poll request waiting for state changes.
   * Default: 25 seconds (25,000ms)
   */
  TIMEOUT_MS: Number(process.env.LOCK_LONGPOLL_TIMEOUT_MS ?? 25_000),

  /**
   * How often to check for state changes while holding a long-poll request.
   * Default: 1 second (1,000ms)
   */
  TICK_MS: Number(process.env.LOCK_LONGPOLL_TICK_MS ?? 1_000),

  /**
   * Optional delay between checks (for rate limiting).
   * Default: 0ms (no delay)
   */
  IDLE_DELAY_MS: Number(process.env.LOCK_LONGPOLL_IDLE_DELAY_MS ?? 0),
};
