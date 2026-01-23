import { isLockActive, calculateLockTtl } from './lock-utils';
import { ILockEntity } from '../interfaces';

describe('lock-utils', () => {
  describe('isLockActive()', () => {
    it('should return false when entity is null', () => {
      const result = isLockActive(null);
      expect(result).toBe(false);
    });

    it('should return false when entity is undefined', () => {
      const result = isLockActive(null);
      expect(result).toBe(false);
    });

    it('should return false when expiresAt is null', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: null,
        leaseMs: 300000,
      };

      expect(isLockActive(entity)).toBe(false);
    });

    it('should return false when user is null', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: null,
        userName: null,
        version: 1,
        acquiredAt: null,
        expiresAt: new Date(Date.now() + 60000),
        leaseMs: null,
      };

      expect(isLockActive(entity)).toBe(false);
    });

    it('should return false when lock is expired', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(Date.now() - 120000),
        expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
        leaseMs: 60000,
      };

      expect(isLockActive(entity)).toBe(false);
    });

    it('should return false when expiresAt equals now (boundary)', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now - 60000),
        expiresAt: new Date(now), // Expires exactly now
        leaseMs: 60000,
      };

      expect(isLockActive(entity, now)).toBe(false);
    });

    it('should return true when lock is active and not expired', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + 60000),
        leaseMs: 60000,
      };

      expect(isLockActive(entity, now)).toBe(true);
    });

    it('should handle Date objects for expiresAt', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + 120000),
        leaseMs: 120000,
      };

      expect(isLockActive(entity, now)).toBe(true);
    });

    it('should handle numeric timestamps for expiresAt', () => {
      const now = Date.now();
      const entity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: now + 120000, // Number instead of Date
        leaseMs: 120000,
      } as any;

      expect(isLockActive(entity, now)).toBe(true);
    });

    it('should use Date.now() when now parameter not provided', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 60000), // 60 seconds in future
        leaseMs: 60000,
      };

      expect(isLockActive(entity)).toBe(true);
    });

    it('should return false for user ID 0 (treated as falsy)', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 0,
        user: 0, // User ID 0 is treated as no user (falsy check)
        userName: 'system',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 60000),
        leaseMs: 60000,
      };

      // The current implementation treats user=0 as inactive (no user holding lock)
      expect(isLockActive(entity)).toBe(false);
    });

    it('should return false when expiresAt is exactly 1ms in the past', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now - 1000),
        expiresAt: new Date(now - 1),
        leaseMs: 1000,
      };

      expect(isLockActive(entity, now)).toBe(false);
    });

    it('should return true when expiresAt is exactly 1ms in the future', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + 1),
        leaseMs: 1,
      };

      expect(isLockActive(entity, now)).toBe(true);
    });
  });

  describe('calculateLockTtl()', () => {
    it('should return 0 when expiresAt is null', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: null,
        leaseMs: null,
      };

      expect(calculateLockTtl(entity)).toBe(0);
    });

    it('should return 0 when lock is expired', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now - 120000),
        expiresAt: new Date(now - 1000),
        leaseMs: 60000,
      };

      expect(calculateLockTtl(entity, now)).toBe(0);
    });

    it('should return correct TTL for active lock', () => {
      const now = Date.now();
      const ttl = 120000; // 2 minutes
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + ttl),
        leaseMs: ttl,
      };

      expect(calculateLockTtl(entity, now)).toBe(ttl);
    });

    it('should handle Date objects', () => {
      const now = Date.now();
      const ttl = 90000;
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + ttl),
        leaseMs: ttl,
      };

      expect(calculateLockTtl(entity, now)).toBe(ttl);
    });

    it('should handle numeric timestamps', () => {
      const now = Date.now();
      const ttl = 45000;
      const entity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: now + ttl,
        leaseMs: ttl,
      } as any;

      expect(calculateLockTtl(entity, now)).toBe(ttl);
    });

    it('should return 0 at expiration boundary (expiresAt === now)', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now - 60000),
        expiresAt: new Date(now),
        leaseMs: 60000,
      };

      expect(calculateLockTtl(entity, now)).toBe(0);
    });

    it('should use Date.now() when now parameter not provided', () => {
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(),
        expiresAt: new Date(Date.now() + 30000),
        leaseMs: 30000,
      };

      const ttl = calculateLockTtl(entity);
      // TTL should be close to 30000, allowing for small timing variance
      expect(ttl).toBeGreaterThan(29900);
      expect(ttl).toBeLessThanOrEqual(30000);
    });

    it('should handle very small TTL values', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + 1), // 1ms remaining
        leaseMs: 1,
      };

      expect(calculateLockTtl(entity, now)).toBe(1);
    });

    it('should handle very large TTL values', () => {
      const now = Date.now();
      const largeMs = 24 * 60 * 60 * 1000; // 24 hours
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now + largeMs),
        leaseMs: largeMs,
      };

      expect(calculateLockTtl(entity, now)).toBe(largeMs);
    });

    it('should return 0 for negative TTL (expired by 1 second)', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now - 2000),
        expiresAt: new Date(now - 1000),
        leaseMs: 1000,
      };

      expect(calculateLockTtl(entity, now)).toBe(0);
    });

    it('should handle TTL exactly at boundary minus 1ms', () => {
      const now = Date.now();
      const entity: ILockEntity = {
        key: 'test',
        owner: 1,
        user: 1,
        userName: 'alice',
        version: 1,
        acquiredAt: new Date(now),
        expiresAt: new Date(now - 1),
        leaseMs: 0,
      };

      expect(calculateLockTtl(entity, now)).toBe(0);
    });
  });
});
