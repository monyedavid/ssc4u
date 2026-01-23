import type { AxiosError } from 'axios';
import type { LockError } from '../../types/lockError';

export function toLockError(error: unknown): LockError {
  const axiosError = error as AxiosError<any>;
  const status: number | undefined = axiosError?.response?.status;
  const code: string | undefined = (axiosError as any)?.code;

  // Timeout detection (Axios sets code = 'ECONNABORTED')
  if (status === 408 || code === 'ECONNABORTED') {
    return {
      type: 'TIMEOUT_ERROR',
      message: axiosError?.message || 'Request timed out',
      statusCode: status,
      retryable: false,
    };
  }

  // Network error (no response object)
  if (!axiosError?.response) {
    return {
      type: 'NETWORK_ERROR',
      message: axiosError?.message || 'Network error',
      retryable: true,
    };
  }

  // Server error 5xx
  if (typeof status === 'number' && status >= 500 && status <= 599) {
    return {
      type: 'SERVER_ERROR',
      message: axiosError?.message || `Server error (${status})`,
      statusCode: status,
      retryable: true,
    };
  }

  // Auth errors
  if (status === 401 || status === 403) {
    return {
      type: 'AUTH_ERROR',
      message: axiosError?.message || `Auth error (${status})`,
      statusCode: status,
      retryable: false,
    };
  }

  // Not found
  if (status === 404) {
    return {
      type: 'NOT_FOUND_ERROR',
      message: axiosError?.message || 'Resource not found',
      statusCode: status,
      retryable: false,
    };
  }

  // Default: map to NETWORK_ERROR per spec (non-retryable unless no response)
  return {
    type: 'NETWORK_ERROR',
    message: axiosError?.message || `Request failed (${status ?? 'unknown'})`,
    statusCode: status,
    retryable: false,
  };
}
