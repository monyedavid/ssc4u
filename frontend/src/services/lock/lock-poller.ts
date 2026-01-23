import { LOCK_LOST_REASON, LOCK_STATUS } from '../../constants';
import { LOCK_LONGPOLL_CONFIG } from '../../config/lock.config';
import { LockApiClient, type LockResponse } from './lock-api-client';
import { LockEventEmitter } from './lock-event-emitter';

export class LockPoller {
  private running = false;
  private backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;

  constructor(private api: LockApiClient, private events: LockEventEmitter) {}

  start(slugProvider: () => string | null, getVersion: () => number | null): void {
    if (this.running) return;
    this.running = true;
    void this.loop(slugProvider, getVersion);
  }

  stop(): void {
    this.running = false;
  }

  private async loop(slugProvider: () => string | null, getVersion: () => number | null): Promise<void> {
    while (this.running) {
      const slug = slugProvider();
      if (!slug) {
        await this.delay(LOCK_LONGPOLL_CONFIG.IDLE_WAIT_MS);
        continue;
      }

      try {
        const result = await this.api.getState(slug, getVersion());
        await result.match({
          ok: async (resp) => {
            this.events.emitConnect();
            this.backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;

            if (resp.status === LOCK_STATUS.TAKEN_OVER) {
              // Notify forced takeover and then emit LOST for UI state
              this.events.emitForcedLock(resp);
              this.events.emitLockState({
                status: LOCK_STATUS.LOST,
                slug,
                reason: LOCK_LOST_REASON.EXPIRED_OR_TAKEN,
              } as LockResponse);
            } else {
              this.events.emitLockState(resp);
            }

            const nextDelay = LOCK_LONGPOLL_CONFIG.NEXT_POLL_DELAY_MS;
            if (nextDelay > 0) {
              await this.delay(nextDelay);
            }
          },
          err: async (error) => {
            this.events.emitDisconnect(error.message);
            if (error.retryable) {
              await this.scheduleReconnect();
            } else {
              // For non-retryable errors, avoid hot loop; wait a bit then continue
              await this.delay(LOCK_LONGPOLL_CONFIG.IDLE_WAIT_MS);
            }
          },
        });
      } catch (err) {
        // Unexpected error path (should be rare since API wraps in Result)
        this.events.emitDisconnect((err as Error)?.message || 'long_poll_error');
        await this.scheduleReconnect();
      }
    }
  }

  private async scheduleReconnect(): Promise<void> {
    const { RECONNECT_JITTER_MS, RECONNECT_BACKOFF_MAX_MS } = LOCK_LONGPOLL_CONFIG;
    const jitter = (Math.random() * 2 - 1) * RECONNECT_JITTER_MS;
    const waitMs = Math.max(0, Math.min(this.backoffMs + jitter, RECONNECT_BACKOFF_MAX_MS));
    await this.delay(waitMs);
    this.backoffMs = Math.min(this.backoffMs * 2, RECONNECT_BACKOFF_MAX_MS);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
