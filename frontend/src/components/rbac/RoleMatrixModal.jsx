import React from 'react'
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck, UserCheck, Users, X, XCircle } from 'lucide-react'
import { DEFAULT_ROLE_DEFINITIONS, LUNA_BARANGAY_OPTIONS, DEMO_OWNER_OPTIONS, ROLES, useRole } from '../../context/RoleContext'

const MATRIX_ROWS = [
  {
    feature: 'View Own Farm CCTV Feeds & AI Scans',
    farmOwner: { allowed: true, note: 'Own farm only' },
    barangay: { allowed: true, note: 'Assigned Brgy.' },
    cityVet: { allowed: true, note: 'City-wide all feeds' },
  },
  {
    feature: "View Other Owners' Private Indoor CCTV Feeds",
    farmOwner: { allowed: false, note: 'Strictly Blocked' },
    barangay: { allowed: false, note: 'Privacy Scoped' },
    cityVet: { allowed: true, note: 'Authorized Audit' },
  },
  {
    feature: 'View All Piggeries & Owners Directory',
    farmOwner: { allowed: false, note: 'Own farm only' },
    barangay: { allowed: true, note: 'Assigned Barangay' },
    cityVet: { allowed: true, note: 'All Barangays' },
  },
  {
    feature: 'ASF Infection Heatmap (num_of_infections)',
    farmOwner: { allowed: false, note: 'Own site only' },
    barangay: { allowed: true, note: 'Brgy. + Neighbor Summary' },
    cityVet: { allowed: true, note: 'Full Municipal Heatmap' },
  },
  {
    feature: 'Manage Own Pig Inventory & Headcounts',
    farmOwner: { allowed: true, note: 'Own herd CRUD' },
    barangay: { allowed: true, note: 'Register & Audit Brgy.' },
    cityVet: { allowed: true, note: 'Full Municipal Registry' },
  },
  {
    feature: 'Log Barangay Biosecurity Checkpoints & Compliance',
    farmOwner: { allowed: false, note: 'LGU / BBO Only' },
    barangay: { allowed: true, note: 'Allowed in Assigned Brgy.' },
    cityVet: { allowed: true, note: 'City-wide Checkpoints' },
  },
  {
    feature: 'Inspect Zoom-In Redness Validation & Alerts',
    farmOwner: { allowed: true, note: 'Level 1 & 2 Warnings' },
    barangay: { allowed: true, note: 'Level 2 & 3 Barangay Alerts' },
    cityVet: { allowed: true, note: 'All Levels + Thresholds' },
  },
  {
    feature: 'Clinically Certify Official ASF Lab Confirmation',
    farmOwner: { allowed: false, note: 'Prohibited' },
    barangay: { allowed: false, note: 'City Vet Only (403)' },
    cityVet: { allowed: true, note: 'Exclusive Vet Mandate' },
  },
  {
    feature: 'Curate Self-Owned Database & Annotations',
    farmOwner: { allowed: false, note: 'Read-only Explorer' },
    barangay: { allowed: false, note: 'Read-only Explorer' },
    cityVet: { allowed: true, note: 'Full Add / Verify CRUD' },
  },
]

export default function RoleMatrixModal() {
  const {
    activeRole,
    setActiveRole,
    assignedBarangay,
    setAssignedBarangay,
    activeOwnerId,
    setActiveOwnerId,
    roleMatrixOpen,
    setRoleMatrixOpen,
  } = useRole()

  if (!roleMatrixOpen) return null

  const cards = [
    DEFAULT_ROLE_DEFINITIONS.FARM_OWNER,
    DEFAULT_ROLE_DEFINITIONS.BARANGAY_OFFICIAL,
    DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN,
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3-Role Biosecurity Access Control Matrix"
      onClick={() => setRoleMatrixOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '1040px',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '22px',
          border: '2px solid #fdb813',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
          padding: '24px',
          color: '#1e293b',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            borderBottom: '1px solid #d1dfd3',
            paddingBottom: '16px',
            marginBottom: '18px',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: '#e8f5e9',
                border: '1px solid #1b5e20',
                color: '#1b5e20',
                fontSize: '11px',
                fontWeight: 800,
                textTransform: 'uppercase',
                marginBottom: '8px',
              }}
            >
              <ShieldCheck size={13} />
              <span>DA / LGU 3-Role Access Control (RBAC) — "May Access ba ang Barangay?"</span>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#1b5e20' }}>
              Role-Based Access Scope &amp; Barangay Official Permissions
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#475569' }}>
              <strong>YES — Barangay Officials have dedicated scoped access</strong> to monitor piggeries, heatmaps, and biosecurity checkpoints inside their Barangay, while official ASF laboratory declarations stay locked to the City/Municipal Veterinarian.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoleMatrixOpen(false)}
            aria-label="Close Role Matrix"
            style={{
              background: '#f4f7f4',
              border: '1px solid #d1dfd3',
              borderRadius: '10px',
              width: '36px',
              height: '36px',
              display: 'grid',
              placeItems: 'center',
              color: '#1e293b',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Interactive Role Switcher Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          {cards.map((def) => {
            const isActive = activeRole === def.role
            return (
              <div
                key={def.role}
                onClick={() => setActiveRole(def.role)}
                style={{
                  cursor: 'pointer',
                  padding: '14px 16px',
                  borderRadius: '16px',
                  background: isActive ? def.bg : '#f4f7f4',
                  border: isActive ? `2px solid ${def.color}` : '1px solid #d1dfd3',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      background: def.color,
                      color: '#ffffff',
                    }}
                  >
                    {def.badgeLabel}
                  </span>
                  {isActive && (
                    <span style={{ fontSize: '11px', fontWeight: 800, color: def.color, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={14} /> Active Preview
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem', color: '#1e293b' }}>{def.title}</div>
                <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '4px' }}>{def.scopeText}</div>
              </div>
            )
          })}
        </div>

        {/* Scope Parameters for Active Preview */}
        {(activeRole === ROLES.BARANGAY_OFFICIAL || activeRole === ROLES.FARM_OWNER) && (
          <div
            style={{
              background: activeRole === ROLES.BARANGAY_OFFICIAL ? '#eff6ff' : '#e8f5e9',
              border: `1px solid ${activeRole === ROLES.BARANGAY_OFFICIAL ? '#93c5fd' : '#a5d6a7'}`,
              borderRadius: '14px',
              padding: '12px 16px',
              marginBottom: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            {activeRole === ROLES.BARANGAY_OFFICIAL ? (
              <>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0038a8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={16} />
                  <span>Assigned Barangay Portal Scope:</span>
                </div>
                <select
                  value={assignedBarangay}
                  onChange={(e) => setAssignedBarangay(e.target.value)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '9px',
                    border: '1px solid #0038a8',
                    background: '#ffffff',
                    color: '#1e293b',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                  }}
                >
                  {LUNA_BARANGAY_OPTIONS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1b5e20', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <UserCheck size={16} />
                  <span>Active Farm Owner Account Scope:</span>
                </div>
                <select
                  value={activeOwnerId}
                  onChange={(e) => setActiveOwnerId(e.target.value)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '9px',
                    border: '1px solid #1b5e20',
                    background: '#ffffff',
                    color: '#1e293b',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                  }}
                >
                  {DEMO_OWNER_OPTIONS.map((o) => (
                    <option key={o.ownerId} value={o.ownerId}>{o.label}</option>
                  ))}
                </select>
              </>
            )}
          </div>
        )}

        {/* Comparison Table */}
        <div style={{ overflowX: 'auto', borderRadius: '14px', border: '1px solid #d1dfd3' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ background: '#1b5e20', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '11px 14px' }}>System Module / Action</th>
                <th style={{ padding: '11px 14px' }}>Farm Owner</th>
                <th style={{ padding: '11px 14px', background: '#0038a8' }}>Barangay Official (BBO)</th>
                <th style={{ padding: '11px 14px' }}>City Vet / DA Admin</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((row, idx) => (
                <tr key={row.feature} style={{ background: idx % 2 === 0 ? '#ffffff' : '#f4f7f4', borderTop: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 14px', fontWeight: 700, color: '#1e293b' }}>{row.feature}</td>
                  {[row.farmOwner, row.barangay, row.cityVet].map((cell, cIdx) => (
                    <td key={cIdx} style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: cell.allowed ? '#2e7d32' : '#dc2626', fontWeight: 700 }}>
                        {cell.allowed ? <CheckCircle2 size={14} /> : cell.note.includes('City Vet') ? <Lock size={14} /> : <XCircle size={14} />}
                        <span>{cell.note}</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '0.78rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldAlert size={14} color="#ea580c" />
            <span>Backend routes under <code>/api/surveillance/*</code> enforce these exact capabilities with HTTP 403 guards.</span>
          </div>
          <button
            type="button"
            onClick={() => setRoleMatrixOpen(false)}
            style={{
              padding: '9px 20px',
              borderRadius: '10px',
              border: 'none',
              background: '#1b5e20',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.84rem',
            }}
          >
            Done &amp; Apply Role Scope
          </button>
        </div>
      </div>
    </div>
  )
}
