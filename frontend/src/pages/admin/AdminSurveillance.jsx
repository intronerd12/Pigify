import React, { useCallback, useEffect, useState } from 'react'
import { Database, Flame, Layers, ShieldCheck, Users } from 'lucide-react'
import { useRole } from '../../context/RoleContext'
import AsfLeafletHeatmap from '../../components/map/AsfLeafletHeatmap'
import PigInventoryPanel from '../../components/surveillance/PigInventoryPanel'
import BarangayStatisticsPanel from '../../components/surveillance/BarangayStatisticsPanel'
import DatasetExplorerPanel from '../../components/surveillance/DatasetExplorerPanel'

export default function AdminSurveillance({ section = 'heatmap' }) {
  const { activeRole, assignedBarangay, roleMeta, setRoleMatrixOpen, surveillanceFetch } = useRole()
  const [selectedBarangay, setSelectedBarangay] = useState('ALL')
  const [heatmapData, setHeatmapData] = useState({ markers: [], barangaysWithPiggeries: [], allBarangayNames: [], center: { lat: 16.853, lng: 120.3802 } })
  const [ownersPayload, setOwnersPayload] = useState({ owners: [], totals: {}, cctvSyncLog: [], scopedNote: '' })
  const [barangaysPayload, setBarangaysPayload] = useState({ barangays: [], citySummary: {}, checkpoints: [] })
  const [datasetPayload, setDatasetPayload] = useState({ records: [], summary: {} })
  const [loading, setLoading] = useState(true)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [hRes, oRes, bRes, dRes] = await Promise.all([
        surveillanceFetch(`/api/surveillance/heatmap?barangay=${encodeURIComponent(selectedBarangay)}`),
        surveillanceFetch('/api/surveillance/owners'),
        surveillanceFetch('/api/surveillance/barangays'),
        surveillanceFetch('/api/surveillance/dataset'),
      ])
      if (hRes.ok) setHeatmapData(await hRes.json())
      if (oRes.ok) setOwnersPayload(await oRes.json())
      if (bRes.ok) setBarangaysPayload(await bRes.json())
      if (dRes.ok) setDatasetPayload(await dRes.json())
    } catch (err) {
      console.warn('[AdminSurveillance] load error:', err?.message)
    } finally {
      setLoading(false)
    }
  }, [surveillanceFetch, selectedBarangay])

  useEffect(() => {
    loadAll()
  }, [loadAll, activeRole, assignedBarangay])

  const TITLES = {
    heatmap: {
      title: 'Free OpenStreetMap + Leaflet ASF Infection Heatmap',
      sub: 'Department of Agriculture Biosecurity GIS — plot by confirmed & suspected piggery infections with 0 API key.',
      icon: Flame,
    },
    inventory: {
      title: 'Pig Inventory & RSBSA Farm Owner Registry',
      sub: 'Live headcount tracking across health status, growth stage, and Sus scrofa domesticus breeds.',
      icon: Users,
    },
    barangays: {
      title: 'Barangay Piggery Statistics & Surveillance Directory',
      sub: 'Per-Barangay swine population, infection counts, morbidity rate %, and LGU biosecurity checkpoints.',
      icon: Layers,
    },
    dataset: {
      title: 'Self-Owned Database & Dual Annotations Explorer',
      sub: 'Verified Pigify Local DB field captures annotated by species/breed and 6 ASF clinical symptom classes.',
      icon: Database,
    },
  }

  const meta = TITLES[section] || TITLES.heatmap
  const IconComp = meta.icon

  return (
    <div className="admin-shell-page">
      <div className="admin-hero" style={{ background: 'linear-gradient(135deg, #e8f5e9 0%, #ffffff 100%)', borderColor: '#c8e6c9' }}>
        <div>
          <h1 className="admin-hero-title" style={{ color: '#1b5e20' }}>
            <IconComp size={24} color="#1b5e20" />
            <span>{meta.title}</span>
          </h1>
          <p className="admin-hero-sub">{meta.sub}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setRoleMatrixOpen(true)}
            style={{
              background: roleMeta.color,
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              padding: '9px 14px',
              fontWeight: 800,
              fontSize: '0.8rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShieldCheck size={15} />
            <span>Role: {roleMeta.badgeLabel}</span>
          </button>
          <button
            type="button"
            onClick={loadAll}
            style={{
              background: '#fdb813',
              color: '#1e293b',
              border: '1px solid #b45309',
              borderRadius: '10px',
              padding: '9px 14px',
              fontWeight: 800,
              fontSize: '0.8rem',
            }}
          >
            {loading ? 'Syncing...' : 'Refresh Telemetry'}
          </button>
        </div>
      </div>

      {section === 'heatmap' && (
        <AsfLeafletHeatmap
          markers={heatmapData.markers || []}
          barangays={heatmapData.barangaysWithPiggeries || []}
          center={heatmapData.center}
          selectedBarangay={selectedBarangay}
          onBarangayFilterChange={setSelectedBarangay}
          activeRole={activeRole}
          assignedBarangay={assignedBarangay}
          allBarangayNames={heatmapData.allBarangayNames || []}
        />
      )}

      {section === 'inventory' && (
        <PigInventoryPanel
          owners={ownersPayload.owners || []}
          totals={ownersPayload.totals || {}}
          cctvSyncLog={ownersPayload.cctvSyncLog || []}
          scopedNote={ownersPayload.scopedNote}
          selectedBarangay={selectedBarangay}
          onBarangayChange={setSelectedBarangay}
          onRefresh={loadAll}
        />
      )}

      {section === 'barangays' && (
        <BarangayStatisticsPanel
          barangays={barangaysPayload.barangays || []}
          citySummary={barangaysPayload.citySummary || {}}
          checkpoints={barangaysPayload.checkpoints || []}
          onSelectBarangayFilter={setSelectedBarangay}
          onRefresh={loadAll}
        />
      )}

      {section === 'dataset' && (
        <DatasetExplorerPanel
          records={datasetPayload.records || []}
          summary={datasetPayload.summary || {}}
          onRefresh={loadAll}
        />
      )}
    </div>
  )
}
