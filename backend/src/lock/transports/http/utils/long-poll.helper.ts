import { LockService } from '@/lock/core/services/lock.service';
import { ILockContext, StateRequest, LockResponse } from '@/lock/core/types';
import { LOCK_ERROR_MESSAGES, LOCK_LOST_REASON, LOCK_STATUS } from '@/lock/core/constants';
import { LockError } from '@/lock/core/errors';
import { Logger } from '@nestjs/common';


const logger = new Logger('LongPollHelper');


// Configuration for long-polling behavior.
export interface LongPollConfig {
  timeoutMs: number; // Maximum time to wait for state changes (ms) 
  tickMs: number; // Interval between state checks (ms)\
  idleDelayMs: number; // Additional idle delay before first tick (ms)
}

/**
 * Sleep utility for async delays.
 *
 * @param ms - Milliseconds to sleep
 * @returns Promise that resolves after the specified delay
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * HTTP-specific utility polls the lock service until one of:
 * 1. Lock state changes from the client's version.
 * 2. Lock is lost, taken over, or has a conflict.
 * 3. Timeout is reached.
 *
 * @param lockService - Lock service to query for lock state
 * @param request - State request with key and optional version
 * @param context - Authenticated user context
 * @param config - Long-polling configuration (timeout, tick interval, idle delay)
 * @returns Lock response (current state or changed state)
 */
export async function longPollLockState(
  lockService: LockService,
  request: StateRequest,
  context: ILockContext,
  config: LongPollConfig
): Promise<LockResponse> {
  try {
    const { timeoutMs, tickMs, idleDelayMs } = config;
    const clientVersion = request.version;
    const started = Date.now();
    let tickCount = 0;

    logger.debug(`Long-poll started`, { key: request.key, clientVersion, user: context.user });

    while (Date.now() - started < timeoutMs) {
      tickCount++;
      const response = await lockService.state(request, context);

      // Check if we should return immediately:
      // - Terminal states (LOST, TAKEN_OVER, CONFLICT) always return
      // - GRANTED returns only if no client version or version changed
      const shouldReturnImmediately =
        response.status === LOCK_STATUS.LOST ||
        response.status === LOCK_STATUS.TAKEN_OVER ||
        response.status === LOCK_STATUS.CONFLICT ||
        (response.status === LOCK_STATUS.GRANTED &&
          (typeof clientVersion !== 'number' || clientVersion !== response.version));

      if (shouldReturnImmediately) {
        const elapsedMs = Date.now() - started;
        logger.debug(`Long-poll returning early`, {
          key: request.key,
          status: response.status,
          tickCount,
          elapsedMs,
          reason: shouldReturnImmediately ? 'state_changed' : 'immediate',
        });
        return response;
      }

      // No state change - wait before checking again (true long-poll)
      if (idleDelayMs > 0) {
        await sleep(idleDelayMs);
      }
      await sleep(tickMs);
    }

    // Timeout: return current state
    const elapsedMs = Date.now() - started;
    logger.debug(`Long-poll timeout`, { key: request.key, tickCount, elapsedMs });
    return lockService.state(request, context);
  } catch (error) {
    if (error instanceof LockError) {
      throw error;
    }

    throw new LockError({
      lock: [LOCK_ERROR_MESSAGES.NO_ACTIVE_LOCK],
      reason: [LOCK_LOST_REASON.NOT_FOUND],
      key: [request.key ?? ''],
      statusCode: 404,
    });
  }
}
