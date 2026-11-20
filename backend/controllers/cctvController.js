const axios = require('axios');
const FormData = require('form-data');
const { ensureAiServiceRunning } = require('../services/aiServiceManager');
const { sendEmail } = require('../config/email');
const surveillanceStore = require('../services/surveillanceStore');

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8000';

// ── Real-Time SSE Clients & Multi-Channel Alert Log ──────────────────────────
const sseClients = new Set();
const notificationLog = [];

const alertChannelSettings = {
  webhookUrl: process.env.CCTV_ALERT_WEBHOOK_URL || '',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  smsWebhookUrl: process.env.SMS_WEBHOOK_URL || '',
  notificationEmail: process.env.ALERT_NOTIFICATION_EMAIL || '',
  audibleAlarmEnabled: true,
  defaultPersistenceFrames: 15,
  defaultConfidenceThreshold: 0.75,
  perPigCooldownSeconds: 300,
};

function broadcastSseEvent(eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function dispatchExternalAlertChannels(alert) {
  const channels = [];
  const headline = `Pigify ASF Alert [${alert.alert_id}]`;
  const summaryText =
    `${headline}\n` +
    `Time: ${alert.timestamp}\n` +
    `Camera/Pen: ${alert.camera_name} (${alert.pen_id} - ${alert.zone})\n` +
    `Tracking ID: ${alert.pig_id}\n` +
    `Symptom: ${alert.symptom}\n` +
    `Erythema: ${alert.erythema_pct}% | Confidence: ${Math.round((alert.confidence || 0) * 100)}%\n` +
    `Persistence: ${alert.persistence_frames}/${alert.persistence_required} continuous frames`;

  // 1. Generic Webhook / SMS Gateway Webhook
  const webhookTargets = [
    alertChannelSettings.webhookUrl && { name: 'webhook', url: alertChannelSettings.webhookUrl },
    alertChannelSettings.smsWebhookUrl && { name: 'sms_webhook', url: alertChannelSettings.smsWebhookUrl },
  ].filter(Boolean);

  for (const target of webhookTargets) {
    try {
      await axios.post(
        target.url,
        {
          event: 'ASF_SUSPECT_DETECTED',
          text: summaryText,
          content: summaryText,
          alert: {
            alert_id: alert.alert_id,
            timestamp: alert.timestamp,
            camera_id: alert.camera_id,
            camera_name: alert.camera_name,
            pen_id: alert.pen_id,
            zone: alert.zone,
            pig_id: alert.pig_id,
            symptom: alert.symptom,
            erythema_pct: alert.erythema_pct,
            confidence: alert.confidence,
            zoom_roi_snapshot: alert.zoom_roi_snapshot,
          },
        },
        { timeout: 6000 }
      );
      channels.push({ channel: target.name, status: 'sent', at: new Date().toISOString() });
    } catch (err) {
      channels.push({ channel: target.name, status: 'failed', error: err.message });
    }
  }

  // 2. Telegram Bot Notification
  if (alertChannelSettings.telegramBotToken && alertChannelSettings.telegramChatId) {
    try {
      const tgUrl = `https://api.telegram.org/bot${alertChannelSettings.telegramBotToken}/sendMessage`;
      await axios.post(
        tgUrl,
        {
          chat_id: alertChannelSettings.telegramChatId,
          text: summaryText,
        },
        { timeout: 6000 }
      );
      channels.push({ channel: 'telegram', status: 'sent', at: new Date().toISOString() });
    } catch (err) {
      channels.push({ channel: 'telegram', status: 'failed', error: err.message });
    }
  }

  // 3. Email Notification (via Nodemailer SMTP if configured)
  if (alertChannelSettings.notificationEmail && process.env.SMTP_HOST) {
    try {
      const emailRes = await sendEmail({
        email: alertChannelSettings.notificationEmail,
        subject: `[URGENT] ${headline} — ${alert.pig_id} (${alert.pen_id})`,
        message: summaryText,
        html: `<h2>${headline}</h2><pre>${summaryText}</pre>`,
      });
      channels.push({
        channel: 'email',
        status: emailRes?.success ? 'sent' : 'failed',
        error: emailRes?.error,
        at: new Date().toISOString(),
      });
    } catch (err) {
      channels.push({ channel: 'email', status: 'failed', error: err.message });
    }
  }

  // Always record in-app + SSE dispatch trace
  channels.unshift({
    channel: 'in_app_sse',
    status: 'dispatched',
    subscribers: sseClients.size,
    at: new Date().toISOString(),
  });

  const entry = {
    alert_id: alert.alert_id,
    pig_id: alert.pig_id,
    camera_id: alert.camera_id,
    symptom: alert.symptom,
    preview_message: summaryText,
    channels,
    created_at: new Date().toISOString(),
  };
  notificationLog.unshift(entry);
  if (notificationLog.length > 60) notificationLog.length = 60;

  return entry;
}

async function handleTriggeredAlerts(triggeredAlerts) {
  if (!Array.isArray(triggeredAlerts) || triggeredAlerts.length === 0) return;
  for (const alert of triggeredAlerts) {
    const dispatchEntry = await dispatchExternalAlertChannels(alert);
    alert.dispatch_summary = dispatchEntry;
    const syncRes = surveillanceStore.recordCctvDetectionFlag({
      cameraId: alert.camera_id,
      pigId: alert.pig_id,
      symptom: alert.symptom,
      confidence: alert.confidence,
      decision: 'flagged',
    });
    broadcastSseEvent('asf_alert', alert);
    broadcastSseEvent('inventory_updated', syncRes);
  }
}

async function ensurePythonReady() {
  const ready = await ensureAiServiceRunning({ timeoutMs: 25000 });
  if (!ready) {
    const err = new Error('Python CV/Tracking microservice is unavailable on port 8000.');
    err.statusCode = 503;
    throw err;
  }
}

exports.getCameras = async (req, res) => {
  try {
    await ensurePythonReady();
    const { data } = await axios.get(`${PYTHON_SERVICE_URL}/cctv/cameras`, { timeout: 10000 });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

exports.updateCamera = async (req, res) => {
  try {
    await ensurePythonReady();
    const { cameraId } = req.params;
    const { data } = await axios.put(
      `${PYTHON_SERVICE_URL}/cctv/cameras/${encodeURIComponent(cameraId)}`,
      req.body || {},
      { timeout: 10000 }
    );
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.uploadCctvVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No CCTV video file (.mp4/.avi/.mkv) provided.' });
    }
    await ensurePythonReady();

    const form = new FormData();
    form.append('file', req.file.buffer, {
      filename: req.file.originalname || 'cctv_footage.mp4',
      contentType: req.file.mimetype || 'video/mp4',
    });
    form.append('camera_id', req.body?.camera_id || 'CAM-02');
    form.append('persistence_threshold', String(req.body?.persistence_threshold || alertChannelSettings.defaultPersistenceFrames));
    form.append('confidence_threshold', String(req.body?.confidence_threshold || alertChannelSettings.defaultConfidenceThreshold));

    const { data } = await axios.post(`${PYTHON_SERVICE_URL}/cctv/analyze-video`, form, {
      headers: form.getHeaders(),
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      timeout: 120000,
    });

    await handleTriggeredAlerts(data?.triggered_alerts);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.analyzeFrame = async (req, res) => {
  try {
    await ensurePythonReady();
    const form = new FormData();
    if (req.file) {
      form.append('file', req.file.buffer, {
        filename: req.file.originalname || 'frame.jpg',
        contentType: req.file.mimetype || 'image/jpeg',
      });
    }
    form.append('camera_id', req.body?.camera_id || 'CAM-02');
    form.append('persistence_threshold', String(req.body?.persistence_threshold || alertChannelSettings.defaultPersistenceFrames));
    form.append('confidence_threshold', String(req.body?.confidence_threshold || alertChannelSettings.defaultConfidenceThreshold));
    if (req.body?.simulate_erythema !== undefined) {
      form.append('simulate_erythema', String(req.body.simulate_erythema));
    }

    const { data } = await axios.post(`${PYTHON_SERVICE_URL}/cctv/analyze-frame`, form, {
      headers: form.getHeaders(),
      timeout: 30000,
    });

    await handleTriggeredAlerts(data?.triggered_alerts);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.startLiveStream = async (req, res) => {
  try {
    await ensurePythonReady();
    const form = new FormData();
    form.append('camera_id', req.body?.camera_id || 'CAM-02');
    if (req.body?.stream_url) form.append('stream_url', req.body.stream_url);
    form.append('persistence_threshold', String(req.body?.persistence_threshold || alertChannelSettings.defaultPersistenceFrames));

    const { data } = await axios.post(`${PYTHON_SERVICE_URL}/cctv/live/start`, form, {
      headers: form.getHeaders(),
      timeout: 15000,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.stopLiveStream = async (req, res) => {
  try {
    await ensurePythonReady();
    const form = new FormData();
    form.append('camera_id', req.body?.camera_id || 'CAM-02');
    const { data } = await axios.post(`${PYTHON_SERVICE_URL}/cctv/live/stop`, form, {
      headers: form.getHeaders(),
      timeout: 15000,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.tickLiveStream = async (req, res) => {
  try {
    await ensurePythonReady();
    const { cameraId } = req.params;
    const { persistence_threshold = 15, confidence_threshold = 0.75 } = req.query;
    const { data } = await axios.get(`${PYTHON_SERVICE_URL}/cctv/live/tick/${encodeURIComponent(cameraId)}`, {
      params: { persistence_threshold, confidence_threshold },
      timeout: 20000,
    });

    await handleTriggeredAlerts(data?.triggered_alerts);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.proxyMjpegStream = async (req, res) => {
  try {
    await ensurePythonReady();
    const { cameraId } = req.params;
    const response = await axios.get(`${PYTHON_SERVICE_URL}/cctv/live/mjpeg/${encodeURIComponent(cameraId)}`, {
      responseType: 'stream',
      params: req.query,
    });
    res.setHeader('Content-Type', response.headers['content-type'] || 'multipart/x-mixed-replace; boundary=frame');
    response.data.pipe(res);
    req.on('close', () => {
      try {
        response.data.destroy();
      } catch {}
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getCctvAlerts = async (req, res) => {
  try {
    await ensurePythonReady();
    const { data } = await axios.get(`${PYTHON_SERVICE_URL}/cctv/alerts`, {
      params: req.query,
      timeout: 10000,
    });
    return res.json({
      ...data,
      dispatch_log: notificationLog.slice(0, 20),
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

exports.streamAlertEvents = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, connectedAt: new Date().toISOString() })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
};

exports.validateCctvAlert = async (req, res) => {
  try {
    await ensurePythonReady();
    const { alertId } = req.params;
    const { data } = await axios.post(
      `${PYTHON_SERVICE_URL}/cctv/alerts/${encodeURIComponent(alertId)}/validate`,
      req.body || {},
      { timeout: 10000 }
    );
    if (data?.alert) {
      const decision =
        req.body?.decision === 'confirmed_case' || data.alert.validation_status === 'confirmed_case'
          ? 'confirmed_case'
          : req.body?.decision === 'false_alarm' || data.alert.validation_status === 'false_alarm'
            ? 'false_alarm'
            : null;
      if (decision) {
        const syncRes = surveillanceStore.recordCctvDetectionFlag({
          cameraId: data.alert.camera_id,
          pigId: data.alert.pig_id,
          symptom: data.alert.symptom,
          confidence: data.alert.confidence,
          decision,
        });
        broadcastSseEvent('inventory_updated', syncRes);
      }
      broadcastSseEvent('alert_validated', data.alert);
    }
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || err.response?.status || 500).json({
      success: false,
      message: err.response?.data?.detail || err.message,
    });
  }
};

exports.getAlertSettings = (req, res) => {
  res.json({
    success: true,
    settings: {
      ...alertChannelSettings,
      telegramBotTokenConfigured: Boolean(alertChannelSettings.telegramBotToken),
      telegramBotToken: alertChannelSettings.telegramBotToken ? '••••••configured' : '',
    },
    dispatch_log: notificationLog.slice(0, 20),
  });
};

exports.updateAlertSettings = (req, res) => {
  const body = req.body || {};
  if (typeof body.webhookUrl === 'string') alertChannelSettings.webhookUrl = body.webhookUrl.trim();
  if (typeof body.smsWebhookUrl === 'string') alertChannelSettings.smsWebhookUrl = body.smsWebhookUrl.trim();
  if (typeof body.telegramBotToken === 'string' && !body.telegramBotToken.startsWith('••••')) {
    alertChannelSettings.telegramBotToken = body.telegramBotToken.trim();
  }
  if (typeof body.telegramChatId === 'string') alertChannelSettings.telegramChatId = body.telegramChatId.trim();
  if (typeof body.notificationEmail === 'string') alertChannelSettings.notificationEmail = body.notificationEmail.trim();
  if (typeof body.audibleAlarmEnabled === 'boolean') alertChannelSettings.audibleAlarmEnabled = body.audibleAlarmEnabled;
  if (Number.isFinite(Number(body.defaultPersistenceFrames))) {
    alertChannelSettings.defaultPersistenceFrames = Math.max(1, Math.min(60, Number(body.defaultPersistenceFrames)));
  }

  return res.json({ success: true, settings: alertChannelSettings });
};

exports.testWebhookDispatch = async (req, res) => {
  const sampleAlert = {
    alert_id: `ASF-TEST-${Date.now().toString(36).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    camera_id: 'CAM-02',
    camera_name: 'Camera 2 — Feeder Eye-Level Close-Up',
    pen_id: 'Pen A',
    zone: 'Zone NW: Feeder Trough',
    pig_id: 'Pig #04',
    symptom: "Severe Ear/Skin Erythema ('Pula sa Baboy') - 89% Confidence",
    erythema_pct: 18.4,
    confidence: 0.89,
    persistence_frames: 15,
    persistence_required: 15,
  };
  const entry = await dispatchExternalAlertChannels(sampleAlert);
  broadcastSseEvent('asf_alert_test', { ...sampleAlert, dispatch_summary: entry });
  return res.json({ success: true, dispatch: entry });
};
