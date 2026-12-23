process.env.JWT_ACCESS_SECRET = 'test-access';
process.env.JWT_REFRESH_SECRET = 'test-refresh';
process.env.REDIS_URL = 'redis://127.0.0.1:1'; // nothing listens here

const { test, beforeEach, before, mock } = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');

const User = require('../src/models/User');
const { connectRedis, getRedis } = require('../src/config/redis');
const { generateTokens } = require('../src/utils/jwt.utils');
const auth = require('../src/controllers/auth.controller');

const ID = 'a'.repeat(24);

const call = async (handler, req) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie() {},
    clearCookie() {},
  };
  await handler({ body: {}, cookies: {}, ...req }, res);
  return res;
};

before(async () => {
  for (const name of ['warn', 'error', 'log']) mock.method(console, name, () => {});
  await connectRedis();
});

beforeEach(() => getRedis().del(`refresh:${ID}`));

test('without Redis the memory store is really used', async () => {
  await getRedis().setex('key', 1, 'value');
  assert.equal(await getRedis().get('key'), 'value');
});

test('a refresh token stops working after logout', async () => {
  mock.method(User, 'findById', () => ({ select: async () => ({ _id: ID, toPublicJSON: () => ({}) }) }));
  const { refreshToken } = generateTokens(ID);
  await getRedis().setex(`refresh:${ID}`, 60, refreshToken);
  assert.equal((await call(auth.refreshToken, { cookies: { refreshToken } })).statusCode, 200);

  await call(auth.logout, { user: { _id: ID } });
  assert.equal((await call(auth.refreshToken, { cookies: { refreshToken } })).statusCode, 401);
});

test('a reset code is checked only for the account it was sent to', async () => {
  const find = mock.method(User, 'findOne', async () => null);
  assert.equal((await call(auth.resetPassword, { body: { otp: '123456', password: 'new-password' } })).statusCode, 400);
  assert.equal(find.mock.callCount(), 0);

  await call(auth.resetPassword, { body: { email: 'Me@Example.com', otp: '123456', password: 'new-password' } });
  assert.equal(find.mock.calls[0].arguments[0].email, 'me@example.com');
});

test('the reply does not reveal whether the account exists, and the code is emailed', async () => {
  const sendMail = mock.fn(async () => ({ messageId: '1' }));
  mock.method(nodemailer, 'createTransport', () => ({ sendMail }));

  mock.method(User, 'findOne', async () => null);
  const unknown = await call(auth.forgotPassword, { body: { email: 'no@example.com' } });
  mock.method(User, 'findOne', async () => ({ email: 'me@example.com', publicName: 'Me', save: async () => {} }));
  const known = await call(auth.forgotPassword, { body: { email: 'me@example.com' } });

  assert.deepEqual(known.body, unknown.body);
  assert.equal(sendMail.mock.callCount(), 1);
  assert.match(sendMail.mock.calls[0].arguments[0].html, /\d{6}/);
});
