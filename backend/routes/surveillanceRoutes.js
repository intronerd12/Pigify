const express = require('express');
const router = express.Router();
const { resolveRbacContext, requireCapability } = require('../middleware/rbacMiddleware');
const surveillanceController = require('../controllers/surveillanceController');

// Attach 3-Role Biosecurity RBAC Context (FARM_OWNER | BARANGAY_OFFICIAL | CITY_VET_ADMIN)
router.use(resolveRbacContext);

// Module 3: RBAC Matrix & Active Scope Info
router.get('/role-matrix', surveillanceController.getRoleMatrix);

// Module 1: 100% Free OpenStreetMap + Leaflet + leaflet.heat Payload (RBAC-scoped)
router.get('/heatmap', surveillanceController.getHeatmapData);

// Module 2: Pig Inventory & Farm Owner Registry (CRUD + CCTV Real-Time Deductions + Vet Lab Certification)
router.get('/owners', surveillanceController.getOwnersInventory);
router.post('/owners', surveillanceController.createOwnerInventory);
router.put('/owners/:ownerId', surveillanceController.updateOwnerInventory);
router.post('/sync-cctv-flag', surveillanceController.syncCctvDetectionFlag);
router.post(
  '/certify-asf/:ownerId',
  requireCapability(
    'certifyOfficialAsfLab',
    'Forbidden: Official ASF Lab Confirmation is strictly reserved for the City Veterinarian (CITY_VET_ADMIN).'
  ),
  surveillanceController.certifyAsfLab
);

// Module 4: Directory of All Barangays with Piggeries + Biosecurity Checkpoints
router.get('/barangays', surveillanceController.getBarangayStatistics);
router.post(
  '/checkpoints',
  requireCapability(
    'logBiosecurityCheckpoints',
    'Forbidden: Only Barangay Officials (BBO) or the City Veterinarian can log biosecurity checkpoints.'
  ),
  surveillanceController.createCheckpoint
);

// Module 6: Self-Owned Database & Dual Species/Disease Annotations Explorer
router.get('/dataset', surveillanceController.getDatasetAnnotations);
router.post(
  '/dataset',
  requireCapability(
    'manageCustomDataset',
    'Forbidden: Adding/editing curated training dataset annotations requires CITY_VET_ADMIN access.'
  ),
  surveillanceController.createDatasetAnnotation
);

module.exports = router;
