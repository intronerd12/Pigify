import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Activity,
  Award,
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react'
import { LUNA_BARANGAY_OPTIONS, useRole } from '../../context/RoleContext'

const ALERT_BADGE = {
  Normal: { bg: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' },
  Yellow: { bg: '#FEF3C7', color: '#B45309', border: '#F59E0B' },
  Orange: { bg: '#FFEDD5', color: '#EA580C', border: '#FB923C' },
  Red: { bg: '#FEE2E2', color: '#DC2626', border: '#FCA5A5' },
}

export default function PigInventoryPanel({
  owners = [],
  totals = {},
  cctvSyncLog = [],
  scopedNote = '',
  onRefresh,
  selectedBarangay = 'ALL',
  onBarangayChange,
}) {
  const { activeRole, assignedBarangay, capabilities, surveillanceFetch } = useRole()

  const [searchText, setSearchText] = useState('')
  const [healthFilter, setHealthFilter] = useState('ALL')
  const [detailOwner, setDetailOwner] = useState(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [creatingNew, setCreatingNew] = useState(false)
  const [saving, setSaving] = useState(false)

  const [formState, setFormState] = useState({
    ownerId: '',
    ownerFullName: '',
    farmName: '',
    contactNumber: '',
    email: '',
    barangayName: 'Barangay Barrientos',
    exactAddress: '',
    rsbsaNumber: '',
    farmPermitStatus: 'Active LGU-MAO Permit',
    piglets: 0,
    growers: 0,
    finishers: 0,
    sows: 0,
    boars: 0,
    largeWhite: 0,
    landrace: 0,
    duroc: 0,
    nativeBlackPig: 0,
    crossbreed: 0,
    underObservationCount: 0,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
  })

  const filteredOwners = useMemo(() => {
    return owners.filter((o) => {
      if (selectedBarangay && selectedBarangay !== 'ALL' && o.barangayName !== selectedBarangay) {
        return false
      }
      if (healthFilter === 'INFECTED' && o.infectedOrSuspectedCount === 0) return false
      if (healthFilter === 'OBSERVATION' && o.underObservationCount === 0) return false
      if (healthFilter === 'HEALTHY' && o.alertLevel !== 'Normal') return false
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase()
        const hay = `${o.ownerFullName} ${o.farmName} ${o.barangayName} ${o.rsbsaNumber}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [owners, selectedBarangay, healthFilter, searchText])

  const openEditModal = (owner) => {
    setCreatingNew(false)
    setFormState({
      ownerId: owner.ownerId,
      ownerFullName: owner.ownerFullName || '',
      farmName: owner.farmName || '',
      contactNumber: owner.contactNumber || '',
      email: owner.email || '',
      barangayName: owner.barangayName || 'Barangay Barrientos',
      exactAddress: owner.exactAddress || '',
      rsbsaNumber: owner.rsbsaNumber || '',
      farmPermitStatus: owner.farmPermitStatus || 'Active LGU-MAO Permit',
      piglets: owner.stages?.piglets ?? 0,
      growers: owner.stages?.growers ?? 0,
      finishers: owner.stages?.finishers ?? 0,
      sows: owner.stages?.sows ?? 0,
      boars: owner.stages?.boars ?? 0,
      largeWhite: owner.breeds?.largeWhite ?? 0,
      landrace: owner.breeds?.landrace ?? 0,
      duroc: owner.breeds?.duroc ?? 0,
      nativeBlackPig: owner.breeds?.nativeBlackPig ?? 0,
      crossbreed: owner.breeds?.crossbreed ?? 0,
      underObservationCount: owner.underObservationCount ?? 0,
      confirmedAsfCount: owner.confirmedAsfCount ?? 0,
      suspectedCount: owner.suspectedCount ?? 0,
      quarantinedCount: owner.quarantinedCount ?? 0,
      mortalityCount: owner.mortalityCount ?? 0,
    })
    setEditModalOpen(true)
  }

  const openCreateModal = () => {
    setCreatingNew(true)
    setFormState({
      ownerId: '',
      ownerFullName: '',
      farmName: '',
      contactNumber: '0917-555-0199',
      email: '',
      barangayName: activeRole === 'BARANGAY_OFFICIAL' ? assignedBarangay : 'Barangay Magallanes (Poblacion)',
      exactAddress: '',
      rsbsaNumber: `01-33-10-004-${Math.floor(100000 + Math.random() * 899999)}`,
      farmPermitStatus: 'Active LGU-MAO Permit',
      piglets: 5,
      growers: 6,
      finishers: 3,
      sows: 2,
      boars: 1,
      largeWhite: 7,
      landrace: 4,
      duroc: 2,
      nativeBlackPig: 4,
      crossbreed: 0,
      underObservationCount: 0,
      confirmedAsfCount: 0,
      suspectedCount: 0,
      quarantinedCount: 0,
      mortalityCount: 0,
    })
    setEditModalOpen(true)
  }

  const handleSaveForm = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ownerFullName: formState.ownerFullName,
        farmName: formState.farmName,
        contactNumber: formState.contactNumber,
        email: formState.email,
        barangayName: formState.barangayName,
        exactAddress: formState.exactAddress,
        rsbsaNumber: formState.rsbsaNumber,
        farmPermitStatus: formState.farmPermitStatus,
        stages: {
          piglets: Number(formState.piglets || 0),
          growers: Number(formState.growers || 0),
          finishers: Number(formState.finishers || 0),
          sows: Number(formState.sows || 0),
          boars: Number(formState.boars || 0),
        },
        breeds: {
          largeWhite: Number(formState.largeWhite || 0),
          landrace: Number(formState.landrace || 0),
          duroc: Number(formState.duroc || 0),
          nativeBlackPig: Number(formState.nativeBlackPig || 0),
          crossbreed: Number(formState.crossbreed || 0),
        },
        underObservationCount: Number(formState.underObservationCount || 0),
        confirmedAsfCount: Number(formState.confirmedAsfCount || 0),
        suspectedCount: Number(formState.suspectedCount || 0),
        quarantinedCount: Number(formState.quarantinedCount || 0),
        mortalityCount: Number(formState.mortalityCount || 0),
      }

      const url = creatingNew
        ? '/api/surveillance/owners'
        : `/api/surveillance/owners/${encodeURIComponent(formState.ownerId)}`

      const res = await surveillanceFetch(url, {
        method: creatingNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || 'RBAC: Permission denied or save failed')
        return
      }
      toast.success(creatingNew ? 'New Farm Owner & Pig Inventory registered!' : 'Pig Inventory updated cleanly!')
      setEditModalOpen(false)
      if (detailOwner && data?.owner && detailOwner.ownerId === data.owner.ownerId) {
        setDetailOwner(data.owner)
      }
      await onRefresh?.()
    } catch (err) {
      toast.error(err.message || 'Could not update inventory')
    } finally {
      setSaving(false)
    }
  }

  const handleSimulateCctvFlag = async (owner) => {
    try {
      const res = await surveillanceFetch('/api/surveillance/sync-cctv-flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: owner.ownerId,
          cameraId: owner.cameraIds?.[0] || 'CAM-02',
          pigId: `Pig #${Math.floor(1 + Math.random() * 12).toString().padStart(2, '0')}`,
          symptom: "CCTV Stage-2 Ear/Skin Erythema ('Pula sa Baboy')",
          confidence: 0.89,
          decision: 'flagged',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || 'Sync error')
      toast.success(`CCTV AI Flag synced: ${owner.farmName} Healthy count deducted & Observation updated.`)
      await onRefresh?.()
      if (detailOwner && detailOwner.ownerId === owner.ownerId && data.owner) {
        setDetailOwner(data.owner)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleCertifyOfficialAsf = async (owner) => {
    try {
      const res = await surveillanceFetch(`/api/surveillance/certify-asf/${encodeURIComponent(owner.ownerId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certifiedBy: 'Dr. Elena Ramos, DVM (City Veterinarian — DA Admin)',
          notes: 'Official RT-PCR & clinical lesion certification confirmed.',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || 'HTTP 403: Reserved strictly for City Veterinarian (CITY_VET_ADMIN).')
        return
      }
      toast.success(`Official DA/City Vet ASF Certification issued for ${owner.farmName}!`)
      await onRefresh?.()
      if (detailOwner && detailOwner.ownerId === owner.ownerId && data.owner) {
        setDetailOwner(data.owner)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* RBAC Scope Banner */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d1dfd3',
          borderLeft: `5px solid ${activeRole === 'BARANGAY_OFFICIAL' ? '#0038a8' : '#1b5e20'}`,
          borderRadius: '16px',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 6px 18px rgba(27, 94, 32, 0.05)',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1b5e20' }}>
            Swine Inventory &amp; Farm Owner Registry (RSBSA Linked)
          </div>
          <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '2px' }}>
            {scopedNote || 'Track headcounts by health status, growth stage, and Sus scrofa domesticus breed.'}
          </div>
        </div>

        {(activeRole === 'CITY_VET_ADMIN' || activeRole === 'BARANGAY_OFFICIAL') && (
          <button
            type="button"
            onClick={openCreateModal}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#1b5e20',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              padding: '9px 14px',
              fontWeight: 800,
              fontSize: '0.8rem',
            }}
          >
            <UserPlus size={15} />
            <span>Register Owner &amp; Piggery</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
          gap: '12px',
        }}
      >
        {[
          { label: 'Registered Owners', val: totals.ownersCount ?? owners.length, color: '#1b5e20', bg: '#e8f5e9' },
          { label: 'Total Swine Heads', val: totals.totalPigs ?? 0, color: '#1e293b', bg: '#ffffff' },
          { label: 'Healthy Baseline', val: totals.healthyCount ?? 0, color: '#2e7d32', bg: '#e8f5e9' },
          { label: 'Level 1 Observe', val: totals.underObservationCount ?? 0, color: '#d97706', bg: '#fffbeb' },
          { label: 'Infected / Suspected', val: totals.num_of_infections ?? 0, color: '#dc2626', bg: '#fef2f2' },
          { label: 'Quarantined / Mort.', val: `${totals.quarantinedCount ?? 0} / ${totals.mortalityCount ?? 0}`, color: '#ea580c', bg: '#fff7ed' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              background: kpi.bg,
              border: '1px solid #d1dfd3',
              borderRadius: '14px',
              padding: '12px 14px',
            }}
          >
            <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: '#475569' }}>
              {kpi.label}
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: kpi.color, marginTop: '4px' }}>
              {kpi.val}
            </div>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d1dfd3',
          borderRadius: '16px',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} color="#64748b" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter by Owner, Farm Name, Barangay, or RSBSA ID..."
            style={{
              width: '100%',
              padding: '8px 12px 8px 34px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#f4f7f4',
              color: '#1e293b',
              fontSize: '0.82rem',
            }}
          />
        </div>

        <select
          value={selectedBarangay}
          onChange={(e) => onBarangayChange?.(e.target.value)}
          disabled={activeRole === 'BARANGAY_OFFICIAL' || activeRole === 'FARM_OWNER'}
          style={{
            padding: '8px 12px',
            borderRadius: '9px',
            border: '1px solid #d1dfd3',
            background: '#ffffff',
            color: '#1e293b',
            fontWeight: 700,
            fontSize: '0.8rem',
          }}
        >
          <option value="ALL">All Barangays</option>
          {LUNA_BARANGAY_OPTIONS.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        <select
          value={healthFilter}
          onChange={(e) => setHealthFilter(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '9px',
            border: '1px solid #d1dfd3',
            background: '#ffffff',
            color: '#1e293b',
            fontWeight: 700,
            fontSize: '0.8rem',
          }}
        >
          <option value="ALL">All Health Statuses</option>
          <option value="INFECTED">Level 2/3 Infected &amp; Suspected</option>
          <option value="OBSERVATION">Level 1 Under Observation</option>
          <option value="HEALTHY">ASF-Free / Healthy Only</option>
        </select>
      </div>

      {/* Main Inventory Registry Table */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d1dfd3',
          borderRadius: '18px',
          overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(27, 94, 32, 0.06)',
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#1b5e20', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '12px 14px' }}>Owner &amp; Piggery (RSBSA)</th>
                <th style={{ padding: '12px 14px' }}>Barangay</th>
                <th style={{ padding: '12px 14px' }}>Total Pigs</th>
                <th style={{ padding: '12px 14px' }}>Health Breakdown</th>
                <th style={{ padding: '12px 14px' }}>Growth Stages</th>
                <th style={{ padding: '12px 14px' }}>Species / Breeds</th>
                <th style={{ padding: '12px 14px' }}>Infections &amp; Status</th>
                <th style={{ padding: '12px 14px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOwners.map((own, idx) => {
                const badge = ALERT_BADGE[own.alertLevel] || ALERT_BADGE.Normal
                return (
                  <tr
                    key={own.ownerId}
                    style={{
                      background: idx % 2 === 0 ? '#ffffff' : '#f4f7f4',
                      borderTop: '1px solid #e2e8f0',
                      verticalAlign: 'top',
                    }}
                  >
                    <td style={{ padding: '11px 14px', minWidth: '185px' }}>
                      <div style={{ fontWeight: 800, color: '#1b5e20' }}>{own.ownerFullName}</div>
                      <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.76rem' }}>{own.farmName}</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: '#0038a8', marginTop: '2px' }}>
                        RSBSA: {own.rsbsaNumber}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{own.contactNumber}</div>
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '140px' }}>
                      <div style={{ fontWeight: 700, color: '#1e293b' }}>{own.barangayName}</div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{own.farmPermitStatus}</div>
                    </td>

                    <td style={{ padding: '11px 14px', fontWeight: 800, fontSize: '0.96rem', color: '#1e293b' }}>
                      {own.totalPigs}
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '165px' }}>
                      <div style={{ color: '#2e7d32', fontWeight: 700 }}>Healthy: {own.healthyCount}</div>
                      <div style={{ color: '#d97706', fontWeight: 700 }}>Observe (L1): {own.underObservationCount}</div>
                      <div style={{ color: '#dc2626', fontWeight: 700 }}>Infected/Susp: {own.infectedOrSuspectedCount}</div>
                      <div style={{ color: '#64748b', fontSize: '0.7rem' }}>
                        Quarantined: {own.quarantinedCount} &bull; Mort: {own.mortalityCount}
                      </div>
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '155px', fontSize: '0.73rem', color: '#334155' }}>
                      <div>Piglets: <strong>{own.stages?.piglets ?? 0}</strong> &bull; Growers: <strong>{own.stages?.growers ?? 0}</strong></div>
                      <div>Finishers: <strong>{own.stages?.finishers ?? 0}</strong></div>
                      <div>Sows: <strong>{own.stages?.sows ?? 0}</strong> &bull; Boars: <strong>{own.stages?.boars ?? 0}</strong></div>
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '175px', fontSize: '0.72rem', color: '#334155' }}>
                      <div>Large White: <strong>{own.breeds?.largeWhite ?? 0}</strong> &bull; Landrace: <strong>{own.breeds?.landrace ?? 0}</strong></div>
                      <div>Duroc: <strong>{own.breeds?.duroc ?? 0}</strong> &bull; Native Pig: <strong>{own.breeds?.nativeBlackPig ?? 0}</strong></div>
                      <div>Crossbreed: <strong>{own.breeds?.crossbreed ?? 0}</strong></div>
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '145px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          fontWeight: 800,
                          fontSize: '0.72rem',
                        }}
                      >
                        {own.alertLevel} ({own.num_of_infections} inf.)
                      </span>
                      {own.officialLabCertified && (
                        <div style={{ marginTop: '4px', fontSize: '0.68rem', fontWeight: 800, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Award size={12} /> Vet Lab Certified
                        </div>
                      )}
                    </td>

                    <td style={{ padding: '11px 14px', minWidth: '185px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <button
                          type="button"
                          onClick={() => setDetailOwner(own)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: '7px',
                            border: '1px solid #d1dfd3',
                            background: '#f4f7f4',
                            color: '#1e293b',
                            fontWeight: 700,
                            fontSize: '0.72rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <Eye size={12} /> Detail Modal
                        </button>

                        {(capabilities.manageOwnPigInventory || activeRole === 'BARANGAY_OFFICIAL') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(own)}
                            style={{
                              padding: '5px 9px',
                              borderRadius: '7px',
                              border: '1px solid #fdb813',
                              background: '#fffbeb',
                              color: '#1e293b',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Edit3 size={12} /> Update Headcount
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSimulateCctvFlag(own)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: '7px',
                            border: '1px solid #fb923c',
                            background: '#fff7ed',
                            color: '#ea580c',
                            fontWeight: 700,
                            fontSize: '0.71rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <Video size={12} /> Sync CCTV AI Flag
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real-Time CCTV AI Inventory Deductions Log */}
      {cctvSyncLog.length > 0 && (
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fdb813',
            borderRadius: '14px',
            padding: '12px 16px',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1b5e20', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity size={14} />
            <span>Recent CCTV AI Inventory Flags &amp; Real-Time Headcount Deductions</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem', color: '#334155' }}>
            {cctvSyncLog.slice(0, 4).map((ev) => (
              <div key={ev.id}>
                &bull; <strong>{ev.farmName}</strong> ({ev.barangayName}) — {ev.pigId} on {ev.cameraId}: <strong>{ev.symptom}</strong> [{ev.decision}]
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner & Pig Detail Modal */}
      {detailOwner && (
        <div
          onClick={() => setDetailOwner(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10040,
            background: 'rgba(15, 23, 42, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '680px',
              background: '#ffffff',
              borderRadius: '20px',
              border: '2px solid #1b5e20',
              padding: '22px',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0038a8' }}>RSBSA ID: {detailOwner.rsbsaNumber}</div>
                <h3 style={{ margin: '2px 0', fontSize: '1.2rem', fontWeight: 800, color: '#1b5e20' }}>
                  {detailOwner.farmName}
                </h3>
                <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                  Owner: <strong>{detailOwner.ownerFullName}</strong> &bull; {detailOwner.exactAddress}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailOwner(null)}
                style={{ background: '#f4f7f4', border: '1px solid #d1dfd3', borderRadius: '8px', padding: '6px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px', fontSize: '0.8rem' }}>
              <div style={{ background: '#f4f7f4', padding: '10px 12px', borderRadius: '12px', border: '1px solid #d1dfd3' }}>
                <div style={{ fontWeight: 800, color: '#1b5e20', marginBottom: '4px' }}>Owner Profile</div>
                <div>Contact: {detailOwner.contactNumber}</div>
                <div>Email: {detailOwner.email}</div>
                <div>Permit: {detailOwner.farmPermitStatus}</div>
                <div>BBO Focal: {detailOwner.focalPerson}</div>
              </div>
              <div style={{ background: '#f4f7f4', padding: '10px 12px', borderRadius: '12px', border: '1px solid #d1dfd3' }}>
                <div style={{ fontWeight: 800, color: '#1b5e20', marginBottom: '4px' }}>Sus scrofa domesticus Breeds</div>
                <div>Large White: {detailOwner.breeds?.largeWhite ?? 0}</div>
                <div>Landrace: {detailOwner.breeds?.landrace ?? 0} &bull; Duroc: {detailOwner.breeds?.duroc ?? 0}</div>
                <div>Native / Phil. Black Pig: {detailOwner.breeds?.nativeBlackPig ?? 0}</div>
                <div>Crossbreed: {detailOwner.breeds?.crossbreed ?? 0}</div>
              </div>
            </div>

            {/* Official City Vet ASF Certification Action (Strictly RBAC Locked for Non-City Vet!) */}
            <div
              style={{
                background: detailOwner.officialLabCertified ? '#fef2f2' : '#fffbeb',
                border: `1px solid ${detailOwner.officialLabCertified ? '#fca5a5' : '#fdb813'}`,
                borderRadius: '12px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '0.78rem' }}>
                <div style={{ fontWeight: 800, color: '#1e293b' }}>
                  Clinical ASF Lab Confirmation Status:{' '}
                  {detailOwner.officialLabCertified ? (
                    <span style={{ color: '#dc2626' }}>CERTIFIED BY CITY VET</span>
                  ) : (
                    <span style={{ color: '#b45309' }}>PENDING VET CONFIRMATION</span>
                  )}
                </div>
                {detailOwner.certifiedBy && <div style={{ color: '#475569' }}>Certified by: {detailOwner.certifiedBy}</div>}
              </div>

              {capabilities.certifyOfficialAsfLab ? (
                <button
                  type="button"
                  onClick={() => handleCertifyOfficialAsf(detailOwner)}
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '9px',
                    padding: '8px 12px',
                    fontWeight: 800,
                    fontSize: '0.76rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ShieldAlert size={14} />
                  <span>Certify Official ASF Lab Result (City Vet)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCertifyOfficialAsf(detailOwner)}
                  style={{
                    background: '#e2e8f0',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    borderRadius: '9px',
                    padding: '8px 12px',
                    fontWeight: 800,
                    fontSize: '0.74rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Lock size={13} />
                  <span>City Vet Only (RBAC Locked)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Headcount Modal */}
      {editModalOpen && (
        <div
          onClick={() => setEditModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10045,
            background: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <form
            onSubmit={handleSaveForm}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '92vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '20px',
              border: '2px solid #fdb813',
              padding: '22px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontWeight: 800, color: '#1b5e20' }}>
                {creatingNew ? 'Register New Farm Owner & Pig Inventory' : `Update Inventory — ${formState.farmName}`}
              </h3>
              <button type="button" onClick={() => setEditModalOpen(false)} style={{ background: '#f4f7f4', border: '1px solid #d1dfd3', borderRadius: '8px', padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px', fontSize: '0.8rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                Owner Full Name
                <input required value={formState.ownerFullName} onChange={(e) => setFormState({ ...formState, ownerFullName: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                Piggery / Farm Name
                <input required value={formState.farmName} onChange={(e) => setFormState({ ...formState, farmName: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                Barangay
                <select value={formState.barangayName} disabled={activeRole === 'BARANGAY_OFFICIAL'} onChange={(e) => setFormState({ ...formState, barangayName: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  {LUNA_BARANGAY_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                RSBSA ID Number
                <input value={formState.rsbsaNumber} onChange={(e) => setFormState({ ...formState, rsbsaNumber: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                Contact Number
                <input value={formState.contactNumber} onChange={(e) => setFormState({ ...formState, contactNumber: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 700 }}>
                Permit Status
                <input value={formState.farmPermitStatus} onChange={(e) => setFormState({ ...formState, farmPermitStatus: e.target.value })} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
            </div>

            <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1b5e20', marginBottom: '6px' }}>Growth Stage Breakdown</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '12px', fontSize: '0.76rem' }}>
              {[
                ['piglets', 'Piglets'],
                ['growers', 'Growers'],
                ['finishers', 'Finishers'],
                ['sows', 'Sows'],
                ['boars', 'Boars'],
              ].map(([k, lbl]) => (
                <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                  {lbl}
                  <input type="number" min="0" value={formState[k]} onChange={(e) => setFormState({ ...formState, [k]: e.target.value })} style={{ padding: '6px 8px', borderRadius: '7px', border: '1px solid #cbd5e1' }} />
                </label>
              ))}
            </div>

            <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1b5e20', marginBottom: '6px' }}>Health &amp; Infection Counts (Healthy auto-reconciles from Total)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '14px', fontSize: '0.74rem' }}>
              {[
                ['underObservationCount', 'Observe (L1)'],
                ['suspectedCount', 'Suspected (L2)'],
                ['confirmedAsfCount', 'Confirmed ASF'],
                ['quarantinedCount', 'Quarantined'],
                ['mortalityCount', 'Mortality'],
              ].map(([k, lbl]) => (
                <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                  {lbl}
                  <input type="number" min="0" value={formState[k]} onChange={(e) => setFormState({ ...formState, [k]: e.target.value })} style={{ padding: '6px 8px', borderRadius: '7px', border: '1px solid #cbd5e1' }} />
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => setEditModalOpen(false)} style={{ padding: '9px 16px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#ffffff', fontWeight: 700 }}>
                Cancel
              </button>
              <button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: '9px', border: 'none', background: '#1b5e20', color: '#ffffff', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={15} />
                <span>{saving ? 'Saving...' : 'Save Registry Record'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
