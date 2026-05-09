const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');
const { uploadAvatar } = require('../config/cloudinary');

router.use(protect); // All user routes require auth

router.get('/search', userController.searchUsers);
router.get('/:id', userController.getUserProfile);
router.put('/profile', userController.updateProfile);
router.put('/avatar', uploadAvatar.single('avatar'), userController.updateAvatar);
router.put('/privacy', userController.updatePrivacy);
router.put('/theme', userController.updateTheme);
router.post('/block/:userId', userController.blockUser);

module.exports = router;
