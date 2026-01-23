import { Migration } from '@mikro-orm/migrations';

export class AddLocks extends Migration {
  async up(): Promise<void> {
    this.addSql(
      'create table `locks` (`key` varchar(255) not null, `owner` int unsigned null, `user` int unsigned null, `user_name` varchar(255) null, `version` int not null default 0, `acquired_at` datetime null, `expires_at` datetime null, `lease_ms` int null, `created_at` datetime not null, `updated_at` datetime not null, primary key (`key`)) default character set utf8mb4 engine = InnoDB;',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists `locks`;');
  }
}
