import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { AuthMiddleware } from '@/user/auth.middleware';
import { User } from '@/user/user.entity';
import { UserModule } from '@/user/user.module';
import { ArticleController } from './article.controller';
import { Article } from './article.entity';
import { ArticleService } from './article.service';
import { Comment } from './comment.entity';
import { LockEntity } from '@/lock/store/sql/entity/lock.entity';
import { SqlLockRepository } from '@/lock/store/sql';
import { SqlLockOwnershipService } from '@/lock/store/sql/sql-lock-ownership.service';

@Module({
  controllers: [ArticleController],
  imports: [MikroOrmModule.forFeature({ entities: [Article, Comment, User, LockEntity] }), UserModule],
  providers: [
    ArticleService,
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
  ],
})
export class ArticleModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuthMiddleware)
      .forRoutes(
        { path: 'articles/feed', method: RequestMethod.GET },
        { path: 'articles', method: RequestMethod.POST },
        { path: 'articles/:slug', method: RequestMethod.DELETE },
        { path: 'articles/:slug', method: RequestMethod.PUT },
        { path: 'articles/:slug/comments', method: RequestMethod.POST },
        { path: 'articles/:slug/comments/:id', method: RequestMethod.DELETE },
        { path: 'articles/:slug/favorite', method: RequestMethod.POST },
        { path: 'articles/:slug/favorite', method: RequestMethod.DELETE },
      );
  }
}
