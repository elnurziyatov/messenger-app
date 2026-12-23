const { test, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const Chat = require('../src/models/Chat');
const Message = require('../src/models/Message');
const User = require('../src/models/User');
const { setupSocket } = require('../src/socket/socket.handler');

const ALICE = 'a'.repeat(24);
const MALLORY = 'b'.repeat(24);
const CHAT = 'c'.repeat(24);
const MESSAGE = 'd'.repeat(24);

let emitted;

/** Connects a fake socket for one user. Alice is the only member of CHAT. */
const connect = async (userId) => {
  let onConnection;
  const room = (name) => ({ emit: (event) => emitted.push([name, event]) });
  setupSocket({ use() {}, on: (_, handler) => { onConnection = handler; }, to: room });

  const socket = new EventEmitter();
  socket.emitLocal = socket.emit.bind(socket);
  socket.userId = userId;
  socket.user = { publicName: 'Someone' };
  socket.rooms = new Set();
  socket.join = (name) => socket.rooms.add(name);
  socket.to = room;
  socket.broadcast = { emit() {} };
  await onConnection(socket);
  return {
    rooms: socket.rooms,
    send: (event, payload) => Promise.all(socket.listeners(event).map((handler) => handler(payload))),
  };
};

beforeEach(() => {
  mock.restoreAll();
  emitted = [];
  mock.method(console, 'log', () => {});
  mock.method(User, 'findByIdAndUpdate', async () => {});
  mock.method(Chat, 'find', async () => []);
  mock.method(Chat, 'updateOne', async () => {});
  mock.method(Chat, 'exists', async (query) => query['participants.user'] === ALICE && query._id === CHAT);
});

test('a member can join the room of the chat', async () => {
  const alice = await connect(ALICE);
  await alice.send('chat:join', { chatId: CHAT });
  assert.ok(alice.rooms.has(`chat:${CHAT}`));
});

test('an outsider cannot join the room of a chat', async () => {
  const mallory = await connect(MALLORY);
  await mallory.send('chat:join', { chatId: CHAT });
  assert.ok(!mallory.rooms.has(`chat:${CHAT}`));
});

test('a query object instead of an id never reaches the database', async () => {
  const alice = await connect(ALICE);
  await alice.send('chat:join', { chatId: { $ne: null } });
  assert.equal(Chat.exists.mock.callCount(), 0);
  assert.equal([...alice.rooms].filter((name) => name.startsWith('chat:')).length, 0);
});

test('an outsider cannot send typing events to a chat', async () => {
  const mallory = await connect(MALLORY);
  await mallory.send('typing:start', { chatId: CHAT });
  assert.deepEqual(emitted, []);
});

test('an outsider cannot mark messages as seen', async () => {
  const update = mock.method(Message, 'updateMany', async () => {});
  const mallory = await connect(MALLORY);
  await mallory.send('messages:seen', { chatId: CHAT, messageIds: [MESSAGE] });
  assert.equal(update.mock.callCount(), 0);
});

test('only a member can react to a message', async () => {
  const message = { chat: CHAT, reactions: [], save: mock.fn(async () => {}) };
  mock.method(Message, 'findById', async () => message);

  const mallory = await connect(MALLORY);
  await mallory.send('message:react', { messageId: MESSAGE, emoji: '👍' });
  assert.equal(message.save.mock.callCount(), 0);

  const alice = await connect(ALICE);
  await alice.send('message:react', { messageId: MESSAGE, emoji: '👍' });
  assert.equal(message.save.mock.callCount(), 1);
  assert.deepEqual(emitted, [[`chat:${CHAT}`, 'message:reacted']]);
});
