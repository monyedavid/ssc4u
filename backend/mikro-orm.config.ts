import { LoadStrategy } from '@mikro-orm/core';
import { defineConfig } from '@mikro-orm/mysql';
import { SqlHighlighter } from '@mikro-orm/sql-highlighter';
import { TsMorphMetadataProvider } from '@mikro-orm/reflection';
import { Migrator } from '@mikro-orm/migrations';
import { EntityGenerator } from '@mikro-orm/entity-generator';
import { SeedManager } from '@mikro-orm/seeder';
import { join } from 'path';
import { User } from '@/user/user.entity';
import { Tag } from '@/tag/tag.entity';
import { Article } from '@/article/article.entity';
import { Comment } from '@/article/comment.entity';
import { InitialMigration } from '@/migrations/InitialMigration';
import { AddArticleCoAuthors } from '@/migrations/AddArticleCoAuthors';
import { AddLocks } from '@/migrations/AddLocks';
import { LockEntity } from '@/lock/store/sql/entity/lock.entity';

export default defineConfig({
  host: 'db',
  port: 3306,
  user: 'conduit',
  password: 'conduit',
  dbName: 'conduit',
  migrations: {
    migrationsList: [
      { name: 'InitialMigration', class: InitialMigration },
      { name: 'AddArticleCoAuthors', class: AddArticleCoAuthors },
      { name: 'AddLocks', class: AddLocks },
    ],
  },
  entities: [User, Tag, Article, Comment, LockEntity],
  discovery: { disableDynamicFileAccess: true },
  seeder: {
    pathTs: join(__dirname, 'src', 'seeders'),
  },
  debug: false,
  loadStrategy: LoadStrategy.JOINED,
  highlighter: new SqlHighlighter(),
  metadataProvider: TsMorphMetadataProvider,
  // @ts-expect-error nestjs adapter option
  registerRequestContext: false,
  allowGlobalContext: true,
  extensions: [Migrator, EntityGenerator, SeedManager],
});
