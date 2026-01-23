import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/core';
import { Article } from '@/article/article.entity';
import {
  IBaseEntityResolver,
  BaseEntityOwnerResolution,
} from '@/lock/core/interfaces/base-entity-resolver.interface';

/**
 * Article-specific implementation of IEntityResolver.
 *
 * Handles article lookup by slug and author (owner) resolution.
 * Articles always have an owner (the author), so force unlock is supported.
 */
@Injectable()
export class ArticleEntityResolver implements IBaseEntityResolver<Article> {
  constructor(
    @InjectRepository(Article)
    private readonly articleRepo: EntityRepository<Article>,
  ) { }

  async findEntityByKey(key: string): Promise<Article | null> {
    return this.articleRepo.findOne({ slug: key }, { populate: ['author'] });
  }

  async resolveEntityAndOwner(key: string): Promise<BaseEntityOwnerResolution> {
    const article = await this.findEntityByKey(key);
    const owner = article?.author?.id ?? null;

    return { exists: article != null, owner };
  }
}
