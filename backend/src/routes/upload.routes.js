const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/upload.controller');
const { protect } = require('../middleware/auth.middleware');
const { uploadImage, uploadVideo, uploadAudio, uploadFile } = require('../config/cloudinary');

router.use(protect);

router.post('/image', uploadImage.single('file'), uploadController.uploadImage);
router.post('/video', uploadVideo.single('file'), uploadController.uploadVideo);
router.post('/audio', uploadAudio.single('file'), uploadController.uploadAudio);
router.post('/file', uploadFile.single('file'), uploadController.uploadFile);
router.delete('/:publicId', uploadController.deleteFile);

module.exports = router;
