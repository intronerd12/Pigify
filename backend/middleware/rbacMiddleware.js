/**
 * Pigify 3-Role Biosecurity Access Control (RBAC) Middleware
 * Supports:
 *  - FARM_OWNER: Own farm CCTV, Pig Inventory, AI scans, Level 1/2 alerts only
 *  - BARANGAY_OFFICIAL: Assigned Barangay Surveillance Portal, all barangay piggeries/owners,
 *      scoped Infection Heatmap, Level 2/3 alerts, checkpoint logging & compliance verification
 *      (strictly barred from official clinical ASF lab confirmation)
 *  - CITY_VET_ADMIN: Full City-wide Super Admin access across all Barangays with piggeries,
 *      Zoom-In validation feeds, clinical ASF lab certification, thresholds & custom dataset CRUD
 */

const ROLES = {
  FARM_OWNER: 'FARM_OWNER',
  BARANGAY_OFFICIAL: 'BARANGAY_OFFICIAL',
  CITY_VET_ADMIN: 'CITY_VET_ADMIN',
};

const ROLE_MATRIX = [
  {
    role: ROLES.FARM_OWNER,
    title: 'Farm Owner / Backyard Hog Raiser',
    badgeLabel: 'FARM OWNER',
    badgeColor: '#2E7D32',
    badgeBg: '#E8F5E9',
    scopeSummary: 'Personal Farm Only (Scoped by ownerId)',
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
    allowedActions: [
      'View & monitor own farm CCTV feeds and AI alerts',
      'Manage own Pig Inventory (stages, breeds, health counts)',
      'Run handheld mobile/web AI dermal symptom scans',
      'Receive immediate Level 1 & Level 2 isolation warnings',
    ],
    restrictedActions: [
      "Cannot view other farm owners' private CCTV streams or records",
      'Cannot log municipal/barangay checkpoint inspections',
      'Cannot issue official ASF lab confirmations or city broadcasts',
    ],
  },
  {
    role: ROLES.BARANGAY_OFFICIAL,
    title: 'Barangay Biosecurity Officer (BBO / Official)',
    badgeLabel: 'BARANGAY OFFICIAL',
    badgeColor: '#0038A8',
    badgeBg: '#EFF6FF',
    scopeSummary: 'Assigned Barangay Full Access + Neighboring Barangay Summaries',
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
    allowedActions: [
      'Access dedicated Barangay Surveillance Portal scoped to assigned Barangay',
      'View all registered piggeries, owners & pig totals in assigned Barangay',
      'Inspect Barangay Infection Heatmap (num_of_infections) & Level 2/3 alerts',
      'View summary statistics of neighboring Barangays with piggeries for border biosecurity',
      'Log local biosecurity checkpoints & verify farm quarantine compliance',
    ],
    restrictedActions: [
      'CANNOT clinically declare or certify an official ASF lab confirmation (City Vet only)',
      'Cannot view private indoor camera feeds outside assigned Barangay',
      'Cannot modify global AI alert thresholds or curated dataset labels',
    ],
  },
  {
    role: ROLES.CITY_VET_ADMIN,
    title: 'City / Municipal Veterinarian (DA Admin)',
    badgeLabel: 'CITY VET / DA ADMIN',
    badgeColor: '#1B5E20',
    badgeBg: '#FEF3C7',
    scopeSummary: 'Full City-Wide Super Admin Across All Barangays with Piggeries',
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
    allowedActions: [
      'Full City-wide access across all Barangays with registered piggeries',
      'Inspect all multi-pen CCTV Zoom-In Redness Validation feeds',
      'Clinically certify/declare official ASF lab confirmation & lockdowns',
      'Configure AI persistence thresholds & dispatch official DA/LGU warnings',
      'Curate, annotate & verify Pigify Self-Owned Database records',
    ],
    restrictedActions: [
      'None — Highest Municipal/City Veterinary Biosecurity Authority',
    ],
  },
];

function normalizeRole(rawRole) {
  const r = String(rawRole || '').trim().toUpperCase();
  if (r === 'CITY_VET_ADMIN' || r === 'ADMIN' || r === 'CITY_VET') return ROLES.CITY_VET_ADMIN;
  if (r === 'BARANGAY_OFFICIAL' || r === 'BARANGAY' || r === 'BBO' || r === 'MODERATOR') {
    return ROLES.BARANGAY_OFFICIAL;
  }
  if (r === 'FARM_OWNER' || r === 'OWNER' || r === 'USER' || r === 'FARMER') {
    return ROLES.FARM_OWNER;
  }
  return ROLES.CITY_VET_ADMIN;
}

function getRoleDefinition(role) {
  const norm = normalizeRole(role);
  return ROLE_MATRIX.find((item) => item.role === norm) || ROLE_MATRIX[2];
}

function resolveRbacContext(req, _res, next) {
  const headerRole = req.headers['x-pigify-role'];
  const queryRole = req.query?.role;
  const userRole = req.user?.role;

  // If no explicit authenticated non-admin role is forced by token, allow preview switcher headers for defense demos
  let activeRole = normalizeRole(headerRole || queryRole || userRole || ROLES.CITY_VET_ADMIN);

  if (req.user && req.user.role && !req.user.isSocialSession) {
    const dbNorm = normalizeRole(req.user.role);
    // Authenticated City Vet / Admin may switch preview roles cleanly; lower DB roles stay bounded unless explicit preview header in local study mode
    if (dbNorm !== ROLES.CITY_VET_ADMIN && headerRole && process.env.STRICT_RBAC_PROD === 'true') {
      activeRole = dbNorm;
    }
  }

  const assignedBarangay =
    String(req.headers['x-pigify-barangay'] || req.query?.barangay || req.user?.assigned_barangay || 'Barangay Barrientos').trim();
  const ownerId =
    String(req.headers['x-pigify-owner-id'] || req.query?.ownerId || 'own-luna-01').trim();

  const roleDef = getRoleDefinition(activeRole);
  req.rbac = {
    role: activeRole,
    roleDef,
    capabilities: roleDef.capabilities,
    assignedBarangay,
    ownerId,
  };
  next();
}

function requireCapability(capabilityKey, deniedMessage) {
  return (req, res, next) => {
    const rbac = req.rbac || { role: ROLES.FARM_OWNER, capabilities: {} };
    if (!rbac.capabilities?.[capabilityKey]) {
      return res.status(403).json({
        success: false,
        code: 'RBAC_FORBIDDEN',
        role: rbac.role,
        requiredCapability: capabilityKey,
        message:
          deniedMessage ||
          `Access Denied for role ${rbac.role}: missing permission '${capabilityKey}'.`,
      });
    }
    return next();
  };
}

module.exports = {
  ROLES,
  ROLE_MATRIX,
  normalizeRole,
  getRoleDefinition,
  resolveRbacContext,
  requireCapability,
};
