import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { transformLockResponse, ArticleLockResponse } from './lock-response-transformer';
import { LockResponse } from '@/lock/core/types';

/**
 * Interceptor that automatically transforms generic LockResponse
 * to Article-specific responses (key → slug, owner → authorId, user → userId).
 *
 * Apply to endpoints that return LockResponse types:
 * - POST lock.acquire
 * - POST lock.force
 * - POST lock.release
 * - GET lock.state
 */
@Injectable()
export class TransformLockResponseInterceptor implements NestInterceptor<LockResponse, ArticleLockResponse> {
  intercept(context: ExecutionContext, next: CallHandler<LockResponse>): Observable<ArticleLockResponse> {
    return next.handle().pipe(
      map((response: LockResponse) => transformLockResponse(response))
    );
  }
}
