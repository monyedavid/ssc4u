import axios, { AxiosInstance } from 'axios';
import { Err, Ok, Result } from '@hqoss/monads';
import { LOCK_LONGPOLL_CONFIG } from '../../config/lock.config';
import { type LockStatusT, type LockLostReasonT } from '../../constants';
import type { LockError } from '../../types/lockError';
import { toLockError } from './lockError';

export type LockResponse = {
  status: LockStatusT;
  slug: string;
  authorId?: number;
  userId?: number;
  userName?: string;
  version?: number;
  leaseMsRemaining?: number;
  reason?: LockLostReasonT;
};

export class LockApiClient {
  private http: AxiosInstance;
  private baseUrl: string;

  constructor(http: AxiosInstance = axios, baseUrl: string = '') {
    this.http = http;
    this.baseUrl = baseUrl;
  }

  private url(path: string): string {
    if (!this.baseUrl) return path;
    const base = this.baseUrl.endsWith('/') ? this.baseUrl.slice(0, -1) : this.baseUrl;
    return `${base}/${path}`;
  }

  async acquire(slug: string): Promise<Result<LockResponse, LockError>> {
    try {
      const { data } = await this.http.post(this.url('articles/lock/acquire'), { slug });
      return Ok(data as LockResponse);
    } catch (error) {
      return Err(toLockError(error));
    }
  }

  async force(slug: string): Promise<Result<LockResponse, LockError>> {
    try {
      const { data } = await this.http.post(this.url('articles/lock/force'), { slug });
      return Ok(data as LockResponse);
    } catch (error) {
      return Err(toLockError(error));
    }
  }

  async renew(slug: string, version: number): Promise<Result<LockResponse, LockError>> {
    try {
      const { data } = await this.http.post(this.url('articles/lock/renew'), { slug, version });
      return Ok(data as LockResponse);
    } catch (error) {
      return Err(toLockError(error));
    }
  }

  async release(slug: string, version: number): Promise<Result<LockResponse, LockError>> {
    try {
      const { data } = await this.http.post(this.url('articles/lock/release'), { slug, version });
      return Ok(data as LockResponse);
    } catch (error) {
      return Err(toLockError(error));
    }
  }

  async getState(slug: string, version: number | null): Promise<Result<LockResponse, LockError>> {
    try {
      const params: Record<string, string | number> = { slug };
      if (version !== null) {
        params.version = version;
      }
      const { data } = await this.http.get(this.url('articles/lock/state'), {
        params,
        timeout: LOCK_LONGPOLL_CONFIG.TIMEOUT_MS,
      });
      return Ok(data as LockResponse);
    } catch (error) {
      return Err(toLockError(error));
    }
  }
}
