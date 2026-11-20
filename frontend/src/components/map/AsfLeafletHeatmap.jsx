import React, { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { HeatLayer } from 'leaflet.heat'
import 'leaflet/dist/leaflet.css'
import { Flame, Layers, MapPin, Shield } from 'lucide-react'

const ALERT_COLORS = {
  Normal: '#2E7D32',
  Yellow: '#F59E0B',
  Orange: '#EA580C',
  Red: '#DC2626',
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 100% Free Interactive ASF Infection Heatmap using Leaflet + OpenStreetMap + leaflet.heat (HeatLayer)
 * Zero API Key Required.
 */
export default function AsfLeafletHeatmap({
  markers = [],
  barangays = [],
  center = { lat: 16.853, lng: 120.3802 },
  selectedBarangay = 'ALL',
  onBarangayFilterChange,
  onSelectOwner,
  activeRole = 'CITY_VET_ADMIN',
  assignedBarangay = '',
  allBarangayNames = [],
}) {
  const mapElRef = useRef(null)
  const mapRef = useRef(null)
  const heatLayerRef = useRef(null)
  const markerGroupRef = useRef(null)
  const circleGroupRef = useRef(null)

  const [showHeatmap, setShowHeatmap] = useState(true)
  const [showPins, setShowPins] = useState(true)
  const [showBarangayCircles, setShowBarangayCircles] = useState(true)
  const [mapViewportTick, setMapViewportTick] = useState(0)

  // Initialize free OpenStreetMap Leaflet map instance with ResizeObserver guard for tabs
  useEffect(() => {
    const el = mapElRef.current
    if (!el || mapRef.current) return undefined

    const map = L.map(el, {
      center: [center.lat || 16.853, center.lng || 120.3802],
      zoom: 13,
      minZoom: 11,
      maxZoom: 18,
      scrollWheelZoom: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors | DA-Pigify Free GIS',
      maxZoom: 19,
    }).addTo(map)

    markerGroupRef.current = L.layerGroup().addTo(map)
    circleGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    const refreshMapLayout = () => {
      try {
        map.invalidateSize()
        heatLayerRef.current?.redraw?.()
        setMapViewportTick((t) => t + 1)
      } catch {
        // Ignore teardown size errors
      }
    }

    const tId = setTimeout(refreshMapLayout, 180)
    let ro
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        refreshMapLayout()
      })
      ro.observe(el)
    }

    return () => {
      clearTimeout(tId)
      if (ro) ro.disconnect()
      try {
        map.remove()
      } catch {
        // Ignore teardown race condition on hot reload
      }
      mapRef.current = null
      heatLayerRef.current = null
      markerGroupRef.current = null
      circleGroupRef.current = null
    }
  }, [center.lat, center.lng])

  const filteredMarkers = useMemo(() => {
    if (!selectedBarangay || selectedBarangay === 'ALL') return markers
    return markers.filter((m) => m.barangayName === selectedBarangay)
  }, [markers, selectedBarangay])

  // Render heatmap intensity, piggery markers & barangay circles cleanly on updates
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // 1. Update Heat Layer: weight = confirmedAsfCount * 1.0 + suspectedCount * 0.6
    if (heatLayerRef.current) {
      try {
        map.removeLayer(heatLayerRef.current)
      } catch {
        // Ignore removed layer cleanup error
      }
      heatLayerRef.current = null
    }

    const size = map.getSize()
    if (showHeatmap && size.x > 0 && size.y > 0) {
      const heatTuples = filteredMarkers
        .map((m) => {
          const weight = Number(m.confirmedAsfCount || 0) * 1.0 + Number(m.suspectedCount || 0) * 0.6
          const baseHeat =
            weight > 0
              ? Math.min(1.0, 0.35 + weight * 0.18)
              : Number(m.underObservationCount || 0) > 0
                ? 0.25
                : 0
          return baseHeat > 0 ? [Number(m.latitude), Number(m.longitude), baseHeat] : null
        })
        .filter(Boolean)

      if (heatTuples.length > 0) {
        try {
          const layer = new HeatLayer(heatTuples, {
            radius: 48,
            blur: 30,
            minOpacity: 0.38,
            maxZoom: 16,
            max: 1.0,
            gradient: {
              0.2: '#2e7d32',
              0.45: '#fdb813',
              0.7: '#ea580c',
              0.95: '#dc2626',
            },
          })
          layer.addTo(map)
          heatLayerRef.current = layer
        } catch (err) {
          console.warn('[AsfLeafletHeatmap] HeatLayer render notice:', err?.message)
        }
      }
    }

    // 2. Update Barangay Boundary Circles
    const cGroup = circleGroupRef.current
    if (cGroup) {
      cGroup.clearLayers()
      if (showBarangayCircles) {
        const displayBrgys =
          selectedBarangay && selectedBarangay !== 'ALL'
            ? barangays.filter((b) => b.barangayName === selectedBarangay)
            : barangays

        displayBrgys.forEach((b) => {
          if (!Number.isFinite(Number(b.centerLat)) || !Number.isFinite(Number(b.centerLng))) return
          const isAssigned = activeRole === 'BARANGAY_OFFICIAL' && b.barangayName === assignedBarangay
          const circleColor =
            b.confirmedAsfCount > 0
              ? '#dc2626'
              : b.suspectedCount > 0
                ? '#ea580c'
                : isAssigned
                  ? '#0038a8'
                  : '#2e7d32'

          const circle = L.circle([b.centerLat, b.centerLng], {
            radius: isAssigned ? 560 : 420,
            color: isAssigned ? '#0038a8' : circleColor,
            weight: isAssigned ? 2.8 : 1.6,
            dashArray: isAssigned ? '6 4' : b.isSummaryOnly ? '4 4' : undefined,
            fillColor: circleColor,
            fillOpacity: b.confirmedAsfCount > 0 ? 0.14 : 0.06,
          })

          circle.bindTooltip(
            `<strong>${escapeHtml(b.barangayName)}</strong><br/>` +
              `Piggeries: ${b.piggeriesCount} &bull; Swine: ${b.totalPigs} &bull; Infections: ${b.num_of_infections}`,
            { sticky: true }
          )
          circle.addTo(cGroup)
        })
      }
    }

    // 3. Update Interactive Piggery Markers + Popups
    const mGroup = markerGroupRef.current
    if (mGroup) {
      mGroup.clearLayers()
      if (showPins) {
        filteredMarkers.forEach((m) => {
          if (!Number.isFinite(Number(m.latitude)) || !Number.isFinite(Number(m.longitude))) return
          const color = ALERT_COLORS[m.alertLevel] || '#2E7D32'
          const marker = L.circleMarker([Number(m.latitude), Number(m.longitude)], {
            radius: m.alertLevel === 'Red' ? 11 : m.alertLevel === 'Orange' ? 10 : 8.5,
            color: '#ffffff',
            weight: 2.5,
            fillColor: color,
            fillOpacity: 0.96,
          })

          const popupHtml = `
            <div style="font-family: 'Manrope', sans-serif; min-width: 225px; color: #1e293b;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
                <span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:${color};color:#fff;text-transform:uppercase;">
                  ${escapeHtml(m.alertLevel)} Alert
                </span>
                <span style="font-size:10px;font-family:monospace;color:#0038a8;font-weight:700;">
                  ${escapeHtml(m.rsbsaNumber || '')}
                </span>
              </div>
              <div style="font-weight:800;font-size:13px;color:#1b5e20;">${escapeHtml(m.farmName)}</div>
              <div style="font-size:11.5px;color:#475569;margin-bottom:6px;">
                Owner: <strong>${escapeHtml(m.ownerFullName)}</strong><br/>
                Location: <strong>${escapeHtml(m.barangayName)}</strong>
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#f4f7f4;border:1px solid #d1dfd3;border-radius:8px;padding:6px;text-align:center;font-size:10.5px;">
                <div><div style="color:#2e7d32;font-weight:800;font-size:13px;">${m.healthyCount}</div>Healthy</div>
                <div><div style="color:#d97706;font-weight:800;font-size:13px;">${m.underObservationCount}</div>Observe</div>
                <div><div style="color:#dc2626;font-weight:800;font-size:13px;">${m.infectedOrSuspectedCount}</div>Infected</div>
              </div>
              <div style="margin-top:7px;font-size:11px;display:flex;justify-content:space-between;align-items:center;">
                <span>Total Pigs: <strong>${m.totalPigs}</strong></span>
                <span style="color:#dc2626;font-weight:800;">Infections: ${m.num_of_infections}</span>
              </div>
            </div>
          `

          marker.bindPopup(popupHtml)
          marker.on('click', () => {
            onSelectOwner?.(m)
          })
          marker.addTo(mGroup)
        })
      }
    }

    // Smooth pan/fit bounds when filtered
    if (filteredMarkers.length > 0 && selectedBarangay && selectedBarangay !== 'ALL') {
      const target = filteredMarkers[0]
      map.flyTo([Number(target.latitude), Number(target.longitude)], 14, { duration: 0.6 })
    } else if (!selectedBarangay || selectedBarangay === 'ALL') {
      map.flyTo([center.lat || 16.853, center.lng || 120.3802], 13, { duration: 0.5 })
    }
  }, [
    filteredMarkers,
    barangays,
    selectedBarangay,
    showHeatmap,
    showPins,
    showBarangayCircles,
    mapViewportTick,
    center.lat,
    center.lng,
    activeRole,
    assignedBarangay,
    onSelectOwner,
  ])

  const barangayDropdownList =
    allBarangayNames.length > 0
      ? allBarangayNames
      : Array.from(new Set(barangays.map((b) => b.barangayName)))

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #d1dfd3',
        borderRadius: '20px',
        overflow: 'hidden',
        boxShadow: '0 10px 28px rgba(27, 94, 32, 0.08)',
      }}
    >
      {/* Map Header Controls */}
      <div
        style={{
          padding: '14px 18px',
          background: 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 100%)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.96rem' }}>
            <Flame size={17} color="#fdb813" />
            <span>Free OpenStreetMap + Leaflet ASF Infection Heatmap</span>
            <span
              style={{
                fontSize: '10px',
                padding: '2px 8px',
                borderRadius: '999px',
                background: '#fdb813',
                color: '#1e293b',
                fontWeight: 800,
              }}
            >
              0 API KEY / FREE FOREVER
            </span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#dcfce7', marginTop: '2px' }}>
            Heatmap intensity = Confirmed ASF (&times;1.0) + Suspected (&times;0.6) &bull; Interactive OpenStreetMap tiles
          </div>
        </div>

        {/* Filter & Layer Toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: showHeatmap ? '#fdb813' : 'rgba(255,255,255,0.16)',
              color: showHeatmap ? '#1e293b' : '#ffffff',
              padding: '6px 10px',
              borderRadius: '9px',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={(e) => setShowHeatmap(e.target.checked)}
              style={{ accentColor: '#1b5e20' }}
            />
            <Flame size={13} />
            <span>Show Infection Heatmap Layer</span>
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: showPins ? '#fdb813' : 'rgba(255,255,255,0.16)',
              color: showPins ? '#1e293b' : '#ffffff',
              padding: '6px 10px',
              borderRadius: '9px',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showPins}
              onChange={(e) => setShowPins(e.target.checked)}
              style={{ accentColor: '#1b5e20' }}
            />
            <MapPin size={13} />
            <span>Show Piggery Pins</span>
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: showBarangayCircles ? '#0038a8' : 'rgba(255,255,255,0.16)',
              color: '#ffffff',
              padding: '6px 10px',
              borderRadius: '9px',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showBarangayCircles}
              onChange={(e) => setShowBarangayCircles(e.target.checked)}
              style={{ accentColor: '#fdb813' }}
            />
            <Layers size={13} />
            <span>Barangay Circles</span>
          </label>

          <select
            aria-label="Filter by Barangay"
            value={selectedBarangay}
            onChange={(e) => onBarangayFilterChange?.(e.target.value)}
            disabled={activeRole === 'BARANGAY_OFFICIAL' || activeRole === 'FARM_OWNER'}
            style={{
              padding: '6px 10px',
              borderRadius: '9px',
              border: '1px solid #fdb813',
              background: '#ffffff',
              color: '#1e293b',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <option value="ALL">All Barangays with Piggeries ({barangayDropdownList.length})</option>
            {barangayDropdownList.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Role Scope Notice */}
      <div
        style={{
          padding: '8px 16px',
          background: activeRole === 'BARANGAY_OFFICIAL' ? '#eff6ff' : '#fffbeb',
          borderBottom: '1px solid #d1dfd3',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '0.78rem',
          fontWeight: 700,
          color: activeRole === 'BARANGAY_OFFICIAL' ? '#0038a8' : '#1b5e20',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Shield size={14} />
          <span>
            {activeRole === 'FARM_OWNER'
              ? 'FARM_OWNER Scope: Heatmap & pins restricted strictly to your own registered piggery.'
              : activeRole === 'BARANGAY_OFFICIAL'
                ? `BARANGAY_OFFICIAL Scope (${assignedBarangay}): Full pin/heatmap details in assigned Barangay + neighbor biosecurity boundary rings.`
                : `CITY_VET_ADMIN Scope: Viewing all ${markers.length} piggeries across ${barangayDropdownList.length} Barangays in Luna, La Union.`}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.74rem' }}>
          <span style={{ color: '#2e7d32' }}>● Normal</span>
          <span style={{ color: '#f59e0b' }}>● Level 1 Yellow</span>
          <span style={{ color: '#ea580c' }}>● Level 2 Orange</span>
          <span style={{ color: '#dc2626' }}>● Level 3 Red</span>
        </div>
      </div>

      {/* Leaflet Interactive Map Canvas */}
      <div
        ref={mapElRef}
        style={{
          width: '100%',
          height: '460px',
          background: '#eaf2eb',
          position: 'relative',
          zIndex: 1,
        }}
      />
    </div>
  )
}
