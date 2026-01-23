import { EntityManager, QueryOrder, wrap } from '@mikro-orm/core';
import { EntityRepository } from '@mikro-orm/mysql';
import { InjectRepository } from '@mikro-orm/nestjs';
import { HttpException, HttpStatus, Injectable, Inject } from '@nestjs/common';

import { User } from '@/user/user.entity';
import { Article } from './article.entity';
import { IArticleRO, IArticlesRO, ICommentsRO } from './article.interface';
import { Comment } from './comment.entity';
import { CreateArticleDto, CreateCommentDto, UpdateArticleDto } from './dto';
import { ILockOwnershipService, LockError } from '@/lock';

@Injectable()
export class ArticleService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(Article)
    private readonly articleRepository: EntityRepository<Article>,
    @InjectRepository(Comment)
    private readonly commentRepository: EntityRepository<Comment>,
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
    @Inject('ILockOwnershipService') private readonly lockOwnership: ILockOwnershipService,
  ) {}

  async findAll(userId: number, query: Record<string, string>): Promise<IArticlesRO> {
    const user = userId
      ? await this.userRepository.findOne(userId, { populate: ['followers', 'favorites'] })
      : undefined;
    const qb = this.articleRepository.createQueryBuilder('a').select('a.*').leftJoin('a.author', 'u');

    if ('tag' in query) {
      qb.andWhere({ tagList: new RegExp(query.tag) });
    }

    if ('author' in query) {
      const author = await this.userRepository.findOne({ username: query.author });

      if (!author) {
        return { articles: [], articlesCount: 0 };
      }

      qb.andWhere({ author: author.id });
    }

    if ('favorited' in query) {
      const author = await this.userRepository.findOne({ username: query.favorited }, { populate: ['favorites'] });

      if (!author) {
        return { articles: [], articlesCount: 0 };
      }

      const ids = author.favorites.$.getIdentifiers();
      qb.andWhere({ author: ids });
    }

    qb.orderBy({ createdAt: QueryOrder.DESC });
    const res = await qb.clone().count('id', true).execute('get');
    const articlesCount = res.count;

    if ('limit' in query) {
      qb.limit(+query.limit);
    }

    if ('offset' in query) {
      qb.offset(+query.offset);
    }

    const ids = (await qb.getResult()).map((a) => a.id);
    const articles = await this.articleRepository.find({ id: { $in: ids } }, { populate: ['author'] });
    return { articles: articles.map((a) => a.toJSON(user!)), articlesCount };
  }

  async findFeed(userId: number, query: Record<string, string>): Promise<IArticlesRO> {
    const user = userId
      ? await this.userRepository.findOne(userId, { populate: ['followers', 'favorites'] })
      : undefined;
    const res = await this.articleRepository.findAndCount(
      { author: { followers: userId } },
      {
        populate: ['author'],
        orderBy: { createdAt: QueryOrder.DESC },
        limit: +query.limit,
        offset: +query.offset,
      },
    );

    return { articles: res[0].map((a) => a.toJSON(user!)), articlesCount: res[1] };
  }

  async findOne(userId: number, where: Partial<Article>): Promise<IArticleRO> {
    const user = userId
      ? await this.userRepository.findOneOrFail(userId, { populate: ['followers', 'favorites'] })
      : undefined;
    const article = await this.articleRepository.findOne(where, { populate: ['author', 'coAuthors'] });
    return { article: article && article.toJSON(user) } as IArticleRO;
  }

  async addComment(userId: number, slug: string, dto: CreateCommentDto) {
    const article = await this.articleRepository.findOneOrFail({ slug }, { populate: ['author'] });
    const author = await this.userRepository.findOneOrFail(userId);
    const comment = new Comment(author, article, dto.body);
    await this.em.persistAndFlush(comment);

    return { comment, article: article.toJSON(author) };
  }

  async deleteComment(userId: number, slug: string, id: number): Promise<IArticleRO> {
    const article = await this.articleRepository.findOneOrFail({ slug }, { populate: ['author'] });
    const user = await this.userRepository.findOneOrFail(userId);
    const comment = this.commentRepository.getReference(id);

    if (article.comments.contains(comment)) {
      article.comments.remove(comment);
      await this.em.removeAndFlush(comment);
    }

    return { article: article.toJSON(user) };
  }

  async favorite(id: number, slug: string): Promise<IArticleRO> {
    const article = await this.articleRepository.findOneOrFail({ slug }, { populate: ['author'] });
    const user = await this.userRepository.findOneOrFail(id, { populate: ['favorites', 'followers'] });

    if (!user.favorites.contains(article)) {
      user.favorites.add(article);
      article.favoritesCount++;
    }

    await this.em.flush();
    return { article: article.toJSON(user) };
  }

  async unFavorite(id: number, slug: string): Promise<IArticleRO> {
    const article = await this.articleRepository.findOneOrFail({ slug }, { populate: ['author'] });
    const user = await this.userRepository.findOneOrFail(id, { populate: ['followers', 'favorites'] });

    if (user.favorites.contains(article)) {
      user.favorites.remove(article);
      article.favoritesCount--;
    }

    await this.em.flush();
    return { article: article.toJSON(user) };
  }

  async findComments(slug: string): Promise<ICommentsRO> {
    const article = await this.articleRepository.findOne({ slug }, { populate: ['comments'] });
    return { comments: article!.comments.getItems() };
  }

  async create(userId: number, dto: CreateArticleDto) {
    const user = await this.userRepository.findOne(
      { id: userId },
      { populate: ['followers', 'favorites', 'articles'] },
    );
    const article = new Article(user!, dto.title, dto.description, dto.body);
    article.tagList.push(...(dto.tagList || []));

    // attach co-authors (optional)
    const rawIds = Array.isArray(dto.coAuthorIds) ? dto.coAuthorIds : [];
    const normalizedIds = [...new Set(rawIds.filter((id) => typeof id === 'number' && id > 0 && id !== userId))];

    if (normalizedIds.length > 0) {
      const coAuthors = await this.userRepository.find({ id: { $in: normalizedIds } });
      if (coAuthors.length > 0) {
        coAuthors.forEach((u) => article.coAuthors.add(u));
      }
    }

    user?.articles.add(article);
    await this.em.persistAndFlush(article);

    // ensure coAuthors included in serializer output
    await this.em.populate(article, ['author', 'coAuthors']);

    return { article: article.toJSON(user!) };
  }

  async update(userId: number, slug: string, dto: UpdateArticleDto): Promise<IArticleRO> {
    const user = await this.userRepository.findOne(
      { id: userId },
      { populate: ['followers', 'favorites', 'articles'] },
    );

    const article = await this.articleRepository.findOneOrFail(
      { slug },
      { populate: ['author', 'coAuthors'] },
    );

    // authorization: only author or co-author can update
    const isAuthor = article.author.id === userId;
    const isCoAuthor = article.coAuthors.getItems().some((u) => u.id === userId);
    if (!isAuthor && !isCoAuthor) {
      throw new HttpException(
        { errors: { authorization: 'Not allowed to update this article' } },
        HttpStatus.FORBIDDEN,
      );
    }

    // optimistic concurrency / lock ownership
    try {
      await this.lockOwnership.checkOwnership(slug, userId, dto.lockVersion);
    } catch (error) {
      if (error instanceof LockError) {
        throw new HttpException(error.toHttpExceptionBody(), error.statusCode);
      }
      throw error;
    }

    // apply field updates (excluding coAuthorIds and lockVersion)
    const { coAuthorIds, ...rest } = dto as UpdateArticleDto;
    wrap(article).assign(rest);

    // update co-authors if provided
    if (Array.isArray(coAuthorIds)) {
      const normalizedIds = [...new Set(
        coAuthorIds.filter((id: number) => typeof id === 'number' && id > 0 && id !== article.author.id),
      )];

      const coAuthors = normalizedIds.length > 0 ? await this.userRepository.find({ id: { $in: normalizedIds } }) : [];
      article.coAuthors.removeAll();
      if (coAuthors.length > 0) {
        coAuthors.forEach((u) => article.coAuthors.add(u));
      }
    }

    await this.em.flush();
    await this.em.populate(article, ['author', 'coAuthors']);

    return { article: article.toJSON(user!) };
  }

  async delete(slug: string) {
    return this.articleRepository.nativeDelete({ slug });
  }
}
