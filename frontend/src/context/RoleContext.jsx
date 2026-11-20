/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { API_BASE_URL } from '../config/api'

export const ROLES = {
  FARM_OWNER: 'FARM_OWNER',
  BARANGAY_OFFICIAL: 'BARANGAY_OFFICIAL',
  CITY_VET_ADMIN: 'CITY_VET_ADMIN',
}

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
      configureAlertThresholds: false,
      broadcastCityWarnings: false,
      manageCustomDataset: false,
      viewDatasetExplorer: true,
    },
  },
  BARANGAY_OFFICIAL: {
    role: 'BARANGAY_OFFICIAL',
    title: 'Barangay Biosecurity Officer (BBO / Official)',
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
      configureAlertThresholds: false,
      broadcastCityWarnings: false,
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
      configureAlertThresholds: true,
      broadcastCityWarnings: true,
      manageCustomDataset: true,
      viewDatasetExplorer: true,
    },
  },
}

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
]

export const DEMO_OWNER_OPTIONS = [
  { ownerId: 'own-luna-01', label: 'Ernesto Nisce — Nisce Heritage Piggery (Brgy. Barrientos)' },
  { ownerId: 'own-luna-03', label: 'Rogelio Sibuma — Magallanes Model Pen (Brgy. Magallanes)' },
  { ownerId: 'own-luna-05', label: 'Marilou Ancheta — Nalvo Norte Backyard Pen (Brgy. Nalvo Norte)' },
  { ownerId: 'own-luna-08', label: 'Ricardo Olba — Oaqui Border Piggery (Brgy. Oaqui No. 2)' },
  { ownerId: 'own-luna-10', label: 'Arnaldo Directo — Sto. Domingo Breeder Site (Brgy. Sto. Domingo Norte)' },
]

function detectDefaultRole() {
  try {
    const saved = localStorage.getItem('pigify-rbac-role')
    if (saved && DEFAULT_ROLE_DEFINITIONS[saved]) return saved
    const rawUser = localStorage.getItem('user')
    if (rawUser) {
      const u = JSON.parse(rawUser)
      const r = String(u?.role || '').toLowerCase()
      if (r === 'admin' || r === 'city_vet_admin') return ROLES.CITY_VET_ADMIN
      if (r === 'barangay_official' || r === 'moderator') return ROLES.BARANGAY_OFFICIAL
      return ROLES.CITY_VET_ADMIN
    }
  } catch {
    // Fallback to default City Vet role if storage JSON is malformed
  }
  return ROLES.CITY_VET_ADMIN
}

const RoleContext = createContext(null)

export const RoleProvider = ({ children }) => {
  const [activeRole, setActiveRoleState] = useState(detectDefaultRole)
  const [assignedBarangay, setAssignedBarangayState] = useState(
    () => localStorage.getItem('pigify-rbac-barangay') || 'Barangay Barrientos'
  )
  const [activeOwnerId, setActiveOwnerIdState] = useState(
    () => localStorage.getItem('pigify-rbac-owner') || 'own-luna-01'
  )
  const [roleMatrixOpen, setRoleMatrixOpen] = useState(false)

  const setActiveRole = useCallback((nextRole) => {
    const normalized = DEFAULT_ROLE_DEFINITIONS[nextRole] ? nextRole : ROLES.CITY_VET_ADMIN
    setActiveRoleState(normalized)
    try {
      localStorage.setItem('pigify-rbac-role', normalized)
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [])

  const setAssignedBarangay = useCallback((nextBrgy) => {
    const clean = String(nextBrgy || 'Barangay Barrientos').trim()
    setAssignedBarangayState(clean)
    try {
      localStorage.setItem('pigify-rbac-barangay', clean)
    } catch {
      // Ignore storage write errors
    }
  }, [])

  const setActiveOwnerId = useCallback((nextOwnerId) => {
    const clean = String(nextOwnerId || 'own-luna-01').trim()
    setActiveOwnerIdState(clean)
    try {
      localStorage.setItem('pigify-rbac-owner', clean)
    } catch {
      // Ignore storage write errors
    }
  }, [])

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('pigify:role-changed', {
        detail: { activeRole, assignedBarangay, activeOwnerId },
      })
    )
  }, [activeRole, assignedBarangay, activeOwnerId])

  const getRbacHeaders = useCallback(() => {
    const headers = {
      'X-Pigify-Role': activeRole,
      'X-Pigify-Barangay': assignedBarangay,
      'X-Pigify-Owner-Id': activeOwnerId,
    }
    try {
      const raw = localStorage.getItem('user')
      const u = raw ? JSON.parse(raw) : null
      if (u?.token) headers.Authorization = `Bearer ${u.token}`
    } catch {
      // Ignore token parsing issues in demo switcher mode
    }
    return headers
  }, [activeRole, assignedBarangay, activeOwnerId])

  const surveillanceFetch = useCallback(
    async (endpoint, options = {}) => {
      const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`
      const mergedHeaders = {
        ...getRbacHeaders(),
        ...(options.headers || {}),
      }
      return fetch(url, { ...options, headers: mergedHeaders })
    },
    [getRbacHeaders]
  )

  const roleMeta = DEFAULT_ROLE_DEFINITIONS[activeRole] || DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN

  const value = useMemo(
    () => ({
      activeRole,
      assignedBarangay,
      activeOwnerId,
      roleMeta,
      capabilities: roleMeta.capabilities,
      roleMatrixOpen,
      setRoleMatrixOpen,
      setActiveRole,
      setAssignedBarangay,
      setActiveOwnerId,
      getRbacHeaders,
      surveillanceFetch,
    }),
    [
      activeRole,
      assignedBarangay,
      activeOwnerId,
      roleMeta,
      roleMatrixOpen,
      setActiveRole,
      setAssignedBarangay,
      setActiveOwnerId,
      getRbacHeaders,
      surveillanceFetch,
    ]
  )

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>
}

export const useRole = () => {
  const ctx = useContext(RoleContext)
  if (!ctx) {
    return {
      activeRole: ROLES.CITY_VET_ADMIN,
      assignedBarangay: 'Barangay Barrientos',
      activeOwnerId: 'own-luna-01',
      roleMeta: DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN,
      capabilities: DEFAULT_ROLE_DEFINITIONS.CITY_VET_ADMIN.capabilities,
      roleMatrixOpen: false,
      setRoleMatrixOpen: () => {},
      setActiveRole: () => {},
      setAssignedBarangay: () => {},
      setActiveOwnerId: () => {},
      getRbacHeaders: () => ({}),
      surveillanceFetch: (url, opts) => fetch(url, opts),
    }
  }
  return ctx
}

export default RoleContext
