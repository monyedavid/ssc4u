import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Type, mixin, HttpException } from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { LockResponse } from '@/lock/core/types';
import { LockError } from '@/lock/core/errors';

/**
 * Factory function that creates a custom interceptor class for transforming
 * generic LockResponse to entity-specific responses.
 * 
 * @param transformFn - Function that transforms LockResponse to entity-specific response
 * @returns Injectable interceptor class that can be used with @UseInterceptors()
 *
 * @example
 * const ArticleTransformInterceptor = createLockTransformInterceptor(
 *   createLockResponseTransformer({
 *     keyField: 'slug',
 *     ownerField: 'authorId',
 *     userField: 'userId'
 *   })
 * );
 *
 * Use in controller:
 * @UseInterceptors(ArticleTransformInterceptor)
 * async acquire(...) { ... }
 */
export function createLockTransformInterceptor<TEntityResponse>(
  transformFn: (response: LockResponse) => TEntityResponse
): Type<NestInterceptor<LockResponse, TEntityResponse>> {
  @Injectable()
  class LockTransformInterceptorMixin implements NestInterceptor<LockResponse, TEntityResponse> {
    intercept(context: ExecutionContext, next: CallHandler<LockResponse>): Observable<TEntityResponse> {
      return next.handle().pipe(
        map((response: LockResponse) => transformFn(response)),
        catchError(err => {
          if (err instanceof LockError) {
            return throwError(() =>
              new HttpException(err.toHttpExceptionBody(), 423)
            )
          }

          return throwError(() => err)

        }))
    }
  }

  return mixin(LockTransformInterceptorMixin);
}
