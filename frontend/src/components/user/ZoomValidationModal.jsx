import React, { useState } from 'react'
import {
  Eye,
  Flame,
  MapPin,
  ShieldAlert,
  Smartphone,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react'
import './CctvSurveillanceHub.css'

/**
 * Two-Stage "Pula sa Baboy" Zoom-In Validation Modal.
 * Theme-aware across Dark and [data-theme="light"] modes.
 */
export default function ZoomValidationModal({
  alert,
  onClose,
  onValidate,
  submitting = false,
}) {
  const [overlayMode, setOverlayMode] = useState('side_by_side')
  const [reviewNotes, setReviewNotes] = useState('')

  if (!alert) return null

  const confidencePct = Math.round((alert.confidence || 0) * 100)
  const isConfirmed = alert.validation_status === 'confirmed_case'
  const isFalseAlarm = alert.validation_status === 'false_alarm'

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(2, 6, 23, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cctv-modal-surface"
        style={{ maxWidth: '980px', maxHeight: '92vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            paddingBottom: '16px',
            borderBottom: '1px solid var(--border-subtle, rgba(255, 255, 255, 0.1))',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fca5a5',
                  color: '#dc2626',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              >
                {alert.alert_id}
              </span>
              <span
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#0369a1',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 800,
                }}
              >
                {alert.pig_id} &bull; {alert.camera_id}
              </span>
              {isConfirmed && (
                <span
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  CONFIRMED ASF SUSPECT
                </span>
              )}
              {isFalseAlarm && (
                <span
                  style={{
                    background: '#059669',
                    color: '#ffffff',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  MARKED FALSE ALARM
                </span>
              )}
            </div>

            <h3 style={{ margin: '8px 0 4px', fontSize: '1.22rem', fontWeight: 800, fontFamily: 'Sora, sans-serif', color: 'var(--text-main)' }}>
              Two-Stage Zoom-In Validation &amp; &ldquo;Pula sa Baboy&rdquo; HSV/CIE-LAB Inspection
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              <MapPin size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
              {alert.camera_name} &mdash; <strong>{alert.pen_id}</strong> ({alert.zone}) &bull; {alert.symptom}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Zoom Validation Modal"
            className="cctv-toolbar-btn"
            style={{ padding: '8px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Metrics Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '10px',
            marginTop: '16px',
            marginBottom: '18px',
          }}
        >
          <div className="cctv-metric-chip">
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Erythema (HSV/LAB)</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#dc2626', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
              {alert.erythema_pct}%
            </div>
          </div>

          <div className="cctv-metric-chip">
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>CIE-LAB a* Index</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#b45309', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
              +{alert.mean_lab_a_star ?? 14.2} a*
            </div>
          </div>

          <div className="cctv-metric-chip">
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Stage-2 Confidence</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0284c7', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
              {confidencePct}%
            </div>
          </div>

          <div className="cctv-metric-chip">
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Anti-Flicker Persistence</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#059669', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
              {alert.persistence_frames}/{alert.persistence_required} Frames
            </div>
          </div>
        </div>

        {/* Tier-2 Phone Confirmation Status */}
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: alert.tier2_phone_verification
              ? 'rgba(16, 185, 129, 0.12)'
              : 'rgba(6, 182, 212, 0.1)',
            border: `1px solid ${alert.tier2_phone_verification ? 'rgba(16, 185, 129, 0.35)' : 'rgba(6, 182, 212, 0.3)'}`,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.82rem',
            color: 'var(--text-main)',
          }}
        >
          <Smartphone size={18} color={alert.tier2_phone_verification ? '#10b981' : '#0891b2'} />
          <div style={{ flex: 1 }}>
            {alert.tier2_phone_verification ? (
              <span>
                <strong>Tier-2 Mobile Phone Confirmation Recorded:</strong>{' '}
                {alert.tier2_phone_verification.condition} ({alert.tier2_phone_verification.confidence}) by{' '}
                {alert.tier2_phone_verification.verified_by || 'Mobile Handler'}
              </span>
            ) : (
              <span>
                <strong>Two-Tier Protocol:</strong> Tier-1 Raspberry Pi / CCTV flagged {alert.pig_id}. Inspect visually here or complete a{' '}
                <strong>Tier-2 Mobile Phone Close-Up Scan</strong> on-site to confirm or clear.
              </span>
            )}
          </div>
        </div>

        {/* Visual Comparison Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ZoomIn size={15} color="#854d0e" />
            <span>Optical Forensic Panels (Full Pen Frame vs. 2x–4x ROI vs. Erythema Heatmap)</span>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'side_by_side', label: 'All 3 Panels' },
              { id: 'heatmap_only', label: 'Heatmap Focus' },
              { id: 'zoom_only', label: 'ROI Crop Focus' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOverlayMode(tab.id)}
                className="cctv-toolbar-btn"
                style={{
                  padding: '5px 10px',
                  fontSize: '11px',
                  background: overlayMode === tab.id ? '#facc15' : undefined,
                  color: overlayMode === tab.id ? '#0f172a' : undefined,
                  borderColor: overlayMode === tab.id ? '#ca8a04' : undefined,
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Image Panels */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: overlayMode === 'side_by_side' ? 'repeat(auto-fit, minmax(250px, 1fr))' : '1fr',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          {overlayMode === 'side_by_side' && (
            <div className="cctv-forensic-card">
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Eye size={13} color="#0284c7" />
                <span>Full Pen Context + ByteTrack Box</span>
              </div>
              {alert.full_frame_snapshot ? (
                <img
                  src={alert.full_frame_snapshot}
                  alt="Full CCTV Frame"
                  style={{ width: '100%', height: '210px', objectFit: 'cover', borderRadius: '10px', background: '#020617' }}
                />
              ) : (
                <div style={{ height: '210px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                  Full frame snapshot unavailable
                </div>
              )}
            </div>
          )}

          {(overlayMode === 'side_by_side' || overlayMode === 'zoom_only') && (
            <div className="cctv-forensic-card" style={{ borderColor: '#eab308' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#854d0e', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <ZoomIn size={13} />
                <span>Stage 1: Auto-Zoomed 2x–4x ROI Crop (Ear/Flank/Snout)</span>
              </div>
              {alert.zoom_roi_snapshot ? (
                <img
                  src={alert.zoom_roi_snapshot}
                  alt="Zoomed Swine ROI"
                  style={{ width: '100%', height: overlayMode === 'zoom_only' ? '340px' : '210px', objectFit: 'contain', borderRadius: '10px', background: '#020617' }}
                />
              ) : (
                <div style={{ height: '210px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                  ROI snapshot unavailable
                </div>
              )}
            </div>
          )}

          {(overlayMode === 'side_by_side' || overlayMode === 'heatmap_only') && (
            <div className="cctv-forensic-card" style={{ borderColor: '#f59e0b' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Flame size={13} />
                <span>Stage 2: HSV / CIE-LAB Redness Heatmap ({alert.erythema_pct}% Erythema)</span>
              </div>
              {alert.redness_heatmap_snapshot ? (
                <img
                  src={alert.redness_heatmap_snapshot}
                  alt="Erythema Heatmap Overlay"
                  style={{ width: '100%', height: overlayMode === 'heatmap_only' ? '340px' : '210px', objectFit: 'contain', borderRadius: '10px', background: '#020617' }}
                />
              ) : (
                <div style={{ height: '210px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                  Heatmap overlay unavailable
                </div>
              )}
            </div>
          )}
        </div>

        {/* Review Notes & Decision Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Optional clinician / farmer field note (e.g., Confirmed with Tier-2 phone scan near feeder trough)..."
            className="auth-text-field"
            style={{ width: '100%', padding: '10px 14px', fontSize: '0.84rem' }}
          />

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onValidate(alert.alert_id, 'confirmed_case', reviewNotes)}
              style={{
                flex: 1,
                minWidth: '210px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '13px 18px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 8px 20px rgba(220, 38, 38, 0.28)',
              }}
            >
              <ShieldAlert size={18} />
              <span>Confirm ASF Suspect Case &amp; Lock Alert</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => onValidate(alert.alert_id, 'false_alarm', reviewNotes)}
              style={{
                flex: 1,
                minWidth: '190px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '13px 18px',
                borderRadius: '12px',
                border: '1px solid rgba(16, 185, 129, 0.5)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--accent-emerald, #059669)',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              <XCircle size={18} />
              <span>Mark as False Alarm (Lighting/Mud)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
