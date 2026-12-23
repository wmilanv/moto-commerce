import {
  buildRedisConnectionOptions,
  isBullMqEnabled,
} from './redis-config';

describe('redis-config', () => {
  it('debe habilitar TLS automaticamente para URLs rediss:// (Upstash / Render)', () => {
    const options = buildRedisConnectionOptions({
      REDIS_URL: 'rediss://default:my_secret_pass@us1-example.upstash.io:6380',
    });

    expect(options).toEqual({
      host: 'us1-example.upstash.io',
      port: 6380,
      username: 'default',
      password: 'my_secret_pass',
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('debe parsear URLs redis:// sin TLS', () => {
    const options = buildRedisConnectionOptions({
      REDIS_URL: 'redis://:pass123@cache.internal:6379',
    });

    expect(options).toEqual({
      host: 'cache.internal',
      port: 6379,
      password: 'pass123',
      maxRetriesPerRequest: null,
    });
  });

  it('debe desactivar BullMQ cuando ENABLE_BULLMQ=false o falta Redis en produccion', () => {
    expect(isBullMqEnabled({ ENABLE_BULLMQ: 'false' })).toBe(false);
    expect(isBullMqEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(
      isBullMqEnabled({
        NODE_ENV: 'production',
        REDIS_URL: 'rediss://default:secret@example.upstash.io:6379',
      }),
    ).toBe(true);
  });
});
