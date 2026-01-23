import { createLockController } from '@/lock/transports/http/core';
import { AcquireDto, RenewOrReleaseDto } from './dto';
import { AcquireDtoTransformPipe, RenewOrReleaseDtoTransformPipe, StateDtoTransformPipe } from './pipes/dto.pipe';

/**
 * HTTP Lock Controller for Articles.
 * Generated from factory with entity-specific configuration.
 */
export const ArticleLockController = createLockController({
  controllerRoute: 'articles/lock',
  entityName: 'article',
  apiTag: 'articles-lock',
  dtos: {
    AcquireDto,
    RenewOrReleaseDto,
  },
  pipes: {
    AcquireDtoTransformPipe,
    RenewOrReleaseDtoTransformPipe,
    StateDtoTransformPipe,
  },
  fieldMapping: {
    keyField: 'slug',
    ownerField: 'authorId',
    userField: 'userId',
  },
});
