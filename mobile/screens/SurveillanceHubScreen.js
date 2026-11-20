import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../context/ThemeContext';
import {
  DEFAULT_ROLE_DEFINITIONS,
  LUNA_BARANGAY_OPTIONS,
  ROLES,
  useRole,
} from '../context/RoleContext';
import { buildApiUrl } from '../services/api';

const ALERT_BADGE = {
  Normal: { bg: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' },
  Yellow: { bg: '#FEF3C7', color: '#B45309', border: '#F59E0B' },
  Orange: { bg: '#FFEDD5', color: '#EA580C', border: '#FB923C' },
  Red: { bg: '#FEE2E2', color: '#DC2626', border: '#FCA5A5' },
};

const TABS = [
  { key: 'heatmap', label: 'Heatmap & Pins', icon: 'flame-outline' },
  { key: 'inventory', label: 'Pig Inventory', icon: 'paw-outline' },
  { key: 'barangays', label: 'Barangays', icon: 'business-outline' },
  { key: 'dataset', label: 'Owned DB', icon: 'layers-outline' },
];

export default function SurveillanceHubScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { colors: THEME } = useTheme();
  const styles = useMemo(() => createStyles(THEME), [THEME]);
  const {
    activeRole,
    assignedBarangay,
    roleMeta,
    capabilities,
    setActiveRole,
    setAssignedBarangay,
    surveillanceFetch,
  } = useRole();

  const initialTab = route?.params?.initialTab || 'heatmap';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedBarangayFilter, setSelectedBarangayFilter] = useState('ALL');
  const [heatmapPayload, setHeatmapPayload] = useState({
    markers: [],
    barangaysWithPiggeries: [],
    allBarangayNames: LUNA_BARANGAY_OPTIONS,
  });
  const [ownersPayload, setOwnersPayload] = useState({
    owners: [],
    totals: {},
    scopedNote: '',
  });
  const [barangaysPayload, setBarangaysPayload] = useState({
    barangays: [],
    citySummary: {},
    checkpoints: [],
  });
  const [datasetPayload, setDatasetPayload] = useState({
    records: [],
    summary: {},
  });

  // Modals & Interactive States
  const [showHeatOverlay, setShowHeatOverlay] = useState(true);
  const [showPinMarkers, setShowPinMarkers] = useState(true);
  const [roleMatrixModalOpen, setRoleMatrixModalOpen] = useState(false);
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [editOwner, setEditOwner] = useState(null);
  const [editForm, setEditForm] = useState({
    piglets: '0',
    growers: '0',
    finishers: '0',
    sows: '0',
    boars: '0',
    confirmedAsfCount: '0',
    suspectedCount: '0',
  });
  const [savingOwner, setSavingOwner] = useState(false);

  const [checkpointModalOpen, setCheckpointModalOpen] = useState(false);
  const [checkpointForm, setCheckpointForm] = useState({
    barangayName: assignedBarangay || 'Barangay Barrientos',
    checkpointName: 'Mobile BBO Footbath & Hog Check',
    officerName: 'Barangay Biosecurity Officer',
    disinfectantUsed: 'Virkon S 1.5% + Slaked Lime',
    vehiclesChecked: '6',
    notes: '',
  });
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);

  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [showOverlayBoxes, setShowOverlayBoxes] = useState(true);
  const [selectedDatasetRecord, setSelectedDatasetRecord] = useState(null);

  const loadAllSurveillance = useCallback(async () => {
    try {
      const [hRes, oRes, bRes, dRes] = await Promise.all([
        surveillanceFetch(`/api/surveillance/heatmap?barangay=${encodeURIComponent(selectedBarangayFilter)}`),
        surveillanceFetch('/api/surveillance/owners'),
        surveillanceFetch('/api/surveillance/barangays'),
        surveillanceFetch('/api/surveillance/dataset'),
      ]);

      if (hRes.ok) setHeatmapPayload(await hRes.json());
      if (oRes.ok) setOwnersPayload(await oRes.json());
      if (bRes.ok) setBarangaysPayload(await bRes.json());
      if (dRes.ok) setDatasetPayload(await dRes.json());
    } catch (err) {
      console.warn('[Mobile SurveillanceHub] Fetch notice:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [surveillanceFetch, selectedBarangayFilter]);

  useEffect(() => {
    loadAllSurveillance();
  }, [loadAllSurveillance, activeRole, assignedBarangay]);

  const handleOpenEditOwner = (own) => {
    setEditOwner(own);
    setEditForm({
      piglets: String(own.stages?.piglets ?? 0),
      growers: String(own.stages?.growers ?? 0),
      finishers: String(own.stages?.finishers ?? 0),
      sows: String(own.stages?.sows ?? 0),
      boars: String(own.stages?.boars ?? 0),
      confirmedAsfCount: String(own.confirmedAsfCount ?? 0),
      suspectedCount: String(own.suspectedCount ?? 0),
    });
  };

  const handleSaveHeadcount = async () => {
    if (!editOwner) return;
    setSavingOwner(true);
    try {
      const res = await surveillanceFetch(`/api/surveillance/owners/${editOwner.ownerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stages: {
            piglets: Number(editForm.piglets || 0),
            growers: Number(editForm.growers || 0),
            finishers: Number(editForm.finishers || 0),
            sows: Number(editForm.sows || 0),
            boars: Number(editForm.boars || 0),
          },
          confirmedAsfCount: Number(editForm.confirmedAsfCount || 0),
          suspectedCount: Number(editForm.suspectedCount || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        Alert.alert('RBAC Restriction', json.message || 'Not authorized for this action under current role.');
        return;
      }
      setEditOwner(null);
      Alert.alert('Updated', `${json.owner?.farmName || 'Inventory'} saved & mirrored to Supabase.`);
      loadAllSurveillance();
    } catch (err) {
      Alert.alert('Save Error', err?.message || 'Could not update inventory.');
    } finally {
      setSavingOwner(false);
    }
  };

  const handleCertifyAsfLab = async (own) => {
    try {
      const res = await surveillanceFetch(`/api/surveillance/certify-asf/${own.ownerId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmedCount: Math.max(1, (own.confirmedAsfCount || 0) + (own.suspectedCount || 0)),
          certifiedBy: 'City Veterinarian (DA Admin - Mobile)',
          notes: 'Official RT-PCR ASF Lab Confirmation via Pigify Mobile',
        }),
      });
      const json = await res.json();
      if (res.status === 403 || !res.ok) {
        Alert.alert(
          '403 RBAC Restricted — City Vet Only',
          json.message || 'Barangay Officials & Farm Owners cannot issue official ASF Lab Certifications.'
        );
        return;
      }
      Alert.alert('ASF Lab Certified', json.message || 'Updated and locked to Red Alert.');
      loadAllSurveillance();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Certification request failed.');
    }
  };

  const handleSyncCctvDemo = async (own) => {
    try {
      const res = await surveillanceFetch('/api/surveillance/sync-cctv-flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: own.ownerId,
          cameraId: own.cameraIds?.[0] || 'CAM-01',
          pigId: 'Pig #02',
          symptom: 'ASF Skin Erythema (Pula sa Baboy - Mobile Sync)',
          confidence: 0.89,
          decision: 'flagged',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        Alert.alert('Sync Notice', json.message || 'Could not trigger CCTV flag.');
        return;
      }
      Alert.alert(
        'CCTV AI Inventory Deducted',
        `${own.farmName}: healthy pigs auto-updated; active infections now ${json.owner?.num_of_infections ?? 0}.`
      );
      loadAllSurveillance();
    } catch (err) {
      Alert.alert('Sync Error', err?.message || 'Unable to sync CCTV detection.');
    }
  };

  const handleSubmitCheckpoint = async () => {
    setSavingCheckpoint(true);
    try {
      const res = await surveillanceFetch('/api/surveillance/checkpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barangayName: checkpointForm.barangayName,
          checkpointName: checkpointForm.checkpointName,
          officerName: checkpointForm.officerName,
          complianceStatus: 'Quarantine Compliance Verified',
          disinfectantUsed: checkpointForm.disinfectantUsed,
          vehiclesChecked: Number(checkpointForm.vehiclesChecked || 0),
          notes: checkpointForm.notes,
        }),
      });
      const json = await res.json();
      if (res.status === 403 || !res.ok) {
        Alert.alert(
          'RBAC Restricted',
          json.message || 'Only Barangay Biosecurity Officials or City Vet Admin can log checkpoints.'
        );
        return;
      }
      setCheckpointModalOpen(false);
      Alert.alert('Checkpoint Logged', 'Biosecurity inspection recorded & synced to Supabase.');
      loadAllSurveillance();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Could not log checkpoint.');
    } finally {
      setSavingCheckpoint(false);
    }
  };

  const filteredDatasetRecords = useMemo(() => {
    const list = datasetPayload.records || [];
    if (sourceFilter === 'ALL') return list;
    return list.filter((r) => r.sourceOrigin === sourceFilter);
  }, [datasetPayload.records, sourceFilter]);

  const maxHeatmapHeat = useMemo(() => {
    const weights = (heatmapPayload.markers || []).map(
      (m) => Number(m.confirmedAsfCount || 0) * 1.0 + Number(m.suspectedCount || 0) * 0.6
    );
    return Math.max(1, ...weights);
  }, [heatmapPayload.markers]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Top DA Forest Green Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerKicker}>DA REGION I • LUNA, LA UNION GIS & RBAC</Text>
            <Text style={styles.headerTitle}>Swine Surveillance Hub</Text>
          </View>
          <TouchableOpacity onPress={() => setRoleMatrixModalOpen(true)} style={styles.rbacBadgeBtn}>
            <Ionicons name="shield-checkmark" size={14} color="#1E293B" />
            <Text style={styles.rbacBadgeBtnText}>RBAC Matrix</Text>
          </TouchableOpacity>
        </View>

        {/* Live 3-Role Switcher Strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roleStrip}>
          {[ROLES.CITY_VET_ADMIN, ROLES.BARANGAY_OFFICIAL, ROLES.FARM_OWNER].map((roleKey) => {
            const def = DEFAULT_ROLE_DEFINITIONS[roleKey];
            const isSelected = activeRole === roleKey;
            return (
              <TouchableOpacity
                key={roleKey}
                onPress={() => setActiveRole(roleKey)}
                style={[styles.roleChip, isSelected && styles.roleChipActive]}
              >
                <Text style={[styles.roleChipText, isSelected && styles.roleChipTextActive]}>
                  {def.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.roleScopeBar}>
          <Text style={styles.roleScopeText} numberOfLines={2}>
            <Text style={{ fontWeight: '800', color: '#FDB813' }}>{roleMeta.badgeLabel}: </Text>
            {roleMeta.scopeText}
          </Text>
        </View>

        {/* Barangay Scope Picker when in Barangay Official mode */}
        {activeRole === ROLES.BARANGAY_OFFICIAL && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.brgySelectorStrip}>
            {(heatmapPayload.allBarangayNames || LUNA_BARANGAY_OPTIONS).map((brgy) => {
              const active = assignedBarangay === brgy;
              return (
                <TouchableOpacity
                  key={brgy}
                  onPress={() => setAssignedBarangay(brgy)}
                  style={[styles.brgyMiniChip, active && styles.brgyMiniChipActive]}
                >
                  <Text style={[styles.brgyMiniChipText, active && styles.brgyMiniChipTextActive]}>
                    {brgy.replace('Barangay ', 'Brgy. ')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Module Navigation Tabs */}
      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
            >
              <Ionicons name={t.icon} size={15} color={isActive ? '#FFFFFF' : '#1B5E20'} />
              <Text style={[styles.tabBtnText, isActive && styles.tabBtnTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: Math.max(insets.bottom, 24) + 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAllSurveillance();
            }}
            colors={['#1B5E20']}
          />
        }
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#1B5E20" />
            <Text style={styles.loadingText}>Syncing Luna, La Union surveillance telemetry...</Text>
          </View>
        ) : (
          <>
            {/* ── TAB 1: INFECTION HEATMAP & PIGGERY MARKERS ── */}
            {activeTab === 'heatmap' && (
              <View>
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View>
                      <Text style={styles.cardKicker}>100% FREE OSM + LEAFLET WEIGHTING</Text>
                      <Text style={styles.cardTitle}>ASF Infection Heatmap Intensity</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => navigation.navigate('MappingEnvironment')}
                      style={styles.smallOutlineBtn}
                    >
                      <Ionicons name="map-outline" size={14} color="#1B5E20" />
                      <Text style={styles.smallOutlineBtnText}>Tactical GIS</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.formulaNote}>
                    Intensity Weight = (Confirmed ASF × 1.0) + (Suspected × 0.6) • Filter by Barangay:
                  </Text>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
                    {['ALL', ...(heatmapPayload.allBarangayNames || LUNA_BARANGAY_OPTIONS)].map((brgy) => {
                      const active = selectedBarangayFilter === brgy;
                      return (
                        <TouchableOpacity
                          key={brgy}
                          onPress={() => setSelectedBarangayFilter(brgy)}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                        >
                          <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                            {brgy === 'ALL' ? 'All Barangays (Luna)' : brgy.replace('Barangay ', 'Brgy. ')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Interactive Spatial Thermal Heatmap Grid (Luna, La Union) */}
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    <TouchableOpacity
                      onPress={() => setShowHeatOverlay((v) => !v)}
                      style={[
                        styles.filterPill,
                        showHeatOverlay && { backgroundColor: '#FDB813', borderColor: '#B45309' },
                      ]}
                    >
                      <Text style={[styles.filterPillText, showHeatOverlay && { color: '#1E293B', fontWeight: '800' }]}>
                        {showHeatOverlay ? '✓ Heat Glow Layer ON' : 'Heat Glow Layer OFF'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setShowPinMarkers((v) => !v)}
                      style={[
                        styles.filterPill,
                        showPinMarkers && { backgroundColor: '#1B5E20', borderColor: '#FDB813' },
                      ]}
                    >
                      <Text style={[styles.filterPillText, showPinMarkers && { color: '#FFFFFF', fontWeight: '800' }]}>
                        {showPinMarkers ? '✓ Piggery Pins ON' : 'Piggery Pins OFF'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View
                    style={{
                      height: 215,
                      borderRadius: 14,
                      backgroundColor: '#EAF3EC',
                      borderWidth: 1.5,
                      borderColor: '#A5D6A7',
                      overflow: 'hidden',
                      position: 'relative',
                      marginBottom: 12,
                    }}
                  >
                    {/* Coastal West Strip & Grid Lines */}
                    <View
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: '16%',
                        backgroundColor: 'rgba(0, 56, 168, 0.08)',
                        borderRightWidth: 1,
                        borderRightColor: 'rgba(0, 56, 168, 0.2)',
                      }}
                    />
                    <Text
                      style={{
                        position: 'absolute',
                        top: 7,
                        left: 8,
                        fontSize: 9.5,
                        fontWeight: '800',
                        color: '#1B5E20',
                        backgroundColor: 'rgba(255,255,255,0.88)',
                        paddingHorizontal: 7,
                        paddingVertical: 3,
                        borderRadius: 6,
                      }}
                    >
                      LUNA, LA UNION THERMAL HEATMAP ({(heatmapPayload.markers || []).length} PINS)
                    </Text>

                    {(heatmapPayload.markers || []).map((m) => {
                      const lat = Number(m.latitude || 16.853);
                      const lng = Number(m.longitude || 120.3802);
                      const xPct = Math.max(10, Math.min(88, ((lng - 120.345) / (120.415 - 120.345)) * 100));
                      const yPct = Math.max(14, Math.min(86, (1 - (lat - 16.822) / (16.882 - 16.822)) * 100));
                      const weight = Number(m.confirmedAsfCount || 0) * 1.0 + Number(m.suspectedCount || 0) * 0.6;
                      const badge = ALERT_BADGE[m.alertLevel] || ALERT_BADGE.Normal;
                      const haloSize = weight > 0 ? Math.min(76, 36 + weight * 9) : Number(m.underObservationCount || 0) > 0 ? 32 : 20;

                      return (
                        <React.Fragment key={`geo-${m.ownerId}`}>
                          {showHeatOverlay && (weight > 0 || Number(m.underObservationCount || 0) > 0) && (
                            <View
                              pointerEvents="none"
                              style={{
                                position: 'absolute',
                                left: `${xPct}%`,
                                top: `${yPct}%`,
                                width: haloSize,
                                height: haloSize,
                                marginLeft: -haloSize / 2,
                                marginTop: -haloSize / 2,
                                borderRadius: haloSize / 2,
                                backgroundColor:
                                  m.alertLevel === 'Red'
                                    ? 'rgba(220, 38, 38, 0.28)'
                                    : m.alertLevel === 'Orange'
                                      ? 'rgba(234, 88, 12, 0.25)'
                                      : 'rgba(245, 158, 11, 0.22)',
                                borderWidth: 1,
                                borderColor:
                                  m.alertLevel === 'Red'
                                    ? 'rgba(220, 38, 38, 0.45)'
                                    : 'rgba(245, 158, 11, 0.35)',
                              }}
                            />
                          )}
                          {showPinMarkers && (
                            <TouchableOpacity
                              onPress={() => setSelectedMarker(m)}
                              style={{
                                position: 'absolute',
                                left: `${xPct}%`,
                                top: `${yPct}%`,
                                width: 20,
                                height: 20,
                                marginLeft: -10,
                                marginTop: -10,
                                borderRadius: 10,
                                backgroundColor: badge.color,
                                borderWidth: 2,
                                borderColor: '#FFFFFF',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 8.5, fontWeight: '900', color: '#FFFFFF' }}>
                                {m.num_of_infections > 0 ? m.num_of_infections : '✓'}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </React.Fragment>
                      );
                    })}

                    <TouchableOpacity
                      onPress={() =>
                        Linking.openURL('https://www.openstreetmap.org/#map=13/16.8530/120.3802')
                      }
                      style={{
                        position: 'absolute',
                        bottom: 7,
                        right: 8,
                        backgroundColor: '#1B5E20',
                        paddingHorizontal: 9,
                        paddingVertical: 5,
                        borderRadius: 7,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Ionicons name="open-outline" size={11} color="#FDB813" />
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>Open OSM Tiles</Text>
                    </TouchableOpacity>
                  </View>

                  {(heatmapPayload.markers || []).map((m) => {
                    const weight = Number(
                      (Number(m.confirmedAsfCount || 0) * 1.0 + Number(m.suspectedCount || 0) * 0.6).toFixed(2)
                    );
                    const pct = Math.min(100, Math.round((weight / maxHeatmapHeat) * 100));
                    const badge = ALERT_BADGE[m.alertLevel] || ALERT_BADGE.Normal;
                    return (
                      <TouchableOpacity
                        key={m.ownerId}
                        onPress={() => setSelectedMarker(m)}
                        style={styles.markerRow}
                      >
                        <View style={styles.markerTopRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.markerTitle}>{m.farmName}</Text>
                            <Text style={styles.markerSub}>
                              {m.ownerFullName} • {m.barangayName}
                            </Text>
                          </View>
                          <View style={[styles.alertChip, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                            <Text style={[styles.alertChipText, { color: badge.color }]}>{m.alertLevel}</Text>
                          </View>
                        </View>

                        <View style={styles.heatTrack}>
                          <View
                            style={[
                              styles.heatFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: badge.color,
                              },
                            ]}
                          />
                        </View>

                        <View style={styles.markerMetaRow}>
                          <Text style={styles.markerMetaText}>Total Pigs: {m.totalPigs}</Text>
                          <Text style={styles.markerMetaText}>Healthy: {m.healthyCount}</Text>
                          <Text style={[styles.markerMetaText, { color: '#DC2626', fontWeight: '800' }]}>
                            Infections: {m.num_of_infections} (Wt {weight})
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ── TAB 2: PIG INVENTORY & FARM OWNERS ── */}
            {activeTab === 'inventory' && (
              <View>
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiTile}>
                    <Text style={styles.kpiLabel}>VISIBLE FARMS</Text>
                    <Text style={styles.kpiVal}>{(ownersPayload.owners || []).length}</Text>
                  </View>
                  <View style={styles.kpiTile}>
                    <Text style={styles.kpiLabel}>TOTAL SWINE</Text>
                    <Text style={styles.kpiVal}>{ownersPayload.totals?.totalPigs ?? 0}</Text>
                  </View>
                  <View style={styles.kpiTile}>
                    <Text style={styles.kpiLabel}>HEALTHY</Text>
                    <Text style={[styles.kpiVal, { color: '#2E7D32' }]}>{ownersPayload.totals?.healthyCount ?? 0}</Text>
                  </View>
                  <View style={styles.kpiTile}>
                    <Text style={styles.kpiLabel}>INFECTED / SUSP.</Text>
                    <Text style={[styles.kpiVal, { color: '#DC2626' }]}>
                      {ownersPayload.totals?.num_of_infections ?? 0}
                    </Text>
                  </View>
                </View>

                {!!ownersPayload.scopedNote && (
                  <View style={styles.scopeNotice}>
                    <Ionicons name="lock-closed" size={14} color="#0038A8" />
                    <Text style={styles.scopeNoticeText}>{ownersPayload.scopedNote}</Text>
                  </View>
                )}

                {(ownersPayload.owners || []).map((own) => {
                  const badge = ALERT_BADGE[own.alertLevel] || ALERT_BADGE.Normal;
                  return (
                    <View key={own.ownerId} style={styles.card}>
                      <View style={styles.cardHeaderRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardKicker}>RSBSA #{own.rsbsaNumber}</Text>
                          <Text style={styles.cardTitle}>{own.farmName}</Text>
                          <Text style={styles.markerSub}>
                            Owner: {own.ownerFullName} • {own.barangayName}
                          </Text>
                        </View>
                        <View style={[styles.alertChip, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                          <Text style={[styles.alertChipText, { color: badge.color }]}>{own.alertLevel}</Text>
                        </View>
                      </View>

                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownItem}>Total: {own.totalPigs}</Text>
                        <Text style={styles.breakdownItem}>Healthy: {own.healthyCount}</Text>
                        <Text style={styles.breakdownItem}>Obs: {own.underObservationCount}</Text>
                        <Text style={[styles.breakdownItem, { color: '#DC2626', fontWeight: '800' }]}>
                          Infections: {own.num_of_infections}
                        </Text>
                      </View>

                      <Text style={styles.breedSummary}>
                        Sus scrofa breeds — Large White ({own.breeds?.largeWhite || 0}), Landrace (
                        {own.breeds?.landrace || 0}), Duroc ({own.breeds?.duroc || 0}), Native Black (
                        {own.breeds?.nativeBlackPig || 0})
                      </Text>

                      <View style={styles.ownerActionsRow}>
                        <TouchableOpacity onPress={() => handleOpenEditOwner(own)} style={styles.btnSecondary}>
                          <Ionicons name="create-outline" size={14} color="#1B5E20" />
                          <Text style={styles.btnSecondaryText}>Edit Headcount</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleSyncCctvDemo(own)} style={styles.btnGold}>
                          <Ionicons name="videocam-outline" size={14} color="#1E293B" />
                          <Text style={styles.btnGoldText}>Sync AI Flag</Text>
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleCertifyAsfLab(own)}
                        style={[
                          styles.btnCertify,
                          !capabilities.certifyOfficialAsfLab && styles.btnCertifyLocked,
                        ]}
                      >
                        <Ionicons
                          name={capabilities.certifyOfficialAsfLab ? 'ribbon-outline' : 'lock-closed-outline'}
                          size={14}
                          color={capabilities.certifyOfficialAsfLab ? '#FFFFFF' : '#64748B'}
                        />
                        <Text
                          style={[
                            styles.btnCertifyText,
                            !capabilities.certifyOfficialAsfLab && { color: '#475569' },
                          ]}
                        >
                          {own.officialLabCertified
                            ? `Official Lab Certified (${own.certifiedBy || 'City Vet'})`
                            : capabilities.certifyOfficialAsfLab
                              ? 'Certify Official ASF Lab Case'
                              : 'City Vet Only: Certify Official ASF Lab'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

            {/* ── TAB 3: BARANGAY STATISTICS & CHECKPOINTS ── */}
            {activeTab === 'barangays' && (
              <View>
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardKicker}>MUNICIPALITY OF LUNA, LA UNION</Text>
                      <Text style={styles.cardTitle}>Barangay Piggery Statistics</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setCheckpointForm((p) => ({
                          ...p,
                          barangayName: assignedBarangay || 'Barangay Barrientos',
                        }));
                        setCheckpointModalOpen(true);
                      }}
                      style={styles.btnPrimarySmall}
                    >
                      <Ionicons name="clipboard-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.btnPrimarySmallText}>Log Checkpoint</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.formulaNote}>
                    Monitored Barangays with Piggeries: {barangaysPayload.citySummary?.barangaysWithPiggeriesCount ?? 0} •
                    Total Checkpoints: {(barangaysPayload.checkpoints || []).length}
                  </Text>

                  {(barangaysPayload.barangays || []).map((b) => (
                    <View key={b.barangayName} style={styles.brgyCard}>
                      <View style={styles.markerTopRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.markerTitle}>{b.barangayName}</Text>
                          <Text style={styles.markerSub}>Focal Officer: {b.focalPerson}</Text>
                        </View>
                        <View style={[styles.alertChip, { backgroundColor: `${b.alertTone}18`, borderColor: b.alertTone }]}>
                          <Text style={[styles.alertChipText, { color: b.alertTone }]}>{b.alertBadge}</Text>
                        </View>
                      </View>
                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownItem}>Farms: {b.piggeriesCount}</Text>
                        <Text style={styles.breakdownItem}>Swine: {b.totalPigs}</Text>
                        <Text style={[styles.breakdownItem, { color: '#DC2626', fontWeight: '800' }]}>
                          Infections: {b.num_of_infections}
                        </Text>
                        <Text style={styles.breakdownItem}>Morbidity: {b.morbidityRatePct}%</Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Recent Biosecurity Checkpoints</Text>
                  {(barangaysPayload.checkpoints || []).map((chk) => (
                    <View key={chk.id} style={styles.checkpointRow}>
                      <Text style={styles.markerTitle}>{chk.checkpointName}</Text>
                      <Text style={styles.markerSub}>
                        {chk.barangayName} • {chk.officerName} ({chk.officerRole})
                      </Text>
                      <Text style={styles.breedSummary}>
                        {chk.complianceStatus} • Disinfectant: {chk.disinfectantUsed} • Vehicles: {chk.vehiclesChecked}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* ── TAB 4: SELF-OWNED DATABASE & ANNOTATIONS EXPLORER ── */}
            {activeTab === 'dataset' && (
              <View>
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardKicker}>SPECIES + CLINICAL LESION ANNOTATIONS</Text>
                      <Text style={styles.cardTitle}>Pigify Owned Dataset Explorer</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setShowOverlayBoxes((v) => !v)}
                      style={[styles.smallOutlineBtn, showOverlayBoxes && { backgroundColor: '#E8F5E9' }]}
                    >
                      <Ionicons name={showOverlayBoxes ? 'eye' : 'eye-off-outline'} size={14} color="#1B5E20" />
                      <Text style={styles.smallOutlineBtnText}>
                        {showOverlayBoxes ? 'BBoxes ON' : 'BBoxes OFF'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.formulaNote}>
                    Owned Local Captures: {datasetPayload.summary?.ownedLocalCaptures ?? 0} • Reference Augmented:{' '}
                    {datasetPayload.summary?.referenceAugmented ?? 0}
                  </Text>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                    {[
                      { k: 'ALL', l: 'All Captures' },
                      { k: 'Pigify Local Farm Field Capture (Owned Dataset)', l: 'Pigify Owned Field Data' },
                      { k: 'Augmented / Roboflow Reference', l: 'Reference Augmented' },
                    ].map((opt) => (
                      <TouchableOpacity
                        key={opt.k}
                        onPress={() => setSourceFilter(opt.k)}
                        style={[styles.filterPill, sourceFilter === opt.k && styles.filterPillActive]}
                      >
                        <Text style={[styles.filterPillText, sourceFilter === opt.k && styles.filterPillTextActive]}>
                          {opt.l}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {filteredDatasetRecords.map((rec) => {
                    const resolvedImg = rec.imageUrl?.startsWith('http')
                      ? rec.imageUrl
                      : buildApiUrl(rec.imageUrl || '/landing/swine-health-scan.jpg');
                    const speciesAnn = (rec.annotations || []).find((a) => a.type === 'species_breed');
                    const lesionAnn = (rec.annotations || []).find((a) => a.type === 'clinical_sign');
                    const isOwned = String(rec.sourceOrigin).includes('Pigify Local');

                    return (
                      <TouchableOpacity
                        key={rec.id || rec.sampleCode}
                        onPress={() => setSelectedDatasetRecord({ ...rec, resolvedImg })}
                        style={styles.datasetCard}
                      >
                        <View style={styles.datasetImageWrap}>
                          <Image source={{ uri: resolvedImg }} style={styles.datasetImage} resizeMode="cover" />
                          {showOverlayBoxes && speciesAnn?.bboxPct && (
                            <View
                              style={[
                                styles.bboxOverlay,
                                {
                                  left: `${speciesAnn.bboxPct[0]}%`,
                                  top: `${speciesAnn.bboxPct[1]}%`,
                                  width: `${speciesAnn.bboxPct[2]}%`,
                                  height: `${speciesAnn.bboxPct[3]}%`,
                                  borderColor: '#2E7D32',
                                },
                              ]}
                            >
                              <Text style={[styles.bboxTag, { backgroundColor: '#1B5E20' }]}>
                                {rec.breedClass}
                              </Text>
                            </View>
                          )}
                          {showOverlayBoxes && lesionAnn?.bboxPct && (
                            <View
                              style={[
                                styles.bboxOverlay,
                                {
                                  left: `${lesionAnn.bboxPct[0]}%`,
                                  top: `${lesionAnn.bboxPct[1]}%`,
                                  width: `${lesionAnn.bboxPct[2]}%`,
                                  height: `${lesionAnn.bboxPct[3]}%`,
                                  borderColor: '#FDB813',
                                },
                              ]}
                            >
                              <Text style={[styles.bboxTag, { backgroundColor: '#B45309' }]}>
                                {rec.diseaseClass}
                              </Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.datasetBody}>
                          <View style={styles.markerTopRow}>
                            <Text style={styles.markerTitle}>
                              {rec.sampleCode} • {rec.breedClass}
                            </Text>
                            <View
                              style={[
                                styles.alertChip,
                                {
                                  backgroundColor: isOwned ? '#E8F5E9' : '#EFF6FF',
                                  borderColor: isOwned ? '#2E7D32' : '#0038A8',
                                },
                              ]}
                            >
                              <Text style={[styles.alertChipText, { color: isOwned ? '#1B5E20' : '#0038A8' }]}>
                                {isOwned ? 'OWNED FIELD DB' : 'AUGMENTED REF'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.markerSub}>
                            {rec.speciesScientific} • {rec.diseaseClass}
                          </Text>
                          <Text style={styles.breedSummary}>
                            {rec.farmLocation} • {rec.cameraAngle} ({rec.imageResolution}) • Annotated by{' '}
                            {rec.annotatedBy}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Role Matrix Comparison Modal */}
      <Modal visible={roleMatrixModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>3-Role RBAC Matrix — May Access ba ang Barangay?</Text>
              <TouchableOpacity onPress={() => setRoleMatrixModalOpen(false)}>
                <Ionicons name="close" size={22} color="#1E293B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {[ROLES.FARM_OWNER, ROLES.BARANGAY_OFFICIAL, ROLES.CITY_VET_ADMIN].map((k) => {
                const r = DEFAULT_ROLE_DEFINITIONS[k];
                return (
                  <View key={k} style={styles.matrixRoleCard}>
                    <Text style={[styles.markerTitle, { color: r.color }]}>{r.title}</Text>
                    <Text style={styles.markerSub}>{r.scopeText}</Text>
                    <Text style={styles.breedSummary}>
                      • Scoped Heatmap: {r.capabilities.viewBarangayScopedHeatmap ? 'YES' : 'NO (Own Farm)'} | Log
                      Checkpoints: {r.capabilities.logBiosecurityCheckpoints ? 'YES' : 'NO'} | Official ASF Lab Cert:{' '}
                      {r.capabilities.certifyOfficialAsfLab ? 'YES' : 'NO (403 City Vet Only)'}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Piggery Pin Details Modal */}
      <Modal visible={!!selectedMarker} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedMarker && (
              <>
                <Text style={styles.cardKicker}>PIGGERY SURVEILLANCE POPUP</Text>
                <Text style={styles.cardTitle}>{selectedMarker.farmName}</Text>
                <Text style={styles.markerSub}>
                  Owner: {selectedMarker.ownerFullName} ({selectedMarker.barangayName})
                </Text>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownItem}>Total: {selectedMarker.totalPigs}</Text>
                  <Text style={styles.breakdownItem}>Healthy: {selectedMarker.healthyCount}</Text>
                  <Text style={styles.breakdownItem}>Obs: {selectedMarker.underObservationCount}</Text>
                  <Text style={[styles.breakdownItem, { color: '#DC2626', fontWeight: '800' }]}>
                    Infections: {selectedMarker.num_of_infections}
                  </Text>
                </View>
                <View style={[styles.ownerActionsRow, { marginTop: 14 }]}>
                  <TouchableOpacity
                    onPress={() =>
                      Linking.openURL(
                        `https://www.openstreetmap.org/?mlat=${selectedMarker.latitude}&mlon=${selectedMarker.longitude}#map=16/${selectedMarker.latitude}/${selectedMarker.longitude}`
                      )
                    }
                    style={styles.btnGold}
                  >
                    <Ionicons name="navigate-outline" size={14} color="#1E293B" />
                    <Text style={styles.btnGoldText}>Open Live OSM Map</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSelectedMarker(null)} style={styles.btnSecondary}>
                    <Text style={styles.btnSecondaryText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Edit Headcount Modal */}
      <Modal visible={!!editOwner} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Edit Herd Headcount — {editOwner?.farmName}</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {[
                { key: 'piglets', label: 'Piglets' },
                { key: 'growers', label: 'Growers' },
                { key: 'finishers', label: 'Finishers' },
                { key: 'sows', label: 'Sows' },
                { key: 'boars', label: 'Boars' },
                { key: 'confirmedAsfCount', label: 'Confirmed ASF (Red)' },
                { key: 'suspectedCount', label: 'Suspected Cases (Orange)' },
              ].map((fld) => (
                <View key={fld.key} style={{ marginTop: 10 }}>
                  <Text style={styles.inputLabel}>{fld.label}</Text>
                  <TextInput
                    keyboardType="numeric"
                    value={editForm[fld.key]}
                    onChangeText={(val) => setEditForm((prev) => ({ ...prev, [fld.key]: val }))}
                    style={styles.textInput}
                  />
                </View>
              ))}
            </ScrollView>
            <View style={[styles.ownerActionsRow, { marginTop: 14 }]}>
              <TouchableOpacity onPress={() => setEditOwner(null)} style={styles.btnSecondary}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveHeadcount} disabled={savingOwner} style={styles.btnPrimarySmall}>
                <Text style={styles.btnPrimarySmallText}>{savingOwner ? 'Saving...' : 'Save Changes'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Log Biosecurity Checkpoint Modal */}
      <Modal visible={checkpointModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Log Barangay Biosecurity Checkpoint</Text>
            <View style={{ marginTop: 10 }}>
              <Text style={styles.inputLabel}>Barangay</Text>
              <TextInput
                value={checkpointForm.barangayName}
                onChangeText={(v) => setCheckpointForm((p) => ({ ...p, barangayName: v }))}
                style={styles.textInput}
              />
              <Text style={styles.inputLabel}>Checkpoint Location</Text>
              <TextInput
                value={checkpointForm.checkpointName}
                onChangeText={(v) => setCheckpointForm((p) => ({ ...p, checkpointName: v }))}
                style={styles.textInput}
              />
              <Text style={styles.inputLabel}>Officer Name</Text>
              <TextInput
                value={checkpointForm.officerName}
                onChangeText={(v) => setCheckpointForm((p) => ({ ...p, officerName: v }))}
                style={styles.textInput}
              />
              <Text style={styles.inputLabel}>Vehicles Checked</Text>
              <TextInput
                keyboardType="numeric"
                value={checkpointForm.vehiclesChecked}
                onChangeText={(v) => setCheckpointForm((p) => ({ ...p, vehiclesChecked: v }))}
                style={styles.textInput}
              />
            </View>
            <View style={[styles.ownerActionsRow, { marginTop: 14 }]}>
              <TouchableOpacity onPress={() => setCheckpointModalOpen(false)} style={styles.btnSecondary}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitCheckpoint}
                disabled={savingCheckpoint}
                style={styles.btnPrimarySmall}
              >
                <Text style={styles.btnPrimarySmallText}>
                  {savingCheckpoint ? 'Submitting...' : 'Save Checkpoint'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Dataset Capture Detail Modal */}
      <Modal visible={!!selectedDatasetRecord} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedDatasetRecord && (
              <>
                <Text style={styles.cardKicker}>{selectedDatasetRecord.sourceOrigin}</Text>
                <Text style={styles.cardTitle}>{selectedDatasetRecord.sampleCode}</Text>
                <Image
                  source={{ uri: selectedDatasetRecord.resolvedImg }}
                  style={{ width: '100%', height: 170, borderRadius: 12, marginVertical: 10 }}
                  resizeMode="cover"
                />
                <Text style={styles.markerSub}>
                  Species: {selectedDatasetRecord.speciesScientific} ({selectedDatasetRecord.breedClass})
                </Text>
                <Text style={styles.markerSub}>Clinical Class: {selectedDatasetRecord.diseaseClass}</Text>
                <Text style={styles.breedSummary}>
                  Captured {selectedDatasetRecord.captureDate} • {selectedDatasetRecord.cameraAngle} • Verified by{' '}
                  {selectedDatasetRecord.verifiedByVet}
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedDatasetRecord(null)}
                  style={[styles.btnSecondary, { marginTop: 12 }]}
                >
                  <Text style={styles.btnSecondaryText}>Close Inspector</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (THEME) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.bgDeep || '#F4F7F4' },
    header: {
      backgroundColor: '#1B5E20',
      paddingHorizontal: 14,
      paddingBottom: 12,
      borderBottomWidth: 3,
      borderBottomColor: '#FDB813',
    },
    headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: 'rgba(255,255,255,0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerKicker: { fontSize: 9.5, fontWeight: '800', color: '#FDB813', letterSpacing: 0.7 },
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#FFFFFF' },
    rbacBadgeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#FDB813',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
    },
    rbacBadgeBtnText: { fontSize: 11, fontWeight: '900', color: '#1E293B' },
    roleStrip: { gap: 8, paddingTop: 10, paddingBottom: 6 },
    roleChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.28)',
    },
    roleChipActive: { backgroundColor: '#FDB813', borderColor: '#FFFFFF' },
    roleChipText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
    roleChipTextActive: { color: '#1E293B', fontWeight: '900' },
    roleScopeBar: {
      marginTop: 4,
      backgroundColor: 'rgba(0,0,0,0.18)',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    roleScopeText: { fontSize: 11, color: '#F1F5F9', lineHeight: 15 },
    brgySelectorStrip: { gap: 6, paddingTop: 8 },
    brgyMiniChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: 'rgba(255,255,255,0.15)',
    },
    brgyMiniChipActive: { backgroundColor: '#FFFFFF' },
    brgyMiniChipText: { fontSize: 10.5, color: '#FFFFFF', fontWeight: '700' },
    brgyMiniChipTextActive: { color: '#1B5E20', fontWeight: '800' },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: '#FFFFFF',
      padding: 6,
      gap: 6,
      borderBottomWidth: 1,
      borderBottomColor: '#C8E6C9',
    },
    tabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: '#F4F7F4',
    },
    tabBtnActive: { backgroundColor: '#1B5E20' },
    tabBtnText: { fontSize: 11, fontWeight: '800', color: '#1B5E20' },
    tabBtnTextActive: { color: '#FFFFFF' },
    centerBox: { paddingVertical: 60, alignItems: 'center' },
    loadingText: { marginTop: 10, fontSize: 13, color: '#475569', fontWeight: '600' },
    card: {
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#C8E6C9',
      padding: 14,
      marginBottom: 12,
    },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
    cardKicker: { fontSize: 10, fontWeight: '800', color: '#2E7D32', letterSpacing: 0.6 },
    cardTitle: { fontSize: 15.5, fontWeight: '900', color: '#1E293B', marginTop: 2 },
    formulaNote: { fontSize: 11.5, color: '#475569', marginTop: 4, lineHeight: 16 },
    smallOutlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderWidth: 1,
      borderColor: '#1B5E20',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    },
    smallOutlineBtnText: { fontSize: 11, fontWeight: '800', color: '#1B5E20' },
    filterPill: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: '#F4F7F4',
      borderWidth: 1,
      borderColor: '#CBD5E1',
      marginRight: 6,
    },
    filterPillActive: { backgroundColor: '#1B5E20', borderColor: '#FDB813' },
    filterPillText: { fontSize: 11, fontWeight: '700', color: '#475569' },
    filterPillTextActive: { color: '#FFFFFF' },
    markerRow: {
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 12,
      padding: 11,
      marginTop: 8,
      backgroundColor: '#F8FAFC',
    },
    markerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
    markerTitle: { fontSize: 13.5, fontWeight: '800', color: '#1E293B' },
    markerSub: { fontSize: 11.5, color: '#475569', marginTop: 2 },
    alertChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    alertChipText: { fontSize: 10, fontWeight: '800' },
    heatTrack: { height: 7, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden', marginVertical: 8 },
    heatFill: { height: '100%', borderRadius: 4 },
    markerMetaRow: { flexDirection: 'row', justifyContent: 'space-between' },
    markerMetaText: { fontSize: 11, color: '#334155', fontWeight: '600' },
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    kpiTile: {
      width: '48%',
      backgroundColor: '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#C8E6C9',
      padding: 12,
    },
    kpiLabel: { fontSize: 10, fontWeight: '800', color: '#64748B' },
    kpiVal: { fontSize: 20, fontWeight: '900', color: '#1E293B', marginTop: 2 },
    scopeNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: '#EFF6FF',
      borderWidth: 1,
      borderColor: '#93C5FD',
      borderRadius: 10,
      padding: 10,
      marginBottom: 10,
    },
    scopeNoticeText: { flex: 1, fontSize: 11.5, color: '#0038A8', fontWeight: '600' },
    breakdownRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
    breakdownItem: { fontSize: 11.5, fontWeight: '700', color: '#1E293B', backgroundColor: '#F4F7F4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    breedSummary: { fontSize: 11, color: '#64748B', marginTop: 8, lineHeight: 15 },
    ownerActionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    btnSecondary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: '#E8F5E9',
      borderWidth: 1,
      borderColor: '#A5D6A7',
    },
    btnSecondaryText: { fontSize: 12, fontWeight: '800', color: '#1B5E20' },
    btnGold: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: '#FDB813',
    },
    btnGoldText: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
    btnCertify: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: '#1B5E20',
    },
    btnCertifyLocked: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
    btnCertifyText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
    btnPrimarySmall: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#1B5E20',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 9,
    },
    btnPrimarySmallText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
    brgyCard: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10, marginTop: 10 },
    checkpointRow: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 8, marginTop: 8 },
    datasetCard: {
      borderWidth: 1,
      borderColor: '#C8E6C9',
      borderRadius: 14,
      overflow: 'hidden',
      marginTop: 10,
      backgroundColor: '#FFFFFF',
    },
    datasetImageWrap: { position: 'relative', width: '100%', height: 165, backgroundColor: '#E2E8F0' },
    datasetImage: { width: '100%', height: '100%' },
    bboxOverlay: { position: 'absolute', borderWidth: 2, borderRadius: 4 },
    bboxTag: { fontSize: 9.5, fontWeight: '800', color: '#FFFFFF', paddingHorizontal: 5, paddingVertical: 1, alignSelf: 'flex-start' },
    datasetBody: { padding: 11 },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
    modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#C8E6C9' },
    matrixRoleCard: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, marginTop: 8, borderWidth: 1, borderColor: '#E2E8F0' },
    inputLabel: { fontSize: 11, fontWeight: '800', color: '#1E293B', marginBottom: 4, marginTop: 6 },
    textInput: {
      borderWidth: 1,
      borderColor: '#CBD5E1',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
      fontSize: 13,
      color: '#1E293B',
      backgroundColor: '#F8FAFC',
    },
  });
