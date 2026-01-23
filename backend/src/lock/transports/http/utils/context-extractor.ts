import { Request } from 'express';
import { ILockContext } from '@/lock/core/types';
import { LOCK_DEFAULTS } from '@/lock/core/constants';
import { IUserData } from '@/user/user.interface';

// HTTP Request type with authenticated user data.
export type AuthedRequest = Request & { user?: IUserData & { id?: number } };

/**
 * Extracts context `ILockContext` from authenticated user's HTTP request.
 *
 * @param req - HTTP request with user authentication data
 * @returns Lock context with user ID and username
 * @throws Error if user is not authenticated
 */
export function extractLockContext(req: AuthedRequest): ILockContext {
  const userId = req.user?.id;
  const userName = req.user?.username ?? LOCK_DEFAULTS.UNKNOWN;

  if (!userId) {
    throw new Error('unauthorized');
  }

  return { user: userId, userName };
}
