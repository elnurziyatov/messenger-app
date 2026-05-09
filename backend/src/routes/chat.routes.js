const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chat.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/', chatController.getChats);
router.post('/private', chatController.createPrivateChat);
router.post('/group', chatController.createGroupChat);
router.get('/:chatId/messages', chatController.getMessages);
router.delete('/:chatId/messages/:messageId', chatController.deleteMessage);
router.put('/:chatId/messages/:messageId', chatController.editMessage);
router.post('/:chatId/messages/:messageId/react', chatController.reactToMessage);
router.put('/:chatId/mute', chatController.muteChat);
router.put('/:chatId/archive', chatController.archiveChat);
router.put('/:chatId/pin', chatController.pinChat);

module.exports = router;
