import { type LockStatusT, type LockLostReasonT } from '../../constants';

export type LockResponse = {
  status: LockStatusT;
  slug: string;
  authorId?: number;
  userId?: number;
  userName?: string;
  version?: number;
  leaseMsRemaining?: number;
  reason?: LockLostReasonT;
};

export class LockEventEmitter {
  private onLockState_ = new Set<(msg: LockResponse) => void>();
  private onForcedLock_ = new Set<(msg: LockResponse) => void>();
  private onConnect_ = new Set<() => void>();
  private onDisconnect_ = new Set<(reason: string) => void>();

  onLockState(cb: (msg: LockResponse) => void): () => void {
    this.onLockState_.add(cb);
    return () => this.onLockState_.delete(cb);
  }

  onForcedLock(cb: (msg: LockResponse) => void): () => void {
    this.onForcedLock_.add(cb);
    return () => this.onForcedLock_.delete(cb);
  }

  onConnect(cb: () => void): () => void {
    this.onConnect_.add(cb);
    return () => this.onConnect_.delete(cb);
  }

  onDisconnect(cb: (reason: string) => void): () => void {
    this.onDisconnect_.add(cb);
    return () => this.onDisconnect_.delete(cb);
  }

  emitLockState(msg: LockResponse): void {
    this.onLockState_.forEach((cb) => cb(msg));
  }

  emitForcedLock(msg: LockResponse): void {
    this.onForcedLock_.forEach((cb) => cb(msg));
  }

  emitConnect(): void {
    this.onConnect_.forEach((cb) => cb());
  }

  emitDisconnect(reason: string): void {
    this.onDisconnect_.forEach((cb) => cb(reason));
  }

  clearAll(): void {
    this.onLockState_.clear();
    this.onForcedLock_.clear();
    this.onConnect_.clear();
    this.onDisconnect_.clear();
  }
}
