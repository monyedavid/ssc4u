import { ArticleLockController } from './article-lock.controller';
import { Article } from '@/article/article.entity';
import { User } from '@/user/user.entity';
import { LockEntity } from '@/lock/store/sql/entity/lock.entity';
import { ArticleEntityResolver } from '@/article/lock/article-entity-resolver';

import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { LockService } from '@/lock/core/services/lock.service';
import { SqlLockRepository } from '@/lock/store/sql';
import { SqlLockOwnershipService } from '@/lock/store/sql/sql-lock-ownership.service';
import { UserModule } from '@/user/user.module';
import { AuthMiddleware } from '@/user/auth.middleware';
import { IBaseEntityResolver } from '@/lock/core/interfaces';


// HTTP Lock Module for Articles
@Module({
  imports: [
    MikroOrmModule.forFeature({
      entities: [Article, User, LockEntity],
    }),
    UserModule,
  ],
  controllers: [ArticleLockController],
  providers: [
    ArticleEntityResolver,
    SqlLockRepository,
    SqlLockOwnershipService,
    {
      provide: 'ILockRepository',
      useExisting: SqlLockRepository,
    },
    {
      provide: 'ILockOwnershipService',
      useExisting: SqlLockOwnershipService,
    },
    {
      provide: LockService,
      useFactory: (locks: SqlLockRepository, resolver: IBaseEntityResolver) => {
        return new LockService(locks, resolver);
      },
      inject: [SqlLockRepository, ArticleEntityResolver],
    },
  ],
})
export class ArticleLockModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuthMiddleware).forRoutes(ArticleLockController);
  }
}