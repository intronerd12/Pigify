import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ClipboardCheck, Lock, ShieldCheck, Users } from 'lucide-react'
import { LUNA_BARANGAY_OPTIONS, useRole } from '../../context/RoleContext'

export default function BarangayStatisticsPanel({
  barangays = [],
  citySummary = {},
  checkpoints = [],
  onSelectBarangayFilter,
  onRefresh,
}) {
  const { activeRole, assignedBarangay, capabilities, surveillanceFetch } = useRole()

  const [chkForm, setChkForm] = useState({
    barangayName: assignedBarangay || 'Barangay Barrientos',
    checkpointName: 'Barangay Biosecurity Footbath & Livestock Check',
    officerName: 'Barangay Biosecurity Officer (BBO)',
    complianceStatus: 'Quarantine Compliance Verified',
    disinfectantUsed: 'Virkon S 1.5% + Slaked Lime',
    vehiclesChecked: 8,
    notes: '',
  })
  const [submittingChk, setSubmittingChk] = useState(false)

  const barChartData = useMemo(
    () =>
      barangays.map((b) => ({
        name: b.barangayName.replace('Barangay ', ''),
        TotalSwine: b.totalPigs,
        Healthy: b.healthyCount,
        Infections: b.num_of_infections,
      })),
    [barangays]
  )

  const pieData = useMemo(() => {
    const agg = barangays.reduce(
      (acc, b) => {
        acc.healthy += b.healthyCount
        acc.watch += b.underObservationCount
        acc.suspected += b.suspectedCount
        acc.confirmed += b.confirmedAsfCount
        return acc
      },
      { healthy: 0, watch: 0, suspected: 0, confirmed: 0 }
    )
    return [
      { name: 'ASF-Free / Healthy', value: agg.healthy, color: '#2E7D32' },
      { name: 'Level 1 Watch', value: agg.watch, color: '#F59E0B' },
      { name: 'Level 2 Suspected', value: agg.suspected, color: '#EA580C' },
      { name: 'Level 3 Confirmed ASF', value: agg.confirmed, color: '#DC2626' },
    ].filter((d) => d.value > 0)
  }, [barangays])

  const handleLogCheckpoint = async (e) => {
    e.preventDefault()
    setSubmittingChk(true)
    try {
      const payload = {
        ...chkForm,
        barangayName: activeRole === 'BARANGAY_OFFICIAL' ? assignedBarangay : chkForm.barangayName,
      }
      const res = await surveillanceFetch('/api/surveillance/checkpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || 'RBAC: Permission denied for logging checkpoints.')
        return
      }
      toast.success('Barangay Biosecurity Checkpoint logged!')
      setChkForm((prev) => ({ ...prev, notes: '' }))
      await onRefresh?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmittingChk(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Municipal KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '12px',
        }}
      >
        {[
          { label: 'Barangays w/ Piggeries', val: citySummary.barangaysWithPiggeries ?? barangays.length, color: '#0038a8' },
          { label: 'Total Piggeries & Owners', val: citySummary.totalPiggeries ?? 0, color: '#1b5e20' },
          { label: 'Swine Population', val: citySummary.totalSwinePopulation ?? 0, color: '#1e293b' },
          { label: 'Active Infections', val: citySummary.totalActiveInfections ?? 0, color: '#dc2626' },
          { label: 'Affected Farms', val: citySummary.affectedFarms ?? 0, color: '#ea580c' },
          { label: 'City Morbidity Rate', val: `${citySummary.cityMorbidityRatePct ?? 0}%`, color: '#b45309' },
        ].map((k) => (
          <div
            key={k.label}
            style={{
              background: '#ffffff',
              border: '1px solid #d1dfd3',
              borderRadius: '14px',
              padding: '13px 15px',
              boxShadow: '0 4px 12px rgba(27, 94, 32, 0.05)',
            }}
          >
            <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: '#475569' }}>{k.label}</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: k.color, marginTop: '4px' }}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* Comparative Charts: Barangay Swine Population vs Infections + Herd Health Donut */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '18px',
        }}
      >
        <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '18px' }}>
          <div style={{ fontWeight: 800, color: '#1b5e20', marginBottom: '4px', fontSize: '0.96rem' }}>
            Swine Population vs. Active Infections by Barangay
          </div>
          <div style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '12px' }}>
            Comparative municipal monitoring across Luna, La Union Barangays with piggeries
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={barChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Healthy" name="Healthy Pigs" fill="#2E7D32" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Infections" name="Active Infections" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '18px' }}>
          <div style={{ fontWeight: 800, color: '#1b5e20', marginBottom: '4px', fontSize: '0.96rem' }}>
            City Herd Health &amp; Biosecurity Distribution
          </div>
          <div style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '12px' }}>
            Proportion of ASF-Free vs. Level 1/2/3 swine across monitored Barangays
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={56} outerRadius={92} paddingAngle={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Directory of All Barangays with Piggeries */}
      <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #d1dfd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', background: '#f4f7f4' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#1b5e20', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={17} color="#0038a8" />
              <span>Directory of All Barangays with Piggeries — Luna, La Union</span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#475569' }}>
              Click any Barangay row to filter the Free Leaflet Heatmap &amp; Pig Inventory to that Barangay.
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#1b5e20', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '11px 14px' }}>Barangay Name &amp; Biosecurity Focal Person</th>
                <th style={{ padding: '11px 14px' }}>Registered Piggeries &amp; Owners</th>
                <th style={{ padding: '11px 14px' }}>Total Swine Pop.</th>
                <th style={{ padding: '11px 14px' }}>Active Infections &amp; Affected Farms</th>
                <th style={{ padding: '11px 14px' }}>Morbidity Rate (%)</th>
                <th style={{ padding: '11px 14px' }}>Barangay Alert Status Badge</th>
              </tr>
            </thead>
            <tbody>
              {barangays.map((b, idx) => {
                const isAssigned = activeRole === 'BARANGAY_OFFICIAL' && b.barangayName === assignedBarangay
                return (
                  <tr
                    key={b.barangayName}
                    onClick={() => onSelectBarangayFilter?.(b.barangayName)}
                    style={{
                      cursor: 'pointer',
                      background: isAssigned ? '#eff6ff' : idx % 2 === 0 ? '#ffffff' : '#f4f7f4',
                      borderTop: '1px solid #e2e8f0',
                    }}
                  >
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 800, color: isAssigned ? '#0038a8' : '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{b.barangayName}</span>
                        {isAssigned && (
                          <span style={{ fontSize: '10px', background: '#0038a8', color: '#fff', padding: '1px 7px', borderRadius: '999px' }}>
                            ASSIGNED BARANGAY
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '2px' }}>
                        Focal: <strong>{b.focalPerson}</strong>
                      </div>
                    </td>
                    <td style={{ padding: '11px 14px', fontWeight: 700 }}>
                      {b.piggeriesCount} Piggeries / {b.ownersCount} Owners
                    </td>
                    <td style={{ padding: '11px 14px', fontWeight: 800, fontSize: '0.94rem' }}>{b.totalPigs}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{ fontWeight: 800, color: b.num_of_infections > 0 ? '#dc2626' : '#2e7d32' }}>
                        {b.num_of_infections} Active
                      </span>
                      <span style={{ color: '#64748b', marginLeft: '6px', fontSize: '0.73rem' }}>
                        ({b.affectedFarmsCount} Affected {b.affectedFarmsCount === 1 ? 'Farm' : 'Farms'})
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px', fontFamily: 'monospace', fontWeight: 800, color: b.morbidityRatePct > 10 ? '#dc2626' : '#1e293b' }}>
                      {b.morbidityRatePct}%
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: b.alertTone,
                          color: '#ffffff',
                          fontWeight: 800,
                          fontSize: '0.72rem',
                        }}
                      >
                        {b.alertBadge}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Barangay Biosecurity Checkpoints & Compliance Log */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '18px',
        }}
      >
        <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div style={{ fontWeight: 800, color: '#0038a8', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ClipboardCheck size={17} />
              <span>Log Barangay Biosecurity Checkpoint</span>
            </div>
            {!capabilities.logBiosecurityCheckpoints && (
              <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Lock size={12} /> BBO / Vet Only
              </span>
            )}
          </div>

          <form onSubmit={handleLogCheckpoint} style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem' }}>
            <select
              value={activeRole === 'BARANGAY_OFFICIAL' ? assignedBarangay : chkForm.barangayName}
              disabled={activeRole === 'BARANGAY_OFFICIAL' || !capabilities.logBiosecurityCheckpoints}
              onChange={(e) => setChkForm({ ...chkForm, barangayName: e.target.value })}
              style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            >
              {LUNA_BARANGAY_OPTIONS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <input
              placeholder="Checkpoint Location"
              disabled={!capabilities.logBiosecurityCheckpoints}
              value={chkForm.checkpointName}
              onChange={(e) => setChkForm({ ...chkForm, checkpointName: e.target.value })}
              style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input
                placeholder="Disinfectant Used"
                disabled={!capabilities.logBiosecurityCheckpoints}
                value={chkForm.disinfectantUsed}
                onChange={(e) => setChkForm({ ...chkForm, disinfectantUsed: e.target.value })}
                style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
              <input
                type="number"
                min="0"
                disabled={!capabilities.logBiosecurityCheckpoints}
                placeholder="Vehicles Checked"
                value={chkForm.vehiclesChecked}
                onChange={(e) => setChkForm({ ...chkForm, vehiclesChecked: e.target.value })}
                style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <textarea
              rows={2}
              disabled={!capabilities.logBiosecurityCheckpoints}
              placeholder="Compliance inspection notes (footbath verified, trader log checked)..."
              value={chkForm.notes}
              onChange={(e) => setChkForm({ ...chkForm, notes: e.target.value })}
              style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            <button
              type="submit"
              disabled={!capabilities.logBiosecurityCheckpoints || submittingChk}
              style={{
                padding: '9px 14px',
                borderRadius: '9px',
                border: 'none',
                background: capabilities.logBiosecurityCheckpoints ? '#0038a8' : '#cbd5e1',
                color: '#ffffff',
                fontWeight: 800,
              }}
            >
              {submittingChk ? 'Logging...' : 'Submit Barangay Checkpoint Inspection'}
            </button>
          </form>
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #d1dfd3', borderRadius: '18px', padding: '18px' }}>
          <div style={{ fontWeight: 800, color: '#1b5e20', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <ShieldCheck size={17} />
            <span>Verified Barangay Biosecurity Checkpoint Log</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '230px', overflowY: 'auto' }}>
            {checkpoints.map((cp) => (
              <div
                key={cp.id}
                style={{
                  background: '#f4f7f4',
                  border: '1px solid #d1dfd3',
                  borderLeft: '4px solid #0038a8',
                  borderRadius: '10px',
                  padding: '9px 12px',
                  fontSize: '0.76rem',
                }}
              >
                <div style={{ fontWeight: 800, color: '#1e293b' }}>
                  {cp.checkpointName} &mdash; <span style={{ color: '#0038a8' }}>{cp.barangayName}</span>
                </div>
                <div style={{ color: '#475569', marginTop: '2px' }}>
                  Status: <strong style={{ color: '#2e7d32' }}>{cp.complianceStatus}</strong> &bull; Vehicles: <strong>{cp.vehiclesChecked}</strong>
                </div>
                {cp.notes && <div style={{ color: '#334155', marginTop: '3px' }}>{cp.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
