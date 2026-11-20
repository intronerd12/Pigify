/**
 * Pigify Surveillance, Heatmap, Pig & Owner Inventory, RBAC & Dataset Annotations Controller
 */

const {
  ROLES,
  ROLE_MATRIX,
  getRoleDefinition,
} = require('../middleware/rbacMiddleware');
const surveillanceStore = require('../services/surveillanceStore');

function scopeOwnersForRole(owners, rbac, barangayFilter = '') {
  const cleanFilter = String(barangayFilter || '').trim();
  let scoped = owners;

  if (rbac.role === ROLES.FARM_OWNER) {
    scoped = owners.filter((o) => o.ownerId === rbac.ownerId);
    if (scoped.length === 0 && owners.length > 0) scoped = [owners[0]];
    return scoped;
  }

  if (rbac.role === ROLES.BARANGAY_OFFICIAL) {
    const assigned = rbac.assignedBarangay || 'Barangay Barrientos';
    if (cleanFilter && cleanFilter !== 'ALL' && cleanFilter === assigned) {
      return owners.filter((o) => o.barangayName === assigned);
    }
    return owners.filter((o) => o.barangayName === assigned);
  }

  if (cleanFilter && cleanFilter !== 'ALL') {
    scoped = owners.filter((o) => o.barangayName === cleanFilter);
  }
  return scoped;
}

exports.getRoleMatrix = (req, res) => {
  const rbac = req.rbac;
  const allOwners = surveillanceStore.listAllOwners();
  const barangays = surveillanceStore.getAllBarangaysWithPiggeries().map((b) => b.barangayName);
  return res.json({
    success: true,
    activeRole: rbac.role,
    assignedBarangay: rbac.assignedBarangay,
    activeOwnerId: rbac.ownerId,
    activeDefinition: getRoleDefinition(rbac.role),
    roleMatrix: ROLE_MATRIX,
    availableBarangays: barangays,
    demoOwners: allOwners.slice(0, 6).map((o) => ({
      ownerId: o.ownerId,
      ownerFullName: o.ownerFullName,
      farmName: o.farmName,
      barangayName: o.barangayName,
    })),
  });
};

exports.getHeatmapData = (req, res) => {
  const rbac = req.rbac;
  const { barangay = 'ALL' } = req.query;
  const allOwners = surveillanceStore.listAllOwners();
  const allBarangays = surveillanceStore.getAllBarangaysWithPiggeries();

  let visibleOwners = scopeOwnersForRole(allOwners, rbac, barangay);

  // Scoped heatmap points: [lat, lng, intensityWeight]
  const heatPoints = visibleOwners
    .filter((o) => o.heatmapWeight > 0 || o.underObservationCount > 0)
    .map((o) => ({
      ownerId: o.ownerId,
      farmName: o.farmName,
      ownerFullName: o.ownerFullName,
      barangayName: o.barangayName,
      latitude: o.latitude,
      longitude: o.longitude,
      totalPigs: o.totalPigs,
      healthyCount: o.healthyCount,
      underObservationCount: o.underObservationCount,
      infectedOrSuspectedCount: o.infectedOrSuspectedCount,
      confirmedAsfCount: o.confirmedAsfCount,
      suspectedCount: o.suspectedCount,
      num_of_infections: o.num_of_infections,
      alertLevel: o.alertLevel,
      intensity: Math.max(0.25, o.confirmedAsfCount * 1.0 + o.suspectedCount * 0.6 + (o.underObservationCount > 0 ? 0.2 : 0)),
    }));

  // Barangay boundary circles respecting role scope
  const visibleBarangays =
    rbac.role === ROLES.FARM_OWNER
      ? allBarangays.filter((b) => visibleOwners.some((o) => o.barangayName === b.barangayName))
      : rbac.role === ROLES.BARANGAY_OFFICIAL
        ? allBarangays.map((b) => ({
            ...b,
            isAssignedBarangay: b.barangayName === rbac.assignedBarangay,
            isSummaryOnly: b.barangayName !== rbac.assignedBarangay,
          }))
        : barangay && barangay !== 'ALL'
          ? allBarangays.filter((b) => b.barangayName === barangay)
          : allBarangays;

  return res.json({
    success: true,
    role: rbac.role,
    assignedBarangay: rbac.assignedBarangay,
    city: 'Municipality of Luna, La Union',
    center: { lat: 16.853, lng: 120.3802 },
    heatPoints,
    markers: visibleOwners,
    barangaysWithPiggeries: visibleBarangays,
    allBarangayNames: allBarangays.map((b) => b.barangayName),
  });
};

exports.getOwnersInventory = (req, res) => {
  const rbac = req.rbac;
  const { barangay = 'ALL', healthStatus = 'ALL', search = '' } = req.query;
  const allOwners = surveillanceStore.listAllOwners();
  let visible = scopeOwnersForRole(allOwners, rbac, barangay);

  if (healthStatus && healthStatus !== 'ALL') {
    const hs = String(healthStatus).toLowerCase();
    if (hs === 'infected' || hs === 'red' || hs === 'orange') {
      visible = visible.filter((o) => o.infectedOrSuspectedCount > 0);
    } else if (hs === 'observation' || hs === 'yellow') {
      visible = visible.filter((o) => o.underObservationCount > 0 && o.infectedOrSuspectedCount === 0);
    } else if (hs === 'healthy' || hs === 'normal') {
      visible = visible.filter((o) => o.alertLevel === 'Normal');
    }
  }

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    visible = visible.filter(
      (o) =>
        o.ownerFullName.toLowerCase().includes(q) ||
        o.farmName.toLowerCase().includes(q) ||
        o.barangayName.toLowerCase().includes(q) ||
        o.rsbsaNumber.toLowerCase().includes(q)
    );
  }

  const totals = visible.reduce(
    (acc, o) => {
      acc.ownersCount += 1;
      acc.totalPigs += o.totalPigs;
      acc.healthyCount += o.healthyCount;
      acc.underObservationCount += o.underObservationCount;
      acc.infectedOrSuspectedCount += o.infectedOrSuspectedCount;
      acc.quarantinedCount += o.quarantinedCount;
      acc.mortalityCount += o.mortalityCount;
      acc.num_of_infections += o.num_of_infections;
      return acc;
    },
    {
      ownersCount: 0,
      totalPigs: 0,
      healthyCount: 0,
      underObservationCount: 0,
      infectedOrSuspectedCount: 0,
      quarantinedCount: 0,
      mortalityCount: 0,
      num_of_infections: 0,
    }
  );

  return res.json({
    success: true,
    role: rbac.role,
    assignedBarangay: rbac.assignedBarangay,
    activeOwnerId: rbac.ownerId,
    scopedNote:
      rbac.role === ROLES.FARM_OWNER
        ? 'FARM_OWNER Scope: Showing ONLY your own registered farm & herd inventory.'
        : rbac.role === ROLES.BARANGAY_OFFICIAL
          ? `BARANGAY_OFFICIAL Scope: Showing all registered piggeries in ${rbac.assignedBarangay}.`
          : 'CITY_VET_ADMIN Scope: Full Municipal Registry across all Barangays with piggeries.',
    totals,
    owners: visible,
    cctvSyncLog: surveillanceStore.loadStore().cctvSyncLog || [],
  });
};

exports.createOwnerInventory = (req, res) => {
  const rbac = req.rbac;
  if (rbac.role !== ROLES.CITY_VET_ADMIN && rbac.role !== ROLES.BARANGAY_OFFICIAL) {
    return res.status(403).json({
      success: false,
      code: 'RBAC_FORBIDDEN',
      message: 'Only Barangay Biosecurity Officers or the City Veterinarian may register new piggery owners.',
    });
  }

  const body = req.body || {};
  if (rbac.role === ROLES.BARANGAY_OFFICIAL && body.barangayName && body.barangayName !== rbac.assignedBarangay) {
    return res.status(403).json({
      success: false,
      code: 'RBAC_BARANGAY_SCOPE',
      message: `Barangay Official can only register owners inside ${rbac.assignedBarangay}.`,
    });
  }

  const created = surveillanceStore.createOrUpdateOwner(null, {
    ...body,
    barangayName:
      rbac.role === ROLES.BARANGAY_OFFICIAL
        ? rbac.assignedBarangay
        : body.barangayName || 'Barangay Magallanes (Poblacion)',
  });

  return res.status(201).json({ success: true, owner: created });
};

exports.updateOwnerInventory = (req, res) => {
  const rbac = req.rbac;
  const { ownerId } = req.params;
  const all = surveillanceStore.listAllOwners();
  const target = all.find((o) => o.ownerId === ownerId);

  if (!target) {
    return res.status(404).json({ success: false, message: 'Farm owner record not found.' });
  }

  if (rbac.role === ROLES.FARM_OWNER && target.ownerId !== rbac.ownerId) {
    return res.status(403).json({
      success: false,
      code: 'RBAC_OWNER_SCOPE',
      message: 'Farm Owners can only update their own piggery headcount and inventory.',
    });
  }

  if (rbac.role === ROLES.BARANGAY_OFFICIAL && target.barangayName !== rbac.assignedBarangay) {
    return res.status(403).json({
      success: false,
      code: 'RBAC_BARANGAY_SCOPE',
      message: `Barangay Official is scoped to ${rbac.assignedBarangay}.`,
    });
  }

  const body = { ...(req.body || {}) };
  // Prevent non-City Vet from marking officialLabCertified = true
  if (rbac.role !== ROLES.CITY_VET_ADMIN) {
    delete body.officialLabCertified;
    delete body.certifiedBy;
    delete body.certifiedAt;
  }

  const updated = surveillanceStore.createOrUpdateOwner(ownerId, body);
  return res.json({ success: true, owner: updated });
};

exports.certifyAsfLab = (req, res) => {
  // Protected by requireCapability('certifyOfficialAsfLab') -> CITY_VET_ADMIN only
  const { ownerId } = req.params;
  const { confirmedCount, notes, certifiedBy } = req.body || {};
  const updated = surveillanceStore.certifyOfficialAsfLab(ownerId, {
    confirmedCount,
    notes,
    certifiedBy: certifiedBy || 'Dr. Elena Ramos, DVM (City Vet / DA Admin)',
  });
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Owner/piggery not found.' });
  }
  return res.json({
    success: true,
    message: `Official DA/City Vet ASF Lab Confirmation issued for ${updated.farmName}.`,
    owner: updated,
  });
};

exports.syncCctvDetectionFlag = (req, res) => {
  const { ownerId, cameraId, pigId, symptom, confidence, decision } = req.body || {};
  const result = surveillanceStore.recordCctvDetectionFlag({
    ownerId,
    cameraId: cameraId || 'CAM-02',
    pigId: pigId || 'Pig #04',
    symptom: symptom || "Stage-2 ASF Redness ('Pula sa Baboy')",
    confidence: Number(confidence || 0.88),
    decision: decision || 'flagged',
  });
  return res.json({ success: true, ...result });
};

exports.getBarangayStatistics = (req, res) => {
  const rbac = req.rbac;
  const allBarangays = surveillanceStore.getAllBarangaysWithPiggeries();
  const checkpoints = surveillanceStore.listCheckpoints(
    rbac.role === ROLES.BARANGAY_OFFICIAL ? rbac.assignedBarangay : 'ALL'
  );

  // Barangay Officials see full detail for their assigned Barangay + neighbor summaries for border biosecurity
  // Farm Owners see only their own Barangay's anonymized alert status (cannot view other owners' private farm inventories)
  const barangays =
    rbac.role === ROLES.FARM_OWNER
      ? allBarangays.filter((b) =>
          surveillanceStore
            .listAllOwners()
            .some((o) => o.ownerId === rbac.ownerId && o.barangayName === b.barangayName)
        )
      : allBarangays.map((b) => ({
          ...b,
          isAssignedBarangay: rbac.role === ROLES.BARANGAY_OFFICIAL ? b.barangayName === rbac.assignedBarangay : true,
          accessMode:
            rbac.role === ROLES.CITY_VET_ADMIN
              ? 'full_city_admin'
              : b.barangayName === rbac.assignedBarangay
                ? 'full_barangay_scoped'
                : 'neighbor_border_summary',
        }));

  const citySummary = allBarangays.reduce(
    (acc, b) => {
      acc.barangaysWithPiggeries += 1;
      acc.totalPiggeries += b.piggeriesCount;
      acc.totalOwners += b.ownersCount;
      acc.totalSwinePopulation += b.totalPigs;
      acc.totalActiveInfections += b.num_of_infections;
      acc.affectedFarms += b.affectedFarmsCount;
      return acc;
    },
    {
      barangaysWithPiggeries: 0,
      totalPiggeries: 0,
      totalOwners: 0,
      totalSwinePopulation: 0,
      totalActiveInfections: 0,
      affectedFarms: 0,
    }
  );

  citySummary.cityMorbidityRatePct =
    citySummary.totalSwinePopulation > 0
      ? Number(((citySummary.totalActiveInfections / citySummary.totalSwinePopulation) * 100).toFixed(2))
      : 0;

  return res.json({
    success: true,
    role: rbac.role,
    assignedBarangay: rbac.assignedBarangay,
    citySummary,
    barangays,
    checkpoints,
  });
};

exports.createCheckpoint = (req, res) => {
  // Protected by requireCapability('logBiosecurityCheckpoints') -> BARANGAY_OFFICIAL & CITY_VET_ADMIN
  const rbac = req.rbac;
  const body = req.body || {};

  if (rbac.role === ROLES.BARANGAY_OFFICIAL && body.barangayName && body.barangayName !== rbac.assignedBarangay) {
    return res.status(403).json({
      success: false,
      code: 'RBAC_BARANGAY_SCOPE',
      message: `Barangay Official can only log checkpoints for ${rbac.assignedBarangay}.`,
    });
  }

  const item = surveillanceStore.addCheckpointLog({
    ...body,
    barangayName:
      rbac.role === ROLES.BARANGAY_OFFICIAL
        ? rbac.assignedBarangay
        : body.barangayName || 'Barangay Barrientos',
    officerRole: rbac.role,
  });
  return res.status(201).json({ success: true, checkpoint: item });
};

exports.getDatasetAnnotations = (req, res) => {
  const { sourceOrigin = 'ALL', speciesBreed = 'ALL', diseaseClass = 'ALL' } = req.query;
  const items = surveillanceStore.listDatasetAnnotations({ sourceOrigin, speciesBreed, diseaseClass });
  const allItems = surveillanceStore.listDatasetAnnotations({});

  const summary = {
    totalRecords: allItems.length,
    ownedLocalCaptures: allItems.filter((r) => String(r.sourceOrigin).includes('Owned Dataset')).length,
    referenceAugmented: allItems.filter((r) => !String(r.sourceOrigin).includes('Owned Dataset')).length,
    byBreed: allItems.reduce((acc, r) => {
      acc[r.breedClass] = (acc[r.breedClass] || 0) + 1;
      return acc;
    }, {}),
    byDiseaseClass: allItems.reduce((acc, r) => {
      acc[r.diseaseClass] = (acc[r.diseaseClass] || 0) + 1;
      return acc;
    }, {}),
  };

  return res.json({
    success: true,
    role: req.rbac.role,
    summary,
    records: items,
  });
};

exports.createDatasetAnnotation = (req, res) => {
  const created = surveillanceStore.addDatasetAnnotation(req.body || {});
  return res.status(201).json({ success: true, record: created });
};
