/**
 * Response types for lock operations.
 */

export interface LockGrantedResponse {
  status: 'LOCK_GRANTED';
  key: string;
  owner: number | null;
  user: number;
  userName: string;
  version: number;
  leaseMsRemaining: number;
}

export interface LockConflictResponse {
  status: 'LOCK_CONFLICT';
  key: string;
  owner: number | null;
  user: number;
  userName: string;
  version: number;
  leaseMsRemaining: number;
}

export interface LockLostResponse {
  status: 'LOCK_LOST';
  key: string;
  reason: 'not_found' | 'not_owner' | 'expired_or_taken' | 'version_mismatch';
}

export interface LockReleasedResponse {
  status: 'LOCK_RELEASED';
  key: string;
}

export interface LockTakenOverResponse {
  status: 'LOCK_TAKEN_OVER';
  key: string;
  owner: number | null;
  userName: string;
  version: number;
}

/// Union type for all possible lock responses
export type LockResponse =
  | LockGrantedResponse
  | LockConflictResponse
  | LockLostResponse
  | LockReleasedResponse
  | LockTakenOverResponse;
