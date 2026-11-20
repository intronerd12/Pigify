import React, { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  BellRing,
  CheckCircle2,
  Film,
  Layers,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Square,
  UploadCloud,
  Video,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react'
import { API_BASE_URL } from '../../config/api'
import { ROLES, useRole } from '../../context/RoleContext'
import ZoomValidationModal from './ZoomValidationModal'
import './CctvSurveillanceHub.css'

const FALLBACK_CAMERAS = [
  {
    camera_id: 'CAM-01',
    name: 'Camera 1 — Overhead Wide-Angle',
    pen_id: 'Pen A',
    zone_label: 'Pen A: Full-Pen Coverage',
    role: 'overhead_tracking',
    mount_height_m: '2.5m – 3.0m Overhead',
    resolution: '1920x1080 / 2K @ 30FPS',
    purpose: 'Full-pen coverage, multi-pig ByteTrack ID persistence, posture & lethargy/isolation tracking',
    input_mode: 'live_stream',
    stream_url: 'rtsp://192.168.1.150:8554/penA_overhead',
    status: 'online',
    total_tracks: 0,
    active_alerts: 0,
  },
  {
    camera_id: 'CAM-02',
    name: 'Camera 2 — Feeder Eye-Level Close-Up',
    pen_id: 'Pen A',
    zone_label: 'Pen A: Feeder & Drinking Trough Zone',
    role: 'feeder_closeup',
    mount_height_m: '0.8m – 1.2m Eye-Level',
    resolution: '1920x1080 / 4K @ 30FPS',
    purpose: 'High-detail close-up of ears, snout & skin for Pula sa Baboy HSV/CIE-LAB redness validation',
    input_mode: 'live_stream',
    stream_url: 'http://192.168.1.150:8080/stream.mjpg',
    status: 'online',
    total_tracks: 0,
    active_alerts: 0,
  },
  {
    camera_id: 'CAM-03',
    name: 'Camera 3 — Pen B Overhead Wide-Angle',
    pen_id: 'Pen B',
    zone_label: 'Pen B: Grower Full-Pen Coverage',
    role: 'overhead_tracking',
    mount_height_m: '2.5m – 3.0m Overhead',
    resolution: '1920x1080 / 2K @ 30FPS',
    purpose: 'Pen B multi-pig tracking, isolation clustering, and corner huddle telemetry',
    input_mode: 'uploaded_video',
    stream_url: 'rtsp://192.168.1.151:8554/penB_overhead',
    status: 'standby',
    total_tracks: 0,
    active_alerts: 0,
  },
  {
    camera_id: 'CAM-04',
    name: 'Camera 4 — Pen B Feeder Close-Up',
    pen_id: 'Pen B',
    zone_label: 'Pen B: Feeder Trough Close-Up',
    role: 'feeder_closeup',
    mount_height_m: '0.8m – 1.2m Eye-Level',
    resolution: '1920x1080 / 4K @ 30FPS',
    purpose: 'Pen B ear/snout erythema close-up validation + MLX90614 thermal correlation',
    input_mode: 'live_stream',
    stream_url: 'http://192.168.1.151:8080/stream.mjpg',
    status: 'standby',
    total_tracks: 0,
    active_alerts: 0,
  },
]

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    ;[0, 0.18, 0.36].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = idx === 1 ? 980 : 820
      gain.gain.setValueAtTime(0.14, ctx.currentTime + offset)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.14)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ctx.currentTime + offset)
      osc.stop(ctx.currentTime + offset + 0.15)
    })
  } catch {
    // Ignore autoplay blocks gracefully
  }
}

/**
 * Multi-Camera CCTV Surveillance, ByteTrack Pig ID Tracking, Dual Live/Upload Input,
 * Real-Time SSE Alert Drawer & Zoom-In Redness Validation Hub.
 */
export default function CctvSurveillanceHub() {
  const { activeRole, assignedBarangay, roleMeta, setRoleMatrixOpen } = useRole()
  const [cameras, setCameras] = useState(FALLBACK_CAMERAS)
  const [selectedCameraId, setSelectedCameraId] = useState('CAM-02')
  const [layoutFilter, setLayoutFilter] = useState('all')
  const [persistenceThreshold, setPersistenceThreshold] = useState(5)
  const [confidenceThreshold] = useState(0.75)

  const [liveRunning, setLiveRunning] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [selectedVideoFile, setSelectedVideoFile] = useState(null)
  const [streamUrlDraft, setStreamUrlDraft] = useState('')
  const [annotatedFrame, setAnnotatedFrame] = useState(null)
  const [detections, setDetections] = useState([])
  const [videoSummary, setVideoSummary] = useState(null)
  const [trackerBackend, setTrackerBackend] = useState('ByteTrack + Two-Stage HSV/LAB')

  const [alerts, setAlerts] = useState([])
  const [selectedAlert, setSelectedAlert] = useState(null)
  const [validatingAlert, setValidatingAlert] = useState(false)
  const [audibleAlarm, setAudibleAlarm] = useState(true)
  const [sseConnected, setSseConnected] = useState(false)

  const [webhookModalOpen, setWebhookModalOpen] = useState(false)
  const [pushSettings, setPushSettings] = useState({
    webhookUrl: '',
    smsWebhookUrl: '',
    telegramBotToken: '',
    telegramChatId: '',
    notificationEmail: '',
  })
  const [dispatchLog, setDispatchLog] = useState([])
  const liveTimerRef = useRef(null)

  const activeCamera = cameras.find((c) => c.camera_id === selectedCameraId) || cameras[0]

  const fetchCamerasAndAlerts = useCallback(async () => {
    try {
      const [camRes, alertRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/cctv/cameras`),
        fetch(`${API_BASE_URL}/api/cctv/alerts`),
      ])
      if (camRes.ok) {
        const camData = await camRes.json()
        if (Array.isArray(camData?.cameras) && camData.cameras.length > 0) {
          setCameras(camData.cameras)
        }
      }
      if (alertRes.ok) {
        const alertData = await alertRes.json()
        if (Array.isArray(alertData?.alerts)) setAlerts(alertData.alerts)
        if (Array.isArray(alertData?.dispatch_log)) setDispatchLog(alertData.dispatch_log)
      }
    } catch {
      // Server may still be warming up
    }
  }, [])

  useEffect(() => {
    fetchCamerasAndAlerts()
  }, [fetchCamerasAndAlerts])

  useEffect(() => {
    if (activeCamera?.stream_url !== undefined) {
      setStreamUrlDraft(activeCamera.stream_url)
    }
  }, [selectedCameraId, activeCamera?.stream_url])

  useEffect(() => {
    let es
    try {
      es = new EventSource(`${API_BASE_URL}/api/cctv/alerts/stream`)
      es.addEventListener('connected', () => setSseConnected(true))
      es.addEventListener('asf_alert', (ev) => {
        try {
          const incoming = JSON.parse(ev.data)
          setAlerts((prev) => [incoming, ...prev.filter((a) => a.alert_id !== incoming.alert_id)].slice(0, 60))
          if (incoming.dispatch_summary) {
            setDispatchLog((prev) => [incoming.dispatch_summary, ...prev].slice(0, 20))
          }
          if (audibleAlarm) playAlertChime()
          toast.error(`ASF Alert: ${incoming.pig_id} on ${incoming.camera_id} (${incoming.pen_id})`, {
            duration: 5500,
          })
        } catch (err) {
          console.debug('[CCTV SSE] malformed alert event:', err)
        }
      })
      es.addEventListener('alert_validated', (ev) => {
        try {
          const updated = JSON.parse(ev.data)
          setAlerts((prev) => prev.map((a) => (a.alert_id === updated.alert_id ? updated : a)))
          setSelectedAlert((curr) => (curr && curr.alert_id === updated.alert_id ? updated : curr))
        } catch (err) {
          console.debug('[CCTV SSE] malformed validation event:', err)
        }
      })
      es.onerror = () => setSseConnected(false)
    } catch {
      setSseConnected(false)
    }
    return () => {
      try {
        es?.close()
      } catch (err) {
        console.debug('[CCTV SSE] cleanup warning:', err)
      }
    }
  }, [audibleAlarm])

  const handleToggleCameraMode = async (cameraId, nextMode) => {
    setCameras((prev) =>
      prev.map((c) => (c.camera_id === cameraId ? { ...c, input_mode: nextMode } : c))
    )
    try {
      const res = await fetch(`${API_BASE_URL}/api/cctv/cameras/${encodeURIComponent(cameraId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_mode: nextMode }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data?.camera) {
          setCameras((prev) => prev.map((c) => (c.camera_id === cameraId ? data.camera : c)))
        }
        toast.success(`${cameraId} switched to ${nextMode === 'live_stream' ? 'Live RTSP/RPi Feed' : 'CCTV Video Upload'}`)
      }
    } catch {
      toast.error('Could not sync camera mode with server')
    }
  }

  const tickOnce = useCallback(async () => {
    try {
      const url = `${API_BASE_URL}/api/cctv/live/tick/${encodeURIComponent(selectedCameraId)}?persistence_threshold=${persistenceThreshold}&confidence_threshold=${confidenceThreshold}`
      const res = await fetch(url)
      if (!res.ok) return
      const data = await res.json()
      if (data.annotated_frame) setAnnotatedFrame(data.annotated_frame)
      if (Array.isArray(data.detections)) setDetections(data.detections)
      if (data.tracker_backend) setTrackerBackend(data.tracker_backend)
      if (Array.isArray(data.triggered_alerts) && data.triggered_alerts.length > 0) {
        fetchCamerasAndAlerts()
      }
    } catch (err) {
      console.debug('[CCTV Live] tick transient error:', err)
    }
  }, [selectedCameraId, persistenceThreshold, confidenceThreshold, fetchCamerasAndAlerts])

  useEffect(() => {
    if (!liveRunning) {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current)
      liveTimerRef.current = null
      return undefined
    }
    tickOnce()
    liveTimerRef.current = setInterval(tickOnce, 750)
    return () => {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current)
    }
  }, [liveRunning, tickOnce])

  const handleStartOrStopLive = async () => {
    if (liveRunning) {
      setLiveRunning(false)
      try {
        await fetch(`${API_BASE_URL}/api/cctv/live/stop`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ camera_id: selectedCameraId }),
        })
      } catch (err) {
        console.debug('[CCTV Live] stop warning:', err)
      }
      toast.success(`Paused live ByteTrack stream on ${selectedCameraId}`)
      return
    }

    try {
      await fetch(`${API_BASE_URL}/api/cctv/cameras/${encodeURIComponent(selectedCameraId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_mode: 'live_stream', stream_url: streamUrlDraft }),
      })
      await fetch(`${API_BASE_URL}/api/cctv/live/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          camera_id: selectedCameraId,
          stream_url: streamUrlDraft,
          persistence_threshold: persistenceThreshold,
        }),
      })
      setLiveRunning(true)
      toast.success(`Live ASF Tracking started on ${selectedCameraId} (Threshold: ${persistenceThreshold} frames)`)
    } catch (err) {
      toast.error(err.message || 'Could not start live stream')
    }
  }

  const handleUploadCctvVideo = async (e) => {
    e?.preventDefault?.()
    if (!selectedVideoFile) {
      toast.error('Please select a recorded CCTV video file (.mp4, .avi, .mkv).')
      return
    }

    setUploadingVideo(true)
    setVideoSummary(null)
    try {
      const formData = new FormData()
      formData.append('video', selectedVideoFile)
      formData.append('camera_id', selectedCameraId)
      formData.append('persistence_threshold', String(persistenceThreshold))
      formData.append('confidence_threshold', String(confidenceThreshold))

      const res = await fetch(`${API_BASE_URL}/api/cctv/upload-video`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || 'CCTV video analysis failed')

      if (data.latest_annotated_frame) setAnnotatedFrame(data.latest_annotated_frame)
      setVideoSummary(data)
      if (Array.isArray(data.timeline) && data.timeline.length > 0) {
        const lastStep = data.timeline[data.timeline.length - 1]
        setDetections(lastStep.detections || [])
      }
      await fetchCamerasAndAlerts()
      toast.success(
        `Processed ${data.frames_processed} CCTV frames on ${selectedCameraId}: ${data.triggered_alerts?.length || 0} alert(s) triggered`
      )
    } catch (err) {
      toast.error(err.message || 'Could not process uploaded CCTV video')
    } finally {
      setUploadingVideo(false)
    }
  }

  const handleValidateAlert = async (alertId, decision, notes) => {
    setValidatingAlert(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/cctv/alerts/${encodeURIComponent(alertId)}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          validated_by: 'Web Operator / Veterinarian',
          notes,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || 'Validation failed')
      if (data?.alert) {
        setAlerts((prev) => prev.map((a) => (a.alert_id === alertId ? data.alert : a)))
        setSelectedAlert(data.alert)
      }
      toast.success(
        decision === 'confirmed_case'
          ? 'Confirmed ASF Suspect Case! Locked for PVO / MAO quarantine response.'
          : 'Marked as False Alarm (lighting/reflection filtered).'
      )
    } catch (err) {
      toast.error(err.message || 'Could not update alert validation')
    } finally {
      setValidatingAlert(false)
    }
  }

  const handleSavePushSettings = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/cctv/alerts/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pushSettings),
      })
      toast.success('Notification webhook / Telegram / Email settings saved')
    } catch {
      toast.error('Could not save push notification settings')
    }
  }

  const handleTestDispatch = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/cctv/alerts/test-dispatch`, { method: 'POST' })
      const data = await res.json()
      if (data?.dispatch) {
        setDispatchLog((prev) => [data.dispatch, ...prev].slice(0, 20))
      }
      if (audibleAlarm) playAlertChime()
      toast.success('Test ASF Push Notification dispatched across active channels!')
    } catch {
      toast.error('Failed to trigger test dispatch')
    }
  }

  const roleScopedCameras =
    activeRole === ROLES.FARM_OWNER
      ? cameras.filter((c) => c.pen_id === 'Pen A')
      : cameras
  const visibleCameras =
    layoutFilter === 'penA' ? roleScopedCameras.filter((c) => c.pen_id === 'Pen A') : roleScopedCameras
  const pendingAlerts = alerts.filter((a) => a.validation_status === 'pending_review')
  const latestPending = pendingAlerts[0] || null

  return (
    <section className="mk-section" style={{ paddingTop: '6px', paddingBottom: '26px' }}>
      <div className="container-pro">
        {/* ── 1. INSTANT IN-APP ASF WARNING BANNER ── */}
        {latestPending && (
          <div className="cctv-alert-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  flexShrink: 0,
                }}
              >
                <ShieldAlert size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#ffe4e6', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  IMMEDIATE PERSISTENCE-VALIDATED ASF ALERT &bull; {latestPending.camera_id} ({latestPending.pen_id})
                </div>
                <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#ffffff' }}>
                  {latestPending.pig_id} flagged in {latestPending.zone} &mdash; {latestPending.erythema_pct}% Erythema ({Math.round((latestPending.confidence || 0) * 100)}% Conf)
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedAlert(latestPending)}
              style={{
                background: '#ffffff',
                color: '#dc2626',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                padding: '10px 16px',
                fontSize: '0.84rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <ZoomIn size={16} />
              <span>Inspect Zoom-In &amp; Heatmap</span>
            </button>
          </div>
        )}

        {/* ── 2. HUB CONTAINER ── */}
        <div className="cctv-hub-card">
          {/* Top Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  2-CAMERA PER PEN // 4-CAMERA MULTI-PEN ARCHITECTURE
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: sseConnected ? '#eff6ff' : '#fef9c3',
                    color: sseConnected ? '#0369a1' : '#854d0e',
                    border: sseConnected ? '1px solid #bfdbfe' : '1px solid #eab308',
                  }}
                >
                  {sseConnected ? '● SSE Real-Time Stream Active' : '● Polling Sync Active'}
                </span>
              </div>
              <h2 style={{ margin: '8px 0 4px', fontFamily: 'Sora, sans-serif', fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Multi-Camera CCTV Surveillance, ByteTrack ID &amp; Two-Stage Erythema Hub
              </h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Tier-1 Continuous Pen Vision (Overhead + Feeder Close-Up) &rarr; Immediate Alert Dispatch &rarr; Web Zoom Validation &amp; Tier-2 Phone Confirmation.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setLayoutFilter((v) => (v === 'all' ? 'penA' : 'all'))}
                className="cctv-toolbar-btn"
              >
                <Layers size={14} color="#0284c7" />
                <span>{layoutFilter === 'all' ? 'Showing 4-Cam Grid' : 'Showing Pen A (2-Cam)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAudibleAlarm((v) => !v)}
                className="cctv-toolbar-btn"
                style={{
                  background: audibleAlarm ? '#fef2f2' : undefined,
                  borderColor: audibleAlarm ? '#fca5a5' : undefined,
                  color: audibleAlarm ? '#dc2626' : 'var(--text-muted)',
                }}
              >
                {audibleAlarm ? <Volume2 size={14} /> : <VolumeX size={14} />}
                <span>{audibleAlarm ? 'Siren ON' : 'Siren Muted'}</span>
              </button>

              <button
                type="button"
                onClick={() => setWebhookModalOpen(true)}
                className="cctv-toolbar-btn"
                style={{
                  background: '#eff6ff',
                  borderColor: '#bfdbfe',
                  color: '#0369a1',
                }}
              >
                <Send size={14} />
                <span>Push / SMS / Telegram Config</span>
              </button>
            </div>
          </div>

          {/* Role-Scoped Access Notice (RBAC Demonstration) */}
          <div
            style={{
              marginBottom: '12px',
              padding: '10px 14px',
              borderRadius: '11px',
              background: activeRole === ROLES.BARANGAY_OFFICIAL ? '#eff6ff' : '#f4f7f4',
              border: `1px solid ${roleMeta.color}44`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '0.78rem',
            }}
          >
            <div style={{ color: '#1e293b', fontWeight: 700 }}>
              <span style={{ color: roleMeta.color, fontWeight: 800 }}>[{roleMeta.badgeLabel}]</span>{' '}
              {activeRole === ROLES.FARM_OWNER
                ? 'Private Farm Scope Active: Showing ONLY your Pen A cameras (CAM-01 & CAM-02). Other owners’ private farm feeds are strictly hidden.'
                : activeRole === ROLES.BARANGAY_OFFICIAL
                  ? `Barangay Surveillance Scope (${assignedBarangay}): Monitoring neighborhood pen alerts & compliance (official lab certification locked to City Vet).`
                  : 'City Veterinarian Super Admin: Full multi-pen access across all Registered Barangays & Zoom-In validation controls.'}
            </div>
            <button
              type="button"
              onClick={() => setRoleMatrixOpen(true)}
              style={{
                background: '#ffffff',
                border: `1px solid ${roleMeta.color}`,
                color: roleMeta.color,
                borderRadius: '7px',
                padding: '4px 10px',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              View 3-Role Access Matrix
            </button>
          </div>

          {/* ── 3. MULTI-CAMERA GRID VIEW ── */}
          <div className="cctv-cam-grid">
            {visibleCameras.map((cam) => {
              const isSelected = cam.camera_id === selectedCameraId
              const isOverhead = cam.role === 'overhead_tracking'
              return (
                <div
                  key={cam.camera_id}
                  onClick={() => setSelectedCameraId(cam.camera_id)}
                  className={`cctv-cam-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        fontFamily: 'JetBrains Mono, monospace',
                        color: isSelected ? '#854d0e' : '#0369a1',
                      }}
                    >
                      {cam.camera_id} &bull; {cam.pen_id}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: isOverhead ? '#eff6ff' : '#fef9c3',
                        border: isOverhead ? '1px solid #bfdbfe' : '1px solid #eab308',
                        color: isOverhead ? '#0369a1' : '#854d0e',
                      }}
                    >
                      {isOverhead ? 'OVERHEAD 2.5-3m' : 'FEEDER 0.8-1.2m'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '3px' }}>
                    {cam.name}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.35, minHeight: '32px' }}>
                    {cam.resolution} &mdash; {cam.purpose}
                  </div>

                  {/* Per-Slot Input Switcher */}
                  <div
                    style={{ display: 'flex', gap: '6px', marginTop: '10px' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleCameraMode(cam.camera_id, 'live_stream')}
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        borderRadius: '7px',
                        border: cam.input_mode === 'live_stream' ? '1px solid #059669' : '1px solid var(--border-subtle)',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: cam.input_mode === 'live_stream' ? '#059669' : '#ffffff',
                        color: cam.input_mode === 'live_stream' ? '#ffffff' : 'var(--text-muted)',
                      }}
                    >
                      Live RTSP/RPi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCameraMode(cam.camera_id, 'uploaded_video')}
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        borderRadius: '7px',
                        border: cam.input_mode === 'uploaded_video' ? '1px solid #ca8a04' : '1px solid var(--border-subtle)',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        background: cam.input_mode === 'uploaded_video' ? '#facc15' : '#ffffff',
                        color: cam.input_mode === 'uploaded_video' ? '#0f172a' : 'var(--text-muted)',
                      }}
                    >
                      CCTV Upload
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ── 4. ACTIVE CAMERA WORKSPACE + REAL-TIME ALERT DRAWER ── */}
          <div className="cctv-workspace-grid">
            {/* LEFT: Live / Upload Input & Annotated ByteTrack Viewport */}
            <div className="cctv-subpanel">
              {/* Anti-Flicker Threshold Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  paddingBottom: '12px',
                  marginBottom: '12px',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Active Slot: <span style={{ color: '#854d0e' }}>{activeCamera.camera_id}</span> ({activeCamera.zone_label})
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-muted)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Persistence Frames: <strong style={{ color: 'var(--text-main)' }}>{persistenceThreshold}</strong></span>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={persistenceThreshold}
                      onChange={(e) => setPersistenceThreshold(Number(e.target.value))}
                    />
                  </label>
                  <span>Min Conf: <strong style={{ color: 'var(--text-main)' }}>{Math.round(confidenceThreshold * 100)}%</strong> &bull; Cooldown: <strong style={{ color: 'var(--text-main)' }}>5m</strong></span>
                </div>
              </div>

              {/* Dual Pipeline Controls */}
              {activeCamera.input_mode === 'live_stream' ? (
                <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={streamUrlDraft}
                    onChange={(e) => setStreamUrlDraft(e.target.value)}
                    placeholder="rtsp://192.168.1.150:8554/penA or 0 for local webcam"
                    className="auth-text-field"
                    style={{ flex: 1, minWidth: '200px', padding: '9px 12px', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
                  />
                  <button
                    type="button"
                    onClick={handleStartOrStopLive}
                    style={{
                      background: liveRunning ? '#ef4444' : 'linear-gradient(135deg, #10b981, #059669)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '9px 16px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {liveRunning ? <Square size={14} /> : <Play size={14} />}
                    <span>{liveRunning ? 'Stop Live Feed' : 'Start Live AI Tracking'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={tickOnce}
                    className="cctv-toolbar-btn"
                  >
                    Step 1 Frame
                  </button>
                </div>
              ) : (
                <form onSubmit={handleUploadCctvVideo} style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label
                    style={{
                      flex: 1,
                      minWidth: '210px',
                      border: '1.5px dashed #ca8a04',
                      borderRadius: '10px',
                      padding: '9px 12px',
                      fontSize: '12px',
                      color: '#854d0e',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: '#fefce8',
                    }}
                  >
                    <Film size={15} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedVideoFile ? selectedVideoFile.name : 'Choose recorded CCTV clip (.mp4, .avi, .mkv)...'}
                    </span>
                    <input
                      type="file"
                      accept=".mp4,.avi,.mkv,.mov,video/*"
                      onChange={(e) => setSelectedVideoFile(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={uploadingVideo}
                    style={{
                      background: 'linear-gradient(135deg, #fde047, #facc15)',
                      color: '#0f172a',
                      border: '1px solid #ca8a04',
                      borderRadius: '10px',
                      padding: '10px 16px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {uploadingVideo ? <RefreshCw size={14} className="pigify-spin" /> : <UploadCloud size={14} />}
                    <span>{uploadingVideo ? 'Analyzing Frames...' : 'Analyze Recorded CCTV'}</span>
                  </button>
                </form>
              )}

              {/* Annotated Live / Video Viewport */}
              <div className="cctv-viewport-box">
                {annotatedFrame ? (
                  <img
                    src={annotatedFrame}
                    alt="Annotated CCTV ByteTrack Feed"
                    style={{ width: '100%', maxHeight: '360px', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <div style={{ textAlign: 'center', padding: '26px', color: '#cbd5e1' }}>
                    <Video size={34} color="#facc15" style={{ marginBottom: '8px' }} />
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#ffffff' }}>
                      Ready for {activeCamera.input_mode === 'live_stream' ? 'Live Stream Monitoring' : 'Recorded CCTV Video Processing'}
                    </div>
                    <div style={{ fontSize: '0.78rem', marginTop: '4px', maxWidth: '420px', marginInline: 'auto' }}>
                      Click <strong>Start Live AI Tracking</strong> or upload an `.mp4`/`.avi`/`.mkv` CCTV recording to run ByteTrack IDs + Two-Stage Redness Validation.
                    </div>
                  </div>
                )}
              </div>

              {/* Tracked Pig IDs Telemetry Strip */}
              <div style={{ marginTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                  <span>ACTIVE TRACKED PIGS ({trackerBackend})</span>
                  {videoSummary && (
                    <span style={{ color: '#059669' }}>
                      {videoSummary.frames_processed} frames decoded ({videoSummary.decode_engine})
                    </span>
                  )}
                </div>

                {detections.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                    {detections.map((d) => (
                      <div
                        key={d.pig_id}
                        className={`cctv-track-card ${d.erythema_validated ? 'is-suspect' : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: 'var(--text-main)' }}>
                          <span>{d.pig_id}</span>
                          <span style={{ color: d.erythema_validated ? '#dc2626' : '#059669' }}>
                            Conf {Math.round((d.stage2_confidence || 0) * 100)}%
                          </span>
                        </div>
                        <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>{d.spatial_zone}</div>
                        <div style={{ color: 'var(--text-main)', marginTop: '3px', fontFamily: 'JetBrains Mono, monospace', opacity: 0.9 }}>
                          Redness: {d.erythema_pct}% &bull; Persistence: {d.consecutive_suspect_frames}/{d.persistence_threshold}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No active tracks buffered yet.</div>
                )}
              </div>
            </div>

            {/* RIGHT: Real-Time Alert Drawer */}
            <div className="cctv-subpanel cctv-drawer-panel">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                  <BellRing size={16} color="#dc2626" />
                  <span>Real-Time ASF Alert Drawer ({alerts.length})</span>
                </div>
                <button
                  type="button"
                  onClick={fetchCamerasAndAlerts}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#0284c7',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <RefreshCw size={12} />
                  <span>Sync</span>
                </button>
              </div>

              <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingRight: '4px' }}>
                {alerts.length === 0 ? (
                  <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    <CheckCircle2 size={28} color="#059669" style={{ marginBottom: '6px' }} />
                    <div>No persistence-thresholded ASF alerts yet.</div>
                    <div style={{ fontSize: '11px', marginTop: '4px' }}>
                      Anti-flicker engine waits for {persistenceThreshold} continuous suspect frames before raising an alert.
                    </div>
                  </div>
                ) : (
                  alerts.map((al) => {
                    const isConfirmed = al.validation_status === 'confirmed_case'
                    const isFalse = al.validation_status === 'false_alarm'
                    const statusClass = isConfirmed ? 'is-confirmed' : isFalse ? 'is-false' : 'is-pending'
                    return (
                      <div
                        key={al.alert_id}
                        onClick={() => setSelectedAlert(al)}
                        className={`cctv-alert-item ${statusClass}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--text-main)' }}>
                            {al.pig_id} &bull; {al.camera_id} ({al.pen_id})
                          </span>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              background: isConfirmed ? '#dc2626' : isFalse ? '#059669' : '#facc15',
                              color: isConfirmed || isFalse ? '#ffffff' : '#0f172a',
                            }}
                          >
                            {isConfirmed ? 'CONFIRMED' : isFalse ? 'FALSE ALARM' : 'INSPECT'}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-main)', marginTop: '4px', opacity: 0.9 }}>
                          {al.symptom}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                          <span>{al.zone}</span>
                          <span style={{ color: '#854d0e', fontWeight: 800 }}>Click for 4x Zoom &amp; Heatmap &rarr;</span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Two-Stage Zoom-In Validation Modal */}
      <ZoomValidationModal
        alert={selectedAlert}
        submitting={validatingAlert}
        onClose={() => setSelectedAlert(null)}
        onValidate={handleValidateAlert}
      />

      {/* Push Notification Webhook / Telegram / Email Modal */}
      {webhookModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setWebhookModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cctv-modal-surface"
            style={{ maxWidth: '540px', borderColor: '#eab308' }}
          >
            <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
              External Push Notification Channels (Telegram / SMS Webhook / Email)
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Configure immediate external dispatch when persistence threshold confirms a suspect ASF case (subject to 5-minute per-pig cooldown).
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
              <input
                className="auth-text-field"
                placeholder="Generic / Discord / Twilio Webhook URL"
                value={pushSettings.webhookUrl}
                onChange={(e) => setPushSettings((s) => ({ ...s, webhookUrl: e.target.value }))}
              />
              <input
                className="auth-text-field"
                placeholder="SMS Gateway Webhook URL (optional)"
                value={pushSettings.smsWebhookUrl}
                onChange={(e) => setPushSettings((s) => ({ ...s, smsWebhookUrl: e.target.value }))}
              />
              <input
                className="auth-text-field"
                placeholder="Telegram Bot Token"
                value={pushSettings.telegramBotToken}
                onChange={(e) => setPushSettings((s) => ({ ...s, telegramBotToken: e.target.value }))}
              />
              <input
                className="auth-text-field"
                placeholder="Telegram Chat ID"
                value={pushSettings.telegramChatId}
                onChange={(e) => setPushSettings((s) => ({ ...s, telegramChatId: e.target.value }))}
              />
              <input
                className="auth-text-field"
                placeholder="Notification Email (Owner / MAO Vet)"
                value={pushSettings.notificationEmail}
                onChange={(e) => setPushSettings((s) => ({ ...s, notificationEmail: e.target.value }))}
              />
            </div>

            {dispatchLog.length > 0 && (
              <div style={{ marginBottom: '14px', maxHeight: '110px', overflowY: 'auto', fontSize: '11px', background: 'var(--surface-muted)', padding: '8px', borderRadius: '10px' }}>
                <div style={{ fontWeight: 800, color: 'var(--accent-cyan, #0891b2)', marginBottom: '4px' }}>Recent Push Dispatch Log:</div>
                {dispatchLog.slice(0, 4).map((d, i) => (
                  <div key={d.alert_id || i} style={{ color: 'var(--text-main)', marginBottom: '3px' }}>
                    {d.pig_id} ({d.camera_id}) &mdash; {d.channels?.map((c) => `${c.channel}:${c.status}`).join(', ')}
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleSavePushSettings}
                style={{
                  flex: 1,
                  background: '#10b981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Save Channels
              </button>
              <button
                type="button"
                onClick={handleTestDispatch}
                style={{
                  flex: 1,
                  background: '#0891b2',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Test Alert Dispatch
              </button>
              <button
                type="button"
                onClick={() => setWebhookModalOpen(false)}
                className="cctv-toolbar-btn"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
