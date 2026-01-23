//  Centralized Lock System Configuration (Frontend)


// Core lock management settings
export const LOCK_CONFIG = {
    /**
     * Lock renewal/heartbeat interval in milliseconds.
     * How often the client sends renewal requests to keep the lock alive.
     */
    RENEW_INTERVAL_MS: 20 * 1000,

    // Delay before disconnecting lock service (cleanup delay).
    DISCONNECT_DELAY_MS: 200,

    // Delay before redirecting after releasing a lock.
    REDIRECT_AFTER_RELEASE_DELAY_MS: 200,
};

// HTTP Long-Polling Client Configuration
export const LOCK_LONGPOLL_CONFIG = {
    // Timeout for each long-poll request in milliseconds.
    TIMEOUT_MS: 25_000,

    // Delay between finishing one long-poll request and starting the next.
    NEXT_POLL_DELAY_MS: 5_000,

    // Idle wait delay when no slug is set; prevents tight loop.
    IDLE_WAIT_MS: 250,

    // Base backoff duration after connection failures. 
    // Use exponential backoff - capped at MAX_MS.
    RECONNECT_BACKOFF_BASE_MS: 1_000,

    // Maximum backoff duration for exponential backoff.
    RECONNECT_BACKOFF_MAX_MS: 10_000,

    // Random jitter added to backoff to prevent thundering herd.
    RECONNECT_JITTER_MS: 250,
};
