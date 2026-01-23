/**
 * Request types for lock operations.
 * Transport-agnostic
 */

export interface AcquireRequest {
  key: string;
}

export interface RenewOrReleaseRequest {
  key: string;
  version: number;
}

export interface StateRequest {
  key: string;
  version?: number;
}
