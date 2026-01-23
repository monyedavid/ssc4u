import { LOCK_STATUS } from '../../constants';
import { LOCK_LONGPOLL_CONFIG } from '../../config/lock.config';
import { type LockResponse, LockApiClient } from './lock-api-client';
import { LockEventEmitter } from './lock-event-emitter';
import { LockHeartbeat } from './lock-heartbeat';
import { LockPoller } from './lock-poller';

export class LockService {
  private slug: string | null = null;
  private currentVersion: number | null = null;
  private pollerStarted = false;
  private backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;

  constructor(
    private api: LockApiClient,
    private poller: LockPoller,
    private heartbeat: LockHeartbeat,
    private events: LockEventEmitter
  ) {
    // Keep internal state in sync with emitted lock state
    this.events.onLockState((msg) => {
      if (msg.slug) {
        this.slug = msg.slug;
      }
      if (msg.status === LOCK_STATUS.GRANTED && typeof msg.version === 'number') {
        this.currentVersion = msg.version;
      }
      if (msg.status === LOCK_STATUS.LOST || msg.status === LOCK_STATUS.RELEASED) {
        this.currentVersion = null;
      }
    });
  }

  // Event subscription proxies (return unsubscribe functions)
  public onLockState(cb: (msg: LockResponse) => void): () => void {
    return this.events.onLockState(cb);
  }
  public onForcedLock(cb: (msg: LockResponse) => void): () => void {
    return this.events.onForcedLock(cb);
  }
  public onConnect(cb: () => void): () => void {
    return this.events.onConnect(cb);
  }
  public onDisconnect(cb: (reason: string) => void): () => void {
    return this.events.onDisconnect(cb);
  }

  // Core operations (compatible API surface with previous singleton)
  public acquire(slug: string): void {
    this.slug = slug;
    void this.api.acquire(slug).then((result) =>
      result.match({
        ok: (resp) => {
          this.events.emitConnect();
          this.backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;
          this.events.emitLockState(resp);
          if (!this.pollerStarted) {
            this.poller.start(() => this.slug, () => this.currentVersion);
            this.pollerStarted = true;
          }
        },
        err: async (error) => {
          this.events.emitDisconnect(error.message);
          if (error.retryable) {
            await this.scheduleReconnect();
          }
        },
      })
    );
  }

  public force(slug: string): void {
    this.slug = slug;
    void this.api.force(slug).then((result) =>
      result.match({
        ok: (resp) => {
          this.events.emitConnect();
          this.backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;
          this.events.emitLockState(resp);
          if (!this.pollerStarted) {
            this.poller.start(() => this.slug, () => this.currentVersion);
            this.pollerStarted = true;
          }
        },
        err: async (error) => {
          this.events.emitDisconnect(error.message);
          if (error.retryable) {
            await this.scheduleReconnect();
          }
        },
      })
    );
  }

  public release(): void {
    if (!this.slug || typeof this.currentVersion !== 'number') {
      return;
    }
    const slug = this.slug;
    const version = this.currentVersion;
    void this.api.release(slug, version).then((result) =>
      result.match({
        ok: (resp) => {
          this.events.emitConnect();
          this.backoffMs = LOCK_LONGPOLL_CONFIG.RECONNECT_BACKOFF_BASE_MS;
          this.events.emitLockState(resp);
        },
        err: async (error) => {
          this.events.emitDisconnect(error.message);
          if (error.retryable) {
            await this.scheduleReconnect();
          }
        },
      })
    );
  }

  public startRenew(intervalMs: number): void {
    this.heartbeat.startRenew(this.slug, () => this.currentVersion, intervalMs);
  }

  public endRenew(): void {
    this.heartbeat.endRenew();
  }

  public disconnect(): void {
    this.endRenew();
    this.poller.stop();
    this.pollerStarted = false;
    this.currentVersion = null;
    this.slug = null;
    this.events.clearAll();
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
