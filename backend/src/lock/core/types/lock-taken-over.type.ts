import { LOCK_TAKEN_OVER } from './lock-status.type';

// Event notification when a lock is forcefully taken over by the set owner
export interface LockTakenOver {
  status: typeof LOCK_TAKEN_OVER;
  key: string;
  owner: number | null;
  userName: string;
  version: number;
}
