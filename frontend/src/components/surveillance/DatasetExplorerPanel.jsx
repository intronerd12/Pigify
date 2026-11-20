import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Camera,
  CheckCircle2,
  Database,
  Eye,
  Lock,
  Plus,
  Tag,
  X,
} from 'lucide-react'
import { API_BASE_URL } from '../../config/api'
import { useRole } from '../../context/RoleContext'

const DISEASE_CLASSES = [
  'ASF_Erythema_Ears',
  'ASF_Erythema_Snout_Abdomen',
  'ASF_Cyanosis_Purple_Patch',
  'ASF_Hemorrhagic_Lesions',
  'Behavioral_Lethargy_Recumbency',
  'Healthy_Swine',
]

const BREED_CLASSES = ['Large White', 'Landrace', 'Duroc', 'Native Pig']

function resolveMediaUrl(record) {
  if (!record?.imageUrl) return '/landing/swine-health-scan.jpg'
  if (record.imageUrl.startsWith('/api/')) {
    return `${API_BASE_URL}${record.imageUrl}`
  }
  return record.imageUrl
}

export default function DatasetExplorerPanel({
  records = [],
  summary = {},
  onRefresh,
}) {
  const { capabilities, surveillanceFetch } = useRole()

  const [sourceFilter, setSourceFilter] = useState('ALL')
  const [breedFilter, setBreedFilter] = useState('ALL')
  const [diseaseFilter, setDiseaseFilter] = useState('ALL')
  const [showBoxes, setShowBoxes] = useState(true)
  const [showSpeciesBox, setShowSpeciesBox] = useState(true)
  const [showDiseaseBox, setShowDiseaseBox] = useState(true)
  const [selectedRecord, setSelectedRecord] = useState(null)

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [newForm, setNewForm] = useState({
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    farmLocation: 'Brgy. Barrientos Backyard Pen',
    barangayName: 'Barangay Barrientos, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'Axel Jillian Bumatay',
    breedClass: 'Native Pig',
    diseaseClass: 'ASF_Erythema_Ears',
    notes: '',
  })

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (sourceFilter !== 'ALL' && r.sourceOrigin !== sourceFilter) return false
      if (breedFilter !== 'ALL' && r.breedClass !== breedFilter) return false
      if (diseaseFilter !== 'ALL' && r.diseaseClass !== diseaseFilter) return false
      return true
    })
  }, [records, sourceFilter, breedFilter, diseaseFilter])

  const activePreview = selectedRecord || filteredRecords[0] || null

  const handleCreateRecord = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await surveillanceFetch('/api/surveillance/dataset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newForm),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || 'RBAC: Only CITY_VET_ADMIN can add curated dataset records.')
        return
      }
      toast.success(`Saved ${data.record?.sampleCode} to Pigify Local DB!`)
      setAddModalOpen(false)
      setSelectedRecord(data.record)
      await onRefresh?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Provenance Summary Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 100%)',
          color: '#ffffff',
          borderRadius: '18px',
          padding: '18px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '1rem' }}>
            <Database size={18} color="#fdb813" />
            <span>Self-Owned Database &amp; Dual Annotations Explorer (Pigify Local DB)</span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#dcfce7', marginTop: '4px' }}>
            Proves image provenance &ldquo;Database na galing satin&rdquo;: stores both <strong>Sus scrofa domesticus breed bboxes</strong> and <strong>clinical lesion polygon masks</strong> linked to our YOLO pipeline.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid #fdb813', borderRadius: '10px', padding: '6px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.66rem', color: '#fde68a', fontWeight: 800 }}>OUR OWN LOCAL CAPTURES</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{summary.ownedLocalCaptures ?? 10} Records</div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: '10px', padding: '6px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.66rem', color: '#e2e8f0', fontWeight: 800 }}>ROBOFLOW / AUGMENTED REF</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{summary.referenceAugmented ?? 2} Records</div>
          </div>

          {capabilities.manageCustomDataset ? (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              style={{
                background: '#fdb813',
                color: '#1e293b',
                border: 'none',
                borderRadius: '10px',
                padding: '9px 14px',
                fontWeight: 800,
                fontSize: '0.78rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Plus size={14} /> Add Annotated Capture
            </button>
          ) : (
            <span style={{ background: 'rgba(15,23,42,0.45)', borderRadius: '9px', padding: '7px 11px', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Lock size={13} /> City Vet Only to Mutate DB
            </span>
          )}
        </div>
      </div>

      {/* Filters & Annotation Overlay Toggles */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d1dfd3',
          borderRadius: '16px',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            style={{ padding: '7px 11px', borderRadius: '8px', border: '1px solid #d1dfd3', fontWeight: 700, fontSize: '0.78rem' }}
          >
            <option value="ALL">All Database Sources ({records.length})</option>
            <option value="Pigify Local Farm Field Capture (Owned Dataset)">Our Own Local Captures (Pigify Local DB)</option>
            <option value="Augmented / Roboflow Reference">Augmented / Roboflow Reference</option>
          </select>

          <select
            value={breedFilter}
            onChange={(e) => setBreedFilter(e.target.value)}
            style={{ padding: '7px 11px', borderRadius: '8px', border: '1px solid #d1dfd3', fontWeight: 700, fontSize: '0.78rem' }}
          >
            <option value="ALL">All Swine Breeds</option>
            {BREED_CLASSES.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={diseaseFilter}
            onChange={(e) => setDiseaseFilter(e.target.value)}
            style={{ padding: '7px 11px', borderRadius: '8px', border: '1px solid #d1dfd3', fontWeight: 700, fontSize: '0.78rem' }}
          >
            <option value="ALL">All Clinical Classes</option>
            {DISEASE_CLASSES.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.76rem', fontWeight: 700 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
            <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} style={{ accentColor: '#1b5e20' }} />
            <span>Overlay BBoxes &amp; Masks</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: '#0038a8' }}>
            <input type="checkbox" checked={showSpeciesBox} onChange={(e) => setShowSpeciesBox(e.target.checked)} disabled={!showBoxes} />
            <span>Species Class</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: '#dc2626' }}>
            <input type="checkbox" checked={showDiseaseBox} onChange={(e) => setShowDiseaseBox(e.target.checked)} disabled={!showBoxes} />
            <span>Disease ROI</span>
          </label>
        </div>
      </div>

      {/* Main Split: Interactive Inspector Canvas + Record Catalog */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(320px, 1.15fr) minmax(300px, 1fr)',
          gap: '18px',
          alignItems: 'start',
        }}
      >
        {/* Left: High-Res Interactive Annotation Canvas */}
        {activePreview ? (
          <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '16px', boxShadow: '0 8px 24px rgba(27, 94, 32, 0.07)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              <div>
                <span style={{ fontFamily: 'monospace', fontSize: '0.74rem', fontWeight: 800, color: '#0038a8' }}>
                  {activePreview.sampleCode}
                </span>
                <div style={{ fontWeight: 800, fontSize: '0.96rem', color: '#1b5e20' }}>
                  {activePreview.speciesScientific} &bull; {activePreview.breedClass}
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: activePreview.sourceOrigin.includes('Owned') ? '#e8f5e9' : '#fffbeb',
                  color: activePreview.sourceOrigin.includes('Owned') ? '#1b5e20' : '#b45309',
                  border: `1px solid ${activePreview.sourceOrigin.includes('Owned') ? '#2e7d32' : '#fdb813'}`,
                }}
              >
                {activePreview.sourceOrigin}
              </span>
            </div>

            {/* Image + SVG Dual BBox & Polygon Overlay */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '16 / 10',
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#0f172a',
                border: '1px solid #d1dfd3',
              }}
            >
              <img
                src={resolveMediaUrl(activePreview)}
                alt={activePreview.sampleCode}
                onError={(e) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src = activePreview.fallbackImageUrl || '/landing/swine-health-scan.jpg'
                }}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />

              {showBoxes && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                >
                  {(activePreview.annotations || []).map((ann, aIdx) => {
                    const isSpecies = ann.type === 'species_breed'
                    if (isSpecies && !showSpeciesBox) return null
                    if (!isSpecies && !showDiseaseBox) return null
                    const [x, y, w, h] = ann.bboxPct || [15, 15, 60, 60]
                    const strokeColor = isSpecies ? '#fdb813' : ann.label === 'Healthy_Swine' ? '#2e7d32' : '#dc2626'
                    const polyPts = Array.isArray(ann.polygonPct) ? ann.polygonPct.map((p) => p.join(',')).join(' ') : ''
                    return (
                      <g key={aIdx}>
                        {polyPts && (
                          <polygon
                            points={polyPts}
                            fill={ann.label === 'Healthy_Swine' ? 'rgba(46, 125, 50, 0.22)' : 'rgba(220, 38, 38, 0.28)'}
                            stroke={strokeColor}
                            strokeWidth="0.6"
                            strokeDasharray="1.5 1"
                          />
                        )}
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="0.85"
                        />
                        <rect x={x} y={Math.max(0, y - 5.2)} width={Math.min(72, ann.label.length * 1.45 + 4)} height="5.2" fill={strokeColor} />
                        <text
                          x={x + 1.2}
                          y={Math.max(3.6, y - 1.4)}
                          fill={isSpecies ? '#1e293b' : '#ffffff'}
                          fontSize="3.1"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {ann.label}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              )}
            </div>

            {/* Capture Metadata & Coordinates */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px', fontSize: '0.76rem', color: '#334155', background: '#f4f7f4', padding: '10px 12px', borderRadius: '12px', border: '1px solid #d1dfd3' }}>
              <div>Capture Date: <strong>{activePreview.captureDate}</strong></div>
              <div>Camera Angle: <strong>{activePreview.cameraAngle}</strong> ({activePreview.imageResolution})</div>
              <div>Farm Site: <strong>{activePreview.farmLocation}</strong></div>
              <div>Annotated By: <strong>{activePreview.annotatedBy}</strong></div>
              <div>Vet Audit: <strong>{activePreview.verifiedByVet}</strong></div>
              <div>Clinical Class: <strong style={{ color: activePreview.diseaseClass === 'Healthy_Swine' ? '#2e7d32' : '#dc2626' }}>{activePreview.diseaseClass}</strong></div>
            </div>
            {activePreview.notes && (
              <div style={{ marginTop: '8px', fontSize: '0.78rem', color: '#475569' }}>
                <Tag size={12} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                {activePreview.notes}
              </div>
            )}
          </div>
        ) : (
          <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '24px', textAlign: 'center', color: '#64748b' }}>
            No dataset samples match current filter criteria.
          </div>
        )}

        {/* Right: Annotated Dataset Records List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '560px', overflowY: 'auto' }}>
          {filteredRecords.map((rec) => {
            const isSelected = activePreview?.id === rec.id
            const isOwned = rec.sourceOrigin.includes('Owned')
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => setSelectedRecord(rec)}
                style={{
                  textAlign: 'left',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: '14px',
                  background: isSelected ? '#e8f5e9' : '#ffffff',
                  border: isSelected ? '2px solid #1b5e20' : '1px solid #d1dfd3',
                  width: '100%',
                }}
              >
                <img
                  src={resolveMediaUrl(rec)}
                  alt={rec.sampleCode}
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = rec.fallbackImageUrl || '/landing/swine-health-scan.jpg'
                  }}
                  style={{ width: '74px', height: '56px', objectFit: 'cover', borderRadius: '9px', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontFamily: 'monospace', fontSize: '0.72rem', fontWeight: 800, color: '#0038a8' }}>{rec.sampleCode}</span>
                    <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: isOwned ? '#fdb813' : '#e2e8f0', color: '#1e293b' }}>
                      {isOwned ? 'LOCAL CAPTURE' : 'REF'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {rec.diseaseClass}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#475569' }}>
                    Breed: <strong>{rec.breedClass}</strong> &bull; {rec.cameraAngle}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* City Vet Only Add Annotated Sample Modal */}
      {addModalOpen && (
        <div
          onClick={() => setAddModalOpen(false)}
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
            onSubmit={handleCreateRecord}
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '580px', background: '#ffffff', borderRadius: '18px', border: '2px solid #1b5e20', padding: '20px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontWeight: 800, color: '#1b5e20', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Camera size={17} /> Add Pigify Local DB Annotated Sample
              </h3>
              <button type="button" onClick={() => setAddModalOpen(false)} style={{ background: '#f4f7f4', border: '1px solid #d1dfd3', borderRadius: '7px', padding: '5px' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.78rem', marginBottom: '12px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Source Origin
                <select value={newForm.sourceOrigin} onChange={(e) => setNewForm({ ...newForm, sourceOrigin: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <option value="Pigify Local Farm Field Capture (Owned Dataset)">Pigify Local Farm Field Capture (Owned Dataset)</option>
                  <option value="Augmented / Roboflow Reference">Augmented / Roboflow Reference</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Camera Angle
                <select value={newForm.cameraAngle} onChange={(e) => setNewForm({ ...newForm, cameraAngle: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <option value="Close-Up Feeder">Close-Up Feeder</option>
                  <option value="Overhead">Overhead</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Swine Breed (Sus scrofa domesticus)
                <select value={newForm.breedClass} onChange={(e) => setNewForm({ ...newForm, breedClass: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  {BREED_CLASSES.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Disease / Symptom Class
                <select value={newForm.diseaseClass} onChange={(e) => setNewForm({ ...newForm, diseaseClass: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  {DISEASE_CLASSES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Farm Location
                <input required value={newForm.farmLocation} onChange={(e) => setNewForm({ ...newForm, farmLocation: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontWeight: 700 }}>
                Annotated By (Team Member)
                <input required value={newForm.annotatedBy} onChange={(e) => setNewForm({ ...newForm, annotatedBy: e.target.value })} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </label>
            </div>
            <textarea
              rows={2}
              placeholder="Annotation clinical notes & lighting notes..."
              value={newForm.notes}
              onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
              style={{ width: '100%', padding: '7px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '12px', fontSize: '0.78rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setAddModalOpen(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}>Cancel</button>
              <button type="submit" disabled={submitting} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#1b5e20', color: '#fff', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <CheckCircle2 size={14} /> {submitting ? 'Saving...' : 'Commit Annotation to Local DB'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
