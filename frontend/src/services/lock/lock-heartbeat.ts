import { LOCK_STATUS } from '../../constants';
import { LockApiClient, type LockResponse } from './lock-api-client';
import { LockEventEmitter } from './lock-event-emitter';

export class LockHeartbeat {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private api: LockApiClient, private events: LockEventEmitter) {}

  startRenew(slug: string | null, getVersion: () => number | null, intervalMs: number): void {
    if (!slug) return;
    if (this.timer) clearInterval(this.timer);

    this.timer = setInterval(() => {
      const version = getVersion();
      if (!slug || typeof version !== 'number') return;

      void this.api.renew(slug, version).then((result) =>
        result.match({
          ok: (res: LockResponse) => {
            this.events.emitConnect();
            // If renewal indicates status change, propagate to listeners
            if (res.status !== LOCK_STATUS.GRANTED) {
              this.events.emitLockState(res);
            }
          },
          err: (error) => {
            this.events.emitDisconnect(error.message);
            // No explicit backoff here; heartbeat interval naturally retries next tick
          },
        })
      );
    }, intervalMs);
  }

  endRenew(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = null;
  }
}
