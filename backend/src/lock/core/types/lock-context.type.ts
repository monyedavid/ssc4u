/**
 * Lock request context containing authenticated user information.
 * Transport-agnostic
 */
export interface ILockContext {
  user: number; // Authenticated user ID

  userName: string; // Authenticated user name
}
