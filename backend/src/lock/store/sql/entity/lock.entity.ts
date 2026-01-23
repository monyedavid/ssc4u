import { Entity, PrimaryKey, Property } from '@mikro-orm/core';
import { ILockEntity } from '@/lock/core/interfaces';

// Lock entity - stores lock mechanism specific data
@Entity({ tableName: 'locks' })
export class LockEntity implements ILockEntity {
  @PrimaryKey({ type: 'string' })
  key!: string;

  @Property({ fieldName: 'owner', type: 'number', nullable: true })
  owner: number | null = null;

  @Property({ fieldName: 'user', type: 'number', nullable: true })
  user: number | null = null;

  @Property({ fieldName: 'user_name', length: 255, nullable: true })
  userName: string | null = null;

  @Property({ fieldName: 'version', type: 'number', default: 0 })
  version = 0;

  @Property({ fieldName: 'acquired_at', type: 'date', nullable: true })
  acquiredAt: Date | null = null;

  @Property({ fieldName: 'expires_at', type: 'date', nullable: true })
  expiresAt: Date | null = null;

  @Property({ fieldName: 'lease_ms', type: 'number', nullable: true })
  leaseMs: number | null = null;

  @Property({ fieldName: 'created_at', type: 'date' })
  createdAt = new Date();

  @Property({ fieldName: 'updated_at', type: 'date', onUpdate: () => new Date() })
  updatedAt = new Date();
}
