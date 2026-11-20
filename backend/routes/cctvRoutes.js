const express = require('express');
const multer = require('multer');
const path = require('path');
const cctvController = require('../controllers/cctvController');

const router = express.Router();

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowed = ['.mp4', '.avi', '.mkv', '.mov'];
    if (allowed.includes(ext) || file.mimetype?.startsWith('video/')) {
      return cb(null, true);
    }
    return cb(new Error('Unsupported CCTV video format. Allowed: .mp4, .avi, .mkv, .mov'));
  },
});

const uploadFrame = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// Multi-Camera Management (2-Camera per Pen / 4-Camera Multi-Pen)
router.get('/cameras', cctvController.getCameras);
router.put('/cameras/:cameraId', cctvController.updateCamera);

// Dual Input Pipeline (Recorded CCTV Upload + Live RTSP/RPi/Webcam)
router.post('/upload-video', uploadVideo.single('video'), cctvController.uploadCctvVideo);
router.post('/analyze-frame', uploadFrame.single('image'), cctvController.analyzeFrame);
router.post('/live/start', cctvController.startLiveStream);
router.post('/live/stop', cctvController.stopLiveStream);
router.get('/live/tick/:cameraId', cctvController.tickLiveStream);
router.get('/live/mjpeg/:cameraId', cctvController.proxyMjpegStream);

// Immediate Persistence-Thresholded Alerts & Real-Time SSE Stream
router.get('/alerts', cctvController.getCctvAlerts);
router.get('/alerts/stream', cctvController.streamAlertEvents);
router.post('/alerts/:alertId/validate', cctvController.validateCctvAlert);

// Multi-Channel Webhook / Telegram / Email Push Settings & Test Dispatch
router.get('/alerts/settings', cctvController.getAlertSettings);
router.put('/alerts/settings', cctvController.updateAlertSettings);
router.post('/alerts/test-dispatch', cctvController.testWebhookDispatch);

module.exports = router;
