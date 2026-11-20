import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../services/api';

export const ROLES = {
  FARM_OWNER: 'FARM_OWNER',
  BARANGAY_OFFICIAL: 'BARANGAY_OFFICIAL',
  CITY_VET_ADMIN: 'CITY_VET_ADMIN',
};

export const DEFAULT_ROLE_DEFINITIONS = {
  FARM_OWNER: {
    role: 'FARM_OWNER',
    title: 'Farm Owner / Backyard Hog Raiser',
    shortLabel: 'Farm Owner',
    badgeLabel: 'FARM OWNER',
    color: '#2E7D32',
    bg: '#E8F5E9',
    border: '#A5D6A7',
    scopeText: 'Own Farm Only (Private Cameras & Herd Inventory)',
    capabilities: {
      viewOwnFarmCctv: true,
      viewOtherOwnersPrivateFeeds: false,
      manageOwnPigInventory: true,
      viewBarangayScopedHeatmap: false,
      viewAllBarangaysSummary: false,
      viewAllBarangaysFullData: false,
      logBiosecurityCheckpoints: false,
      verifyQuarantineCompliance: false,
      certifyOfficialAsfLab: false,
      manageCustomDataset: false,
      viewDatasetExplorer: true,
    },
  },
  BARANGAY_OFFICIAL: {
    role: 'BARANGAY_OFFICIAL',
    title: 'Barangay Biosecurity Officer (BBO)',
    shortLabel: 'Barangay Official',
    badgeLabel: 'BARANGAY OFFICIAL',
    color: '#0038A8',
    bg: '#EFF6FF',
    border: '#93C5FD',
    scopeText: 'Assigned Barangay Surveillance + Neighbor Summaries (No Lab Cert.)',
    capabilities: {
      viewOwnFarmCctv: true,
      viewOtherOwnersPrivateFeeds: false,
      manageOwnPigInventory: false,
      viewBarangayScopedHeatmap: true,
      viewAllBarangaysSummary: true,
      viewAllBarangaysFullData: false,
      logBiosecurityCheckpoints: true,
      verifyQuarantineCompliance: true,
      certifyOfficialAsfLab: false,
      manageCustomDataset: false,
      viewDatasetExplorer: true,
    },
  },
  CITY_VET_ADMIN: {
    role: 'CITY_VET_ADMIN',
    title: 'City Veterinarian / DA Admin',
    shortLabel: 'City Vet / DA Admin',
    badgeLabel: 'CITY VET / DA ADMIN',
    color: '#1B5E20',
    bg: '#FEF3C7',
    border: '#FDB813',
    scopeText: 'Full Municipal Super Admin Across All Barangays with Piggeries',
    capabilities: {
      viewOwnFarmCctv: true,
      viewOtherOwnersPrivateFeeds: true,
      manageOwnPigInventory: true,
      viewBarangayScopedHeatmap: true,
      viewAllBarangaysSummary: true,
      viewAllBarangaysFullData: true,
      logBiosecurityCheckpoints: true,
      verifyQuarantineCompliance: true,
      certifyOfficialAsfLab: true,
      manageCustomDataset: true,
      viewDatasetExplorer: true,
    },
  },
};

export const LUNA_BARANGAY_OPTIONS = [
  'Barangay Barrientos',
  'Barangay Magallanes (Poblacion)',
  'Barangay Nalvo Norte',
  'Barangay Ayaoan',
  'Barangay Rimos No. 3',
  'Barangay Oaqui No. 2',
  'Barangay Darigayos',
  'Barangay Sto. Domingo Norte',
  'Barangay Cantoria No. 1',
  'Barangay Victoria',
];

export const DEMO_OWNER_OPTIONS = [
  { ownerId: 'own-luna-01', label: 'Ernesto Nisce — Nisce Heritage Piggery (Brgy. Barrientos)' },
  { ownerId: 'own-luna-03', label: 'Rogelio Sibuma — Magallanes Model Pen (Brgy. Magallanes)' },
  { ownerId: 'own-luna-05', label: 'Marilou Ancheta — Nalvo Norte Backyard Pen (Brgy. Nalvo Norte)' },
  { ownerId: 'own-luna-08', label: 'Ricardo Olba — Oaqui Border Piggery (Brgy. Oaqui No. 2)' },
  { ownerId: 'own-luna-10', label: 'Arnaldo Directo — Sto. Domingo Breeder Site (Brgy. Sto. Domingo Norte)' },
];

const ROLE_KEY = '@pigify_mobile_rbac_role';
const BRGY_KEY = '@pigify_mobile_rbac_brgy';
const OWNER_KEY = '@pigify_mobile_rbac_owner';

const RoleContext = createContext(null);

export const RoleProvider = ({ children }) => {
  const [activeRole, setActiveRoleState] = useState(ROLES.CITY_VET_ADMIN);
  const [assignedBarangay, setAssignedBarangayState] = useState('Barangay Barrientos');
  const [activeOwnerId, setActiveOwnerIdState] = useState('own-luna-01');

  useEffect(() => {
    (async () => {
      try {
        const [r, b, o] = await Promise.all([
          AsyncStorage.getItem(ROLE_KEY),
          AsyncStorage.getItem(BRGY_KEY),
          AsyncStorage.getItem(OWNER_KEY),
        ]);
        if (r && DEFAULT_ROLE_DEFINITIONS[r]) setActiveRoleState(r);
        if (b) setAssignedBarangayState(b);
        if (o) setActiveOwnerIdState(o);
      } catch {
        // Default City Vet preview state
      }
    })();
  }, []);

  const setActiveRole = useCallback((nextRole) => {
    const clean = DEFAULT_ROLE_DEFINITIONS[nextRole] ? nextRole : ROLES.CITY_VET_ADMIN;
    setActiveRoleState(clean);
    AsyncStorage.setItem(ROLE_KEY, clean).catch(() => {});
  }, []);

  const setAssignedBarangay = useCallback((nextBrgy) => {
    const clean = String(nextBrgy || 'Barangay Barrientos').trim();
    setAssignedBarangayState(clean);
    AsyncStorage.setItem(BRGY_KEY, clean).catch(() => {});
  }, []);

  const setActiveOwnerId = useCallback((nextOwnerId) => {
    const clean = String(nextOwnerId || 'own-luna-01').trim();
    setActiveOwnerIdState(clean);
    AsyncStorage.setItem(OWNER_KEY, clean).catch(() => {});
  }, []);

  const roleMeta = DEFAULT_ROLE_DEFINITIONS[activeRole] || DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN;

  const surveillanceFetch = useCallback(
    async (endpoint, options = {}) => {
      const rbacHeaders = {
        'X-Pigify-Role': activeRole,
        'X-Pigify-Barangay': assignedBarangay,
        'X-Pigify-Owner-Id': activeOwnerId,
        ...(options.headers || {}),
      };
      return apiFetch(endpoint, { ...options, headers: rbacHeaders }, options.timeoutMs || 10000);
    },
    [activeRole, assignedBarangay, activeOwnerId]
  );

  const value = useMemo(
    () => ({
      ROLES,
      activeRole,
      assignedBarangay,
      activeOwnerId,
      roleMeta,
      capabilities: roleMeta.capabilities,
      setActiveRole,
      setAssignedBarangay,
      setActiveOwnerId,
      surveillanceFetch,
    }),
    [
      activeRole,
      assignedBarangay,
      activeOwnerId,
      roleMeta,
      setActiveRole,
      setAssignedBarangay,
      setActiveOwnerId,
      surveillanceFetch,
    ]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};

export const useRole = () => {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    return {
      ROLES,
      activeRole: ROLES.CITY_VET_ADMIN,
      assignedBarangay: 'Barangay Barrientos',
      activeOwnerId: 'own-luna-01',
      roleMeta: DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN,
      capabilities: DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN.capabilities,
      setActiveRole: () => {},
      setAssignedBarangay: () => {},
      setActiveOwnerId: () => {},
      surveillanceFetch: (ep, opts) => apiFetch(ep, opts),
    };
  }
  return ctx;
};
