import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  CloudSun,
  Droplets,
  Eye,
  Flame,
  Info,
  Layers,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
  ScanLine,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import UserHeader from '../components/user/UserHeader'
import { API_BASE_URL } from '../config/api'
import { BRAND_NAME, BRAND_TAGLINE } from '../config/brand'
import './Landing.css'
import './MarketingPages.css'

const PEN_ZONES = [
  {
    id: 'nursery',
    name: 'Nursery & Piglet Pens',
    location: 'Sector A - East Shelter',
    swineCount: 14,
    targetTemp: '28°C - 32°C',
    targetHumidity: '60% - 70%',
    currentTemp: 29.4,
    currentHumidity: 64,
    ammoniaIndex: 'Low (0.04 ppm)',
    heatStressLevel: 'Optimal',
    status: 'Safe',
    riskCorrelation: 'Low risk of dermatitis; dry warm bedding prevents chilling and piglet skin abrasions.',
  },
  {
    id: 'grower',
    name: 'Grower Herd Pens',
    location: 'Sector B - Main Outdoor Pen',
    swineCount: 16,
    targetTemp: '20°C - 25°C',
    targetHumidity: '55% - 70%',
    currentTemp: 28.2,
    currentHumidity: 78,
    ammoniaIndex: 'Elevated (0.12 ppm)',
    heatStressLevel: 'Mild Heat Stress',
    status: 'Warning',
    riskCorrelation: 'High humidity (>75%) and damp concrete floor elevates greasy pig dermatitis and diamond skin risks.',
  },
  {
    id: 'finisher',
    name: 'Finisher Swine Pens',
    location: 'Sector C - South Shelter',
    swineCount: 12,
    targetTemp: '18°C - 24°C',
    targetHumidity: '50% - 65%',
    currentTemp: 26.5,
    currentHumidity: 62,
    ammoniaIndex: 'Normal (0.06 ppm)',
    heatStressLevel: 'Acceptable',
    status: 'Safe',
    riskCorrelation: 'Good cross-ventilation maintains clear dermis; skin parasite proliferation is minimized.',
  },
  {
    id: 'gestation',
    name: 'Sow Breeding Stalls',
    location: 'Sector D - Central Barn',
    swineCount: 8,
    targetTemp: '18°C - 22°C',
    targetHumidity: '55% - 70%',
    currentTemp: 25.1,
    currentHumidity: 60,
    ammoniaIndex: 'Normal (0.05 ppm)',
    heatStressLevel: 'Optimal',
    status: 'Safe',
    riskCorrelation: 'Shaded canopy and automated misting prevent heat-induced skin erythema.',
  },
  {
    id: 'isolation',
    name: 'Quarantine & Isolation Pen',
    location: 'Sector E - Perimeter Buffer',
    swineCount: 3,
    targetTemp: '22°C - 26°C',
    targetHumidity: '50% - 60%',
    currentTemp: 25.8,
    currentHumidity: 58,
    ammoniaIndex: 'Low (0.03 ppm)',
    heatStressLevel: 'Optimal',
    status: 'Quarantine Active',
    riskCorrelation: 'Strict 10-meter perimeter buffer prevents airborne contagion spread to healthy pens.',
  },
]

function Environment() {
  const [selectedZoneId, setSelectedZoneId] = useState(PEN_ZONES[0].id)
  const [weather, setWeather] = useState(null)
  const [loadingWeather, setLoadingWeather] = useState(false)

  const selectedZone = useMemo(
    () => PEN_ZONES.find((z) => z.id === selectedZoneId) || PEN_ZONES[0],
    [selectedZoneId]
  )

  useEffect(() => {
    const fetchWeather = async () => {
      setLoadingWeather(true)
      try {
        const res = await fetch(`${API_BASE_URL}/api/weather?province=La%20Union`)
        if (res.ok) {
          const data = await res.json()
          setWeather(data)
        }
      } catch {
        // Fallback weather simulation
        setWeather({
          temperature: 28.5,
          humidity: 68,
          description: 'Partly Cloudy',
          windSpeed: '12 km/h',
        })
      } finally {
        setLoadingWeather(false)
      }
    }
    fetchWeather()
  }, [])

  return (
    <div className="pro-landing mk-page">
      <UserHeader />

      <main className="mk-main">
        {/* ================================================================
            1. HERO COMMAND HEADER
            ================================================================ */}
        <section className="mk-hero" style={{ paddingBottom: '20px' }}>
          <div className="container-pro">
            <div className="mk-kicker">
              <span className="mk-kicker-dot" />
              <span>PEN ENVIRONMENT // SENSOR MONITORING</span>
            </div>

            <h1 className="mk-title">
              Farm Environment &amp;
              <span className="accent"> Pen Microclimate</span>
            </h1>

            <p className="mk-subtitle">
              Monitor temperature, relative humidity, heat index, and pen ventilation across your backyard pens.
              Unbalanced ambient conditions strongly correlate with swine skin disease flare-ups and bacterial transmission.
            </p>
          </div>
        </section>

        {/* ================================================================
            2. ZONE SELECTOR BUTTONS
            ================================================================ */}
        <section className="mk-section" style={{ paddingTop: '0px', paddingBottom: '24px' }}>
          <div className="container-pro">
            <div
              style={{
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                padding: '16px 20px',
                borderRadius: '16px',
                background: '#ffffff',
                border: '1px solid #fde68a',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.05)',
              }}
            >
              {PEN_ZONES.map((zone) => (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    background: selectedZoneId === zone.id ? '#facc15' : '#fffdf5',
                    color: selectedZoneId === zone.id ? '#0f172a' : '#475569',
                    border: `1px solid ${selectedZoneId === zone.id ? '#eab308' : '#fde68a'}`,
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <MapPin size={14} />
                  <span>{zone.name}</span>
                  {zone.status === 'Warning' && (
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#d97706' }} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            3. SELECTED ZONE TELEMETRY METRICS
            ================================================================ */}
        <section className="mk-section" style={{ paddingTop: '0px', paddingBottom: '36px' }}>
          <div className="container-pro">
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.15fr) minmax(300px, 0.85fr)', gap: '24px' }}>
              {/* Left Box: Microclimate Telemetry Gauges */}
              <div
                style={{
                  position: 'relative',
                  borderRadius: '24px',
                  background: '#ffffff',
                  border: '1px solid #fde68a',
                  padding: '28px',
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.06)',
                }}
              >
                <div className="lp-card-reticle top-left" />
                <div className="lp-card-reticle bottom-right" />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontFamily: 'Sora', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                      {selectedZone.name} Readings
                    </h3>
                    <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '2px' }}>
                      {selectedZone.location} • {selectedZone.swineCount} swine heads
                    </div>
                  </div>

                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontFamily: 'JetBrains Mono',
                      fontSize: '11px',
                      fontWeight: 800,
                      color: selectedZone.status === 'Safe' ? '#047857' : selectedZone.status === 'Warning' ? '#b45309' : '#dc2626',
                      background: selectedZone.status === 'Safe' ? '#ecfdf5' : selectedZone.status === 'Warning' ? '#fef9c3' : '#fef2f2',
                      border: `1px solid ${selectedZone.status === 'Safe' ? '#a7f3d0' : selectedZone.status === 'Warning' ? '#fde047' : '#fecaca'}`,
                    }}
                  >
                    {selectedZone.status.toUpperCase()}
                  </span>
                </div>

                {/* 4 Metric Tiles */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', marginBottom: '20px' }}>
                  {/* Temp */}
                  <div style={{ padding: '16px', borderRadius: '14px', background: '#fffdf5', border: '1px solid #fde68a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontFamily: 'JetBrains Mono', fontSize: '11px', color: '#64748b' }}>PEN TEMPERATURE</span>
                      <Thermometer size={16} color="#dc2626" />
                    </div>
                    <div style={{ fontFamily: 'Sora', fontSize: '1.8rem', fontWeight: 800, color: '#0f172a' }}>
                      {selectedZone.currentTemp}°C
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                      Target: {selectedZone.targetTemp}
                    </div>
                  </div>

                  {/* Humidity */}
                  <div style={{ padding: '16px', borderRadius: '14px', background: '#fffdf5', border: '1px solid #fde68a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontFamily: 'JetBrains Mono', fontSize: '11px', color: '#64748b' }}>RELATIVE HUMIDITY</span>
                      <Droplets size={16} color="#0284c7" />
                    </div>
                    <div style={{ fontFamily: 'Sora', fontSize: '1.8rem', fontWeight: 800, color: '#0f172a' }}>
                      {selectedZone.currentHumidity}%
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                      Target: {selectedZone.targetHumidity}
                    </div>
                  </div>

                  {/* Heat Stress Index */}
                  <div style={{ padding: '16px', borderRadius: '14px', background: '#fffdf5', border: '1px solid #fde68a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontFamily: 'JetBrains Mono', fontSize: '11px', color: '#64748b' }}>HEAT STRESS INDEX</span>
                      <Flame size={16} color="#d97706" />
                    </div>
                    <div style={{ fontFamily: 'Sora', fontSize: '1.2rem', fontWeight: 800, color: selectedZone.heatStressLevel.includes('Stress') ? '#b45309' : '#059669', marginTop: '4px' }}>
                      {selectedZone.heatStressLevel}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                      Panting / Flushing risk
                    </div>
                  </div>

                  {/* Ammonia Index */}
                  <div style={{ padding: '16px', borderRadius: '14px', background: '#fffdf5', border: '1px solid #fde68a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontFamily: 'JetBrains Mono', fontSize: '11px', color: '#64748b' }}>PEN VENTILATION / GAS</span>
                      <Wind size={16} color="#059669" />
                    </div>
                    <div style={{ fontFamily: 'Sora', fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                      {selectedZone.ammoniaIndex}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>
                      Airflow status
                    </div>
                  </div>
                </div>

                {/* Epidemiological Disease Risk Note */}
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', fontWeight: 700, fontSize: '0.88rem', marginBottom: '4px' }}>
                    <ShieldAlert size={16} />
                    <span>Microclimate Disease Risk Analysis</span>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#7f1d1d', lineHeight: 1.5, margin: 0 }}>
                    {selectedZone.riskCorrelation}
                  </p>
                </div>
              </div>

              {/* Right Box: Farmer Actionable Environmental Best Practices */}
              <div
                style={{
                  position: 'relative',
                  borderRadius: '24px',
                  background: '#ffffff',
                  border: '1px solid #fde68a',
                  padding: '28px',
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.06)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div className="lp-card-reticle top-left" />
                <div className="lp-card-reticle bottom-right" />

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                    <ShieldCheck size={20} color="#059669" />
                    <h3 style={{ margin: 0, fontFamily: 'Sora', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                      Backyard Pen Care &amp; Hygiene Guidelines
                    </h3>
                  </div>

                  <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.5, margin: '0 0 18px 0' }}>
                    Practical pen hygiene steps to help minimize swine skin irritation and lesions:
                  </p>

                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.82rem', color: '#334155', lineHeight: 1.45 }}>
                      <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span><strong>Dry Bedding Replacement:</strong> Wet rice straw or sawdust fosters bacterial growth (Staphylococcus) causing greasy pig disease. Replace twice weekly.</span>
                    </li>
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.82rem', color: '#334155', lineHeight: 1.45 }}>
                      <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span><strong>Cross-Ventilation:</strong> Stagnant air with high ammonia levels damages porcine dermal barriers and nasal mucosa. Maintain open ridge pen ventilation.</span>
                    </li>
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.82rem', color: '#334155', lineHeight: 1.45 }}>
                      <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span><strong>Heat Stress Misting:</strong> When pen ambient temperatures exceed 28°C, pigs cannot sweat. Provide shade netting and sprinkler intervals on floor slats.</span>
                    </li>
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.82rem', color: '#334155', lineHeight: 1.45 }}>
                      <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span><strong>Footbath Sanitation:</strong> Refresh lime/iodine footbaths outside pen entryways to prevent moving erysipelas bacteria between pens on farmer boots.</span>
                    </li>
                  </ul>
                </div>

                <div style={{ marginTop: '22px', paddingTop: '16px', borderTop: '1px solid #fde68a' }}>
                  <Link to="/ai-analysis" className="lp-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    <ScanLine size={16} />
                    <span>Run Pen Dermis Inspection</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>

            {/* ================================================================
                3. PIG BODY TEMPERATURE HARDWARE (MLX90614) & 2-CAMERA SPEC
                ================================================================ */}
            <div
              style={{
                marginTop: '24px',
                borderRadius: '24px',
                background: '#ffffff',
                border: '1px solid #fde68a',
                padding: '26px',
                boxShadow: '0 10px 28px rgba(15, 23, 42, 0.06)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Thermometer size={20} color="#ca8a04" />
                  <h3 style={{ margin: 0, fontFamily: 'Sora', fontSize: '1.22rem', fontWeight: 800, color: '#0f172a' }}>
                    Swine Body Temperature &amp; Dual-Camera Sensor Hardware Specification
                  </h3>
                </div>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: '#0369a1',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    padding: '4px 10px',
                    borderRadius: '999px',
                  }}
                >
                  RASPBERRY PI 5 EDGE SENSOR SUITE
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div style={{ background: '#fffdf5', border: '1px solid #fde68a', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '0.7rem', fontFamily: 'JetBrains Mono', color: '#b45309', fontWeight: 800 }}>
                    1. PIG BODY TEMPERATURE SENSOR
                  </div>
                  <div style={{ fontFamily: 'Sora', fontSize: '0.96rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 6px 0' }}>
                    Melexis MLX90614ESF-DCI Non-Contact IR Thermometer + DS18B20 Probe
                  </div>
                  <p style={{ fontSize: '0.79rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                    Connected via <strong>I2C Bus (GPIO2 SDA / GPIO3 SCL)</strong> on the Raspberry Pi 5. Aimed at the pig&apos;s{' '}
                    <strong>Ear Base (Tympanic Window) &amp; Periorbital Zone</strong> at the feeder trough (15–40 cm distance, ±0.2°C medical accuracy).
                    Normal swine temperature: <strong>38.5°C–39.5°C</strong>; Acute Pyrexia Alert: <strong>≥ 40.5°C</strong>.
                  </p>
                </div>

                <div style={{ background: '#fffdf5', border: '1px solid #fde68a', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '0.7rem', fontFamily: 'JetBrains Mono', color: '#0284c7', fontWeight: 800 }}>
                    2. DUAL-CAMERA PEN VISION (2 CAMERAS)
                  </div>
                  <div style={{ fontFamily: 'Sora', fontSize: '0.96rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 6px 0' }}>
                    2× Raspberry Pi Camera Module v3 (Sony IMX708 12MP)
                  </div>
                  <p style={{ fontSize: '0.79rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                    <strong>Camera #1 (Overhead 120° Wide @ 2.2m):</strong> Monitors whole-pen posture, feeder trough visits (detecting <strong>loss of appetite</strong>), and fever huddling.<br />
                    <strong>Camera #2 (Feeder-Level 75° AF @ 0.55m):</strong> Scans individual <strong>Ear-Tag ID</strong> and captures close-up lesions on the <em>Ears, Flank, Belly, Snout, and Limbs</em>.
                  </p>
                </div>

                <div style={{ background: '#fffdf5', border: '1px solid #fde68a', borderRadius: '14px', padding: '16px' }}>
                  <div style={{ fontSize: '0.7rem', fontFamily: 'JetBrains Mono', color: '#059669', fontWeight: 800 }}>
                    3. AMBIENT PEN MICROCLIMATE SENSOR
                  </div>
                  <div style={{ fontFamily: 'Sora', fontSize: '0.96rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 6px 0' }}>
                    DHT22 / SHT31 Digital Temp-Humidity + MQ-137 Ammonia Sensor
                  </div>
                  <p style={{ fontSize: '0.79rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                    Separates <strong>ambient pen heat stress</strong> (&gt;30°C pen air) from <strong>true infectious pig fever</strong> (≥40.5°C MLX90614 ear-base reading), preventing false fever alarms during hot afternoons in Luna, La Union.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="container-pro lp-footer-bottom" style={{ borderTop: 'none', paddingTop: '16px' }}>
          <span>(c) {new Date().getFullYear()} {BRAND_NAME}. {BRAND_TAGLINE}.</span>
          <div className="lp-footer-legal">
            <Link to="/about">About Study</Link>
            <Link to="/how-it-works">Environmental Factors</Link>
            <Link to="/features">Features</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Environment
