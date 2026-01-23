export type LockErrorType =
  | 'NETWORK_ERROR' // Connection failed / no response from server
  | 'TIMEOUT_ERROR' // Request timed out
  | 'AUTH_ERROR' // 401/403
  | 'NOT_FOUND_ERROR' // 404 - entity doesn't exist
  | 'SERVER_ERROR'; // 5xx

export interface LockError {
  type: LockErrorType;
  message: string;
  statusCode?: number;
  retryable: boolean;
}
