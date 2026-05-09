const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Storage for images
const imageStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'messenger/images',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    transformation: [{ width: 1920, height: 1080, crop: 'limit', quality: 'auto' }],
  },
});

// Storage for avatars
const avatarStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'messenger/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto' }],
  },
});

// Storage for files (raw)
const fileStorage = new CloudinaryStorage({
  cloudinary,
  params: (req, file) => ({
    folder: 'messenger/files',
    resource_type: 'raw',
    public_id: `${Date.now()}-${file.originalname}`,
  }),
});

// Storage for videos
const videoStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'messenger/videos',
    resource_type: 'video',
    allowed_formats: ['mp4', 'mov', 'avi', 'mkv', 'webm'],
  },
});

// Storage for audio/voice
const audioStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'messenger/audio',
    resource_type: 'video', // Cloudinary uses 'video' for audio too
    allowed_formats: ['mp3', 'wav', 'ogg', 'webm', 'm4a'],
  },
});

const limits = { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 100 * 1024 * 1024 };

module.exports = {
  cloudinary,
  uploadImage: multer({ storage: imageStorage, limits }),
  uploadAvatar: multer({ storage: avatarStorage, limits: { fileSize: 5 * 1024 * 1024 } }),
  uploadFile: multer({ storage: fileStorage, limits }),
  uploadVideo: multer({ storage: videoStorage, limits }),
  uploadAudio: multer({ storage: audioStorage, limits: { fileSize: 25 * 1024 * 1024 } }),
};
