const { cloudinary } = require('../config/cloudinary');

// @POST /api/upload/image
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    res.json({
      success: true,
      data: {
        url: req.file.path,
        publicId: req.file.filename,
        type: 'image',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Image upload failed.' });
  }
};

// @POST /api/upload/video
exports.uploadVideo = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    res.json({
      success: true,
      data: {
        url: req.file.path,
        publicId: req.file.filename,
        type: 'video',
        format: req.file.format,
        duration: req.file.duration,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Video upload failed.' });
  }
};

// @POST /api/upload/audio
exports.uploadAudio = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    res.json({
      success: true,
      data: {
        url: req.file.path,
        publicId: req.file.filename,
        type: 'audio',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Audio upload failed.' });
  }
};

// @POST /api/upload/file
exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    res.json({
      success: true,
      data: {
        url: req.file.path,
        publicId: req.file.filename,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        type: 'file',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'File upload failed.' });
  }
};

// @DELETE /api/upload/:publicId
exports.deleteFile = async (req, res) => {
  try {
    const { publicId } = req.params;
    const { resourceType = 'image' } = req.query;

    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    res.json({ success: true, message: 'File deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete file.' });
  }
};
