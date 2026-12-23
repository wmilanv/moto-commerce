export interface RedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  tls?: Record<string, never>;
  maxRetriesPerRequest: null;
}

export function isBullMqEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ENABLE_BULLMQ === 'false') {
    return false;
  }
  if (env.ENABLE_BULLMQ === 'true') {
    return true;
  }
  const hasRedisConfig = Boolean(env.REDIS_URL?.trim() || env.REDIS_HOST?.trim());
  if (env.NODE_ENV === 'production' && !hasRedisConfig) {
    return false;
  }
  return true;
}

export function buildRedisConnectionOptions(
  env: NodeJS.ProcessEnv = process.env,
): RedisConnectionOptions {
  const redisUrl = env.REDIS_URL?.trim();
  if (redisUrl) {
    const parsed = new URL(redisUrl);
    const isTls = parsed.protocol === 'rediss:';
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 6379,
      ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
      ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
      ...(isTls ? { tls: {} } : {}),
      maxRetriesPerRequest: null,
    };
  }

  return {
    host: env.REDIS_HOST || 'localhost',
    port: Number(env.REDIS_PORT || 6379),
    ...(env.REDIS_PASSWORD ? { password: env.REDIS_PASSWORD } : {}),
    maxRetriesPerRequest: null,
  };
}
