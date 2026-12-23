const { isObjectIdOrHexString } = require('mongoose');
const Chat = require('../models/Chat');

/**
 * Whether the user belongs to the chat.
 * Socket payloads are not covered by express-mongo-sanitize, so anything that is not an
 * ObjectId (for example `{ $ne: null }`) is refused before it reaches a query.
 */
const isChatMember = async (chatId, userId) => {
  if (!isObjectIdOrHexString(chatId)) return false;
  return Boolean(await Chat.exists({ _id: chatId, 'participants.user': userId }));
};

module.exports = { isChatMember, isId: isObjectIdOrHexString };
