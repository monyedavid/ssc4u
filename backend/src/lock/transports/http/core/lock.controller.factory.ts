import { Type, PipeTransform, Controller, Post, Get, Body, Query, Req, ValidationPipe, UseInterceptors, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { LockService } from '@/lock/core/services/lock.service';
import { AcquireRequest, RenewOrReleaseRequest, StateRequest } from '@/lock/core/types';
import { LOCK_LONGPOLL_CONFIG } from '@/lock/config';
import { extractLockContext } from '../utils/context-extractor';
import type { AuthedRequest } from '../utils/context-extractor';
import { createLockResponseTransformer } from '../transformers/response-transformer.factory';
import { createLockTransformInterceptor } from '../transformers/generic-transform.interceptor';
import { LockHttpFieldMapping, ILockController } from '../interfaces';
import { longPollLockState, LongPollConfig } from '../utils';

// Configuration for creating a lock HTTP controller.
export interface LockHttpControllerConfig {
  // Controller route path (e.g., '{entity}/lock'). Used for @Controller decorator.
  controllerRoute: string;

  entityName?: string;

  // Swagger documentation: API tag (e.g., '{entity}-lock').
  apiTag: string;

  //  Entity-specific DTO classes.
  dtos: {
    AcquireDto: Type<unknown>; // DTO for acquire/force endpoints
    RenewOrReleaseDto: Type<unknown>; // DTO for renew/release endpoints
  };

  // Entity-specific transform pipes.
  pipes: {
    AcquireDtoTransformPipe: PipeTransform; // Pipe to transform AcquireDto → AcquireRequest
    RenewOrReleaseDtoTransformPipe: PipeTransform;  // Pipe to transform RenewOrReleaseDto → RenewOrReleaseRequest
    StateDtoTransformPipe: PipeTransform; // Pipe to transform StateDto → StateRequest
  };

  // Field mapping configuration for response transformation.
  fieldMapping: LockHttpFieldMapping;

  // Response type for documentation (optional).
  responseType?: Type<unknown>;

  //  Long-polling configuration (optional, defaults from environment).
  longPollConfig?: LongPollConfig;
}

/**
 * Generates a NestJS controller with all decorators and
 * handler logic applied, eliminating boilerplate from entity-specific lock controllers.
 * The returned controller class is ready to be used in a module.
 *
 * @param config - Configuration specifying entity-specific settings
 * @returns Fully-decorated NestJS controller class
 */
export function createLockController(config: LockHttpControllerConfig): Type<ILockController> {
  const {
    controllerRoute,
    entityName,
    apiTag,
    dtos,
    pipes,
    fieldMapping,
    longPollConfig = {
      timeoutMs: LOCK_LONGPOLL_CONFIG.TIMEOUT_MS,
      tickMs: LOCK_LONGPOLL_CONFIG.TICK_MS,
      idleDelayMs: LOCK_LONGPOLL_CONFIG.IDLE_DELAY_MS,
    },
  } = config;

  // Extract entity name from route for API documentation; Examples: '{entity}-lock' → '{entity}'.
  const entityName_ = entityName ? entityName : controllerRoute.replace(/-lock$/, '').replace(/^lock-/, '');
  const keyFieldName = fieldMapping.keyField;
  const transformer = createLockResponseTransformer(fieldMapping);
  const TransformInterceptor = createLockTransformInterceptor(transformer);

  @ApiTags(apiTag)
  @Controller(controllerRoute)
  class LockHttpController {
    private readonly logger = new Logger(`${entityName_}LockHttpController`);

    constructor(private readonly service: LockService) { }

    @Post('acquire')
    @UseInterceptors(TransformInterceptor)
    @ApiOperation({ summary: `Acquire a lock on ${entityName_}` })
    @ApiBody({ type: dtos.AcquireDto })
    @ApiResponse({ status: 200, description: 'Lock status returned' })
    async acquire(@Body(pipes.AcquireDtoTransformPipe) request: AcquireRequest, @Req() req: AuthedRequest) {
      const context = extractLockContext(req);
      return this.service.acquire(request, context);
    }

    @Post('force')
    @UseInterceptors(TransformInterceptor)
    @ApiOperation({ summary: `Force acquire lock on ${entityName_} (owner only)` })
    @ApiBody({ type: dtos.AcquireDto })
    @ApiResponse({ status: 200, description: 'Lock status returned' })
    async force(@Body(pipes.AcquireDtoTransformPipe) request: AcquireRequest, @Req() req: AuthedRequest) {
      const context = extractLockContext(req);
      return this.service.forceAcquire(request, context);
    }

    @Post('renew')
    @UseInterceptors(TransformInterceptor)
    @ApiOperation({ summary: 'Renew an existing lock' })
    @ApiBody({ type: dtos.RenewOrReleaseDto })
    @ApiResponse({ status: 200, description: 'Lock status after renewal' })
    async renew(@Body(pipes.RenewOrReleaseDtoTransformPipe) request: RenewOrReleaseRequest, @Req() req: AuthedRequest) {
      const context = extractLockContext(req);
      return this.service.renew(request, context);
    }

    @Post('release')
    @UseInterceptors(TransformInterceptor)
    @ApiOperation({ summary: 'Release a lock' })
    @ApiBody({ type: dtos.RenewOrReleaseDto })
    @ApiResponse({ status: 200, description: 'Lock released or lost status' })
    async release(
      @Body(pipes.RenewOrReleaseDtoTransformPipe) request: RenewOrReleaseRequest,
      @Req() req: AuthedRequest
    ) {
      const context = extractLockContext(req);
      return this.service.release(request, context);
    }

    @Get('state')
    @UseInterceptors(TransformInterceptor)
    @ApiOperation({ summary: 'Get current lock state (supports long polling)' })
    @ApiQuery({ name: keyFieldName, required: true, description: `${entityName_} identifier` })
    @ApiQuery({ name: 'version', required: false, description: 'Client lock version for change detection' })
    @ApiResponse({ status: 200, description: 'Current lock state' })
    async state(
      @Query(new ValidationPipe({ transform: true }), pipes.StateDtoTransformPipe) request: StateRequest,
      @Req() req: AuthedRequest
    ) {
      const context = extractLockContext(req);
       this.logger.debug(`[lock.state] HIT - key=${request.key}, version=${request.version}`);
      return await longPollLockState(this.service, request, context, longPollConfig);
    }
  }

  // SET: Debug name
  const capitalizedEntityName = entityName_.charAt(0).toUpperCase() + entityName_.slice(1);
  Object.defineProperty(LockHttpController, 'name', {
    value: `${capitalizedEntityName}LockHttpController`,
  });

  return LockHttpController;
}
