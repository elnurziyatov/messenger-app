const Redis = require('ioredis');

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      retryStrategy(times) {
        if (times > 3) return null; // Stop retrying after 3 attempts
        return Math.min(times * 200, 1000);
      },
      lazyConnect: true,
    });

    redisClient.on('connect', () => console.log('✅ Redis Connected'));
    redisClient.on('error', (err) => console.error('❌ Redis Error:', err.message));
    redisClient.on('close', () => console.warn('⚠️  Redis connection closed'));

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    console.warn('⚠️  Redis not available, using in-memory fallback');
    redisClient?.disconnect();
    redisClient = createMemoryStore();
    return redisClient;
  }
};

// In-memory fallback when Redis is unavailable
const createMemoryStore = () => {
  const store = new Map();
  return {
    get: async (key) => store.get(key) || null,
    set: async (key, value, ...args) => { store.set(key, value); return 'OK'; },
    setex: async (key, seconds, value) => { store.set(key, value); setTimeout(() => store.delete(key), seconds * 1000).unref(); return 'OK'; },
    del: async (key) => { store.delete(key); return 1; },
    exists: async (key) => store.has(key) ? 1 : 0,
    expire: async () => 1,
  };
};

const getRedis = () => redisClient;

module.exports = { connectRedis, getRedis };
