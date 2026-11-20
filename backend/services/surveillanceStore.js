const fs = require('fs');
const path = require('path');
const { supabaseAdmin } = require('../config/supabase');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'pigify_surveillance_db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function computeAlertLevel(confirmedAsfCount, suspectedCount, underObservationCount) {
  if (confirmedAsfCount > 0) return 'Red';
  if (suspectedCount > 0) return 'Orange';
  if (underObservationCount > 0) return 'Yellow';
  return 'Normal';
}

function deriveReconciledOwner(raw) {
  const confirmedAsfCount = Math.max(0, Number(raw.confirmedAsfCount || 0));
  const suspectedCount = Math.max(0, Number(raw.suspectedCount || 0));
  const underObservationCount = Math.max(0, Number(raw.underObservationCount || 0));
  const quarantinedCount = Math.max(confirmedAsfCount, Number(raw.quarantinedCount || 0));
  const mortalityCount = Math.max(0, Number(raw.mortalityCount || 0));

  const stages = {
    piglets: Math.max(0, Number(raw.stages?.piglets ?? 0)),
    growers: Math.max(0, Number(raw.stages?.growers ?? 0)),
    finishers: Math.max(0, Number(raw.stages?.finishers ?? 0)),
    sows: Math.max(0, Number(raw.stages?.sows ?? 0)),
    boars: Math.max(0, Number(raw.stages?.boars ?? 0)),
  };

  const stageSum = stages.piglets + stages.growers + stages.finishers + stages.sows + stages.boars;
  const totalPigs = Math.max(
    stageSum,
    Number(raw.totalPigs || 0),
    confirmedAsfCount + suspectedCount + underObservationCount + quarantinedCount + mortalityCount
  );

  // Align stages if edited via health counts
  if (stageSum !== totalPigs) {
    stages.growers = Math.max(0, stages.growers + (totalPigs - stageSum));
  }

  const infectedOrSuspectedCount = confirmedAsfCount + suspectedCount;
  const occupiedNonHealthy =
    underObservationCount + infectedOrSuspectedCount + quarantinedCount + mortalityCount;
  const healthyCount = Math.max(0, totalPigs - occupiedNonHealthy);

  const numOfInfections = confirmedAsfCount + suspectedCount;
  const heatmapWeight = Number((confirmedAsfCount * 1.0 + suspectedCount * 0.6).toFixed(2));
  const alertLevel = computeAlertLevel(confirmedAsfCount, suspectedCount, underObservationCount);

  return {
    ...raw,
    totalPigs,
    healthyCount,
    underObservationCount,
    infectedOrSuspectedCount,
    quarantinedCount,
    mortalityCount,
    confirmedAsfCount,
    suspectedCount,
    num_of_infections: numOfInfections,
    heatmapWeight,
    alertLevel,
    stages,
    breeds: {
      largeWhite: Math.max(0, Number(raw.breeds?.largeWhite ?? 0)),
      landrace: Math.max(0, Number(raw.breeds?.landrace ?? 0)),
      duroc: Math.max(0, Number(raw.breeds?.duroc ?? 0)),
      nativeBlackPig: Math.max(0, Number(raw.breeds?.nativeBlackPig ?? 0)),
      crossbreed: Math.max(0, Number(raw.breeds?.crossbreed ?? 0)),
    },
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

const SEED_OWNERS = [
  {
    ownerId: 'own-luna-01',
    ownerFullName: 'Ernesto Nisce',
    farmName: 'Nisce Heritage Backyard Piggery',
    contactNumber: '0917-555-0192',
    email: 'ernesto.nisce@lunapiggery.ph',
    barangayName: 'Barangay Barrientos',
    exactAddress: 'Sitio Centro, Brgy. Barrientos, Luna, La Union',
    rsbsaNumber: '01-33-10-004-000182',
    farmPermitStatus: 'Under Quarantine Watch (LGU-MAO)',
    latitude: 16.8592,
    longitude: 120.3912,
    focalPerson: 'Kgd. Virgilio Sibuma (BBO)',
    cameraIds: ['CAM-01', 'CAM-02'],
    stages: { piglets: 8, growers: 10, finishers: 4, sows: 2, boars: 1 },
    breeds: { largeWhite: 4, landrace: 3, duroc: 0, nativeBlackPig: 15, crossbreed: 3 },
    underObservationCount: 2,
    confirmedAsfCount: 3,
    suspectedCount: 2,
    quarantinedCount: 3,
    mortalityCount: 1,
    officialLabCertified: true,
    certifiedBy: 'Dr. Elena Ramos, DVM (City/Municipal Vet)',
    certifiedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    recentAiFlags: [
      {
        id: 'flag-seed-1',
        pigId: 'Pig #04',
        cameraId: 'CAM-02',
        symptom: 'ASF_Erythema_Ears (88% Conf.)',
        at: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
  },
  {
    ownerId: 'own-luna-02',
    ownerFullName: 'Teresita Navalta',
    farmName: 'Navalta Smallholder Swine Pens',
    contactNumber: '0919-555-0411',
    email: 'teresita.navalta@lunapiggery.ph',
    barangayName: 'Barangay Barrientos',
    exactAddress: 'Purok 2 East, Brgy. Barrientos, Luna, La Union',
    rsbsaNumber: '01-33-10-004-000249',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8571,
    longitude: 120.3944,
    focalPerson: 'Kgd. Virgilio Sibuma (BBO)',
    cameraIds: ['CAM-03'],
    stages: { piglets: 6, growers: 8, finishers: 4, sows: 2, boars: 0 },
    breeds: { largeWhite: 8, landrace: 4, duroc: 2, nativeBlackPig: 4, crossbreed: 2 },
    underObservationCount: 1,
    confirmedAsfCount: 0,
    suspectedCount: 2,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-03',
    ownerFullName: 'Rogelio Sibuma',
    farmName: 'Magallanes Poblacion Model Pen',
    contactNumber: '0919-555-8821',
    email: 'rogelio.sibuma@lunapiggery.ph',
    barangayName: 'Barangay Magallanes (Poblacion)',
    exactAddress: 'Rizal St., Brgy. Magallanes (Poblacion), Luna, La Union',
    rsbsaNumber: '01-33-10-018-000091',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8532,
    longitude: 120.3804,
    focalPerson: 'Brgy. Sec. Clarita Ostrea (BBO)',
    cameraIds: ['CAM-04'],
    stages: { piglets: 12, growers: 14, finishers: 8, sows: 3, boars: 1 },
    breeds: { largeWhite: 22, landrace: 10, duroc: 2, nativeBlackPig: 0, crossbreed: 4 },
    underObservationCount: 2,
    confirmedAsfCount: 0,
    suspectedCount: 1,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-04',
    ownerFullName: 'Esteban Alviar',
    farmName: 'Alviar Poblacion Grower Compound',
    contactNumber: '0927-555-1904',
    email: 'esteban.alviar@lunapiggery.ph',
    barangayName: 'Barangay Magallanes (Poblacion)',
    exactAddress: 'Shrine Road, Brgy. Magallanes, Luna, La Union',
    rsbsaNumber: '01-33-10-018-000145',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8505,
    longitude: 120.3829,
    focalPerson: 'Brgy. Sec. Clarita Ostrea (BBO)',
    cameraIds: [],
    stages: { piglets: 5, growers: 8, finishers: 4, sows: 2, boars: 1 },
    breeds: { largeWhite: 10, landrace: 6, duroc: 0, nativeBlackPig: 0, crossbreed: 4 },
    underObservationCount: 1,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-05',
    ownerFullName: 'Marilou Ancheta',
    farmName: 'Nalvo Norte Coastal Backyard Pen',
    contactNumber: '0920-555-3104',
    email: 'marilou.ancheta@lunapiggery.ph',
    barangayName: 'Barangay Nalvo Norte',
    exactAddress: 'Bahay na Bato Coastline, Brgy. Nalvo Norte, Luna, La Union',
    rsbsaNumber: '01-33-10-022-000067',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8685,
    longitude: 120.3775,
    focalPerson: 'Kgd. Mateo Bautista (BBO)',
    cameraIds: [],
    stages: { piglets: 6, growers: 9, finishers: 5, sows: 2, boars: 1 },
    breeds: { largeWhite: 3, landrace: 4, duroc: 0, nativeBlackPig: 14, crossbreed: 2 },
    underObservationCount: 2,
    confirmedAsfCount: 0,
    suspectedCount: 1,
    quarantinedCount: 1,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-06',
    ownerFullName: 'Danilo Lomboy',
    farmName: 'Ayaoan Agro-Backyard Piggery',
    contactNumber: '0922-555-4311',
    email: 'danilo.lomboy@lunapiggery.ph',
    barangayName: 'Barangay Ayaoan',
    exactAddress: 'Purok 4 Ricefields, Brgy. Ayaoan, Luna, La Union',
    rsbsaNumber: '01-33-10-003-000310',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8440,
    longitude: 120.3885,
    focalPerson: 'Capt. Dominador Olba (BBO)',
    cameraIds: [],
    stages: { piglets: 9, growers: 11, finishers: 6, sows: 3, boars: 1 },
    breeds: { largeWhite: 5, landrace: 6, duroc: 7, nativeBlackPig: 2, crossbreed: 10 },
    underObservationCount: 2,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-07',
    ownerFullName: 'Carlito Corpuz',
    farmName: 'Rimos Coastal Swine Cooperative',
    contactNumber: '0917-555-6429',
    email: 'carlito.corpuz@lunapiggery.ph',
    barangayName: 'Barangay Rimos No. 3',
    exactAddress: 'Seaside Barangay Road, Brgy. Rimos No. 3, Luna, La Union',
    rsbsaNumber: '01-33-10-031-000118',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8620,
    longitude: 120.3710,
    focalPerson: 'Kgd. Lorna Directo (BBO)',
    cameraIds: [],
    stages: { piglets: 4, growers: 6, finishers: 3, sows: 2, boars: 0 },
    breeds: { largeWhite: 0, landrace: 2, duroc: 0, nativeBlackPig: 11, crossbreed: 2 },
    underObservationCount: 0,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-08',
    ownerFullName: 'Ricardo Olba',
    farmName: 'Oaqui Highway Border Piggery',
    contactNumber: '0918-555-2200',
    email: 'ricardo.olba@lunapiggery.ph',
    barangayName: 'Barangay Oaqui No. 2',
    exactAddress: 'Luna–Balaoan Prov. Road, Brgy. Oaqui No. 2, Luna, La Union',
    rsbsaNumber: '01-33-10-026-000402',
    farmPermitStatus: 'Border Checkpoint Monitored',
    latitude: 16.8485,
    longitude: 120.4020,
    focalPerson: 'Kgd. Romulo Ancheta (BBO)',
    cameraIds: [],
    stages: { piglets: 14, growers: 18, finishers: 10, sows: 4, boars: 2 },
    breeds: { largeWhite: 18, landrace: 20, duroc: 4, nativeBlackPig: 0, crossbreed: 6 },
    underObservationCount: 3,
    confirmedAsfCount: 1,
    suspectedCount: 2,
    quarantinedCount: 2,
    mortalityCount: 0,
    officialLabCertified: true,
    certifiedBy: 'Dr. Elena Ramos, DVM (City/Municipal Vet)',
    certifiedAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-09',
    ownerFullName: 'Nestor Ostrea',
    farmName: 'Darigayos Cove Backyard Herd',
    contactNumber: '0917-555-7764',
    email: 'nestor.ostrea@lunapiggery.ph',
    barangayName: 'Barangay Darigayos',
    exactAddress: 'Cove Inlet Rd., Brgy. Darigayos, Luna, La Union',
    rsbsaNumber: '01-33-10-011-000083',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8280,
    longitude: 120.3540,
    focalPerson: 'Capt. Hermogenes Nisce (BBO)',
    cameraIds: [],
    stages: { piglets: 7, growers: 9, finishers: 5, sows: 2, boars: 1 },
    breeds: { largeWhite: 2, landrace: 0, duroc: 2, nativeBlackPig: 16, crossbreed: 4 },
    underObservationCount: 1,
    confirmedAsfCount: 0,
    suspectedCount: 1,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-10',
    ownerFullName: 'Arnaldo Directo',
    farmName: 'Sto. Domingo Norte Breeder Site',
    contactNumber: '0920-555-9012',
    email: 'arnaldo.directo@lunapiggery.ph',
    barangayName: 'Barangay Sto. Domingo Norte',
    exactAddress: 'National Hwy Boundary, Brgy. Sto. Domingo Norte, Luna, La Union',
    rsbsaNumber: '01-33-10-035-000277',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8740,
    longitude: 120.3860,
    focalPerson: 'Kgd. Benedicto Lomboy (BBO)',
    cameraIds: [],
    stages: { piglets: 10, growers: 12, finishers: 8, sows: 4, boars: 1 },
    breeds: { largeWhite: 12, landrace: 8, duroc: 6, nativeBlackPig: 0, crossbreed: 9 },
    underObservationCount: 0,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-11',
    ownerFullName: 'Federico Balanon',
    farmName: 'Cantoria Agricultural Hog Farm',
    contactNumber: '0921-555-3418',
    email: 'federico.balanon@lunapiggery.ph',
    barangayName: 'Barangay Cantoria No. 1',
    exactAddress: 'Farm-to-Market Loop, Brgy. Cantoria No. 1, Luna, La Union',
    rsbsaNumber: '01-33-10-008-000159',
    farmPermitStatus: 'Provisional Backyard Permit',
    latitude: 16.8655,
    longitude: 120.3995,
    focalPerson: 'Capt. Bonifacio Corpuz (BBO)',
    cameraIds: [],
    stages: { piglets: 6, growers: 10, finishers: 6, sows: 2, boars: 0 },
    breeds: { largeWhite: 8, landrace: 6, duroc: 2, nativeBlackPig: 4, crossbreed: 4 },
    underObservationCount: 0,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
  {
    ownerId: 'own-luna-12',
    ownerFullName: 'Remedios Viloria',
    farmName: 'Victoria Riverside Native Nursery',
    contactNumber: '0928-555-6672',
    email: 'remedios.viloria@lunapiggery.ph',
    barangayName: 'Barangay Victoria',
    exactAddress: 'Zone 3 Riverside, Brgy. Victoria, Luna, La Union',
    rsbsaNumber: '01-33-10-039-000054',
    farmPermitStatus: 'Active LGU-MAO Permit',
    latitude: 16.8375,
    longitude: 120.3715,
    focalPerson: 'Kgd. MarissaViloria (BBO)',
    cameraIds: [],
    stages: { piglets: 7, growers: 6, finishers: 3, sows: 2, boars: 0 },
    breeds: { largeWhite: 0, landrace: 0, duroc: 0, nativeBlackPig: 15, crossbreed: 3 },
    underObservationCount: 0,
    confirmedAsfCount: 0,
    suspectedCount: 0,
    quarantinedCount: 0,
    mortalityCount: 0,
    officialLabCertified: false,
    certifiedBy: '',
    recentAiFlags: [],
  },
];

const SEED_CHECKPOINTS = [
  {
    id: 'chk-01',
    barangayName: 'Barangay Barrientos',
    checkpointName: 'Barrientos–Magallanes Biosecurity Footbath Gate',
    officerName: 'Kgd. Virgilio Sibuma (BBO)',
    officerRole: 'BARANGAY_OFFICIAL',
    complianceStatus: 'Quarantine Enforced',
    disinfectantUsed: 'Virkon S 1.5% + Slaked Lime Wheel Bath',
    vehiclesChecked: 14,
    notes: 'Blocked unauthorized live-hog trader tricycle at 06:30 AM. Perimeter footbaths replenished.',
    loggedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'chk-02',
    barangayName: 'Barangay Oaqui No. 2',
    checkpointName: 'Luna–Balaoan Highway Border Inspection Post',
    officerName: 'Kgd. Romulo Ancheta (BBO)',
    officerRole: 'BARANGAY_OFFICIAL',
    complianceStatus: 'Compliant — VHC Checked',
    disinfectantUsed: 'Sodium Hypochlorite 0.5% Spray Arch',
    vehiclesChecked: 29,
    notes: 'Checked Veterinary Health Certificates for 2 feed delivery trucks.',
    loggedAt: new Date(Date.now() - 3600000 * 7).toISOString(),
  },
];

const SEED_DATASET_RECORDS = [
  {
    id: 'ds-own-001',
    sampleCode: 'PGF-LUN-2026-001',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-10-14',
    farmLocation: 'Nisce Heritage Backyard Piggery — Pen A (Feeder)',
    barangayName: 'Barangay Barrientos, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'Axel Jillian Bumatay',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/african_swine_fever/african_swine_fever_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Native Pig',
    diseaseClass: 'ASF_Erythema_Ears',
    notes: 'Feeder trough macro capture showing hyperemic reddening along inner pinna & ear margins.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Native Pig)',
        bboxPct: [14, 16, 72, 74],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Erythema_Ears',
        bboxPct: [24, 18, 28, 25],
        polygonPct: [[25, 22], [38, 17], [51, 24], [47, 41], [27, 39]],
      },
    ],
  },
  {
    id: 'ds-own-002',
    sampleCode: 'PGF-LUN-2026-002',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-10-18',
    farmLocation: 'Magallanes Poblacion Model Pen — Pen B',
    barangayName: 'Barangay Magallanes (Poblacion), Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '3840x2160',
    annotatedBy: 'John Michael Danque',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/african_swine_fever/african_swine_fever_sample_02.jpg',
    fallbackImageUrl: '/landing/swine-scan-subject.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Large White',
    diseaseClass: 'ASF_Erythema_Snout_Abdomen',
    notes: 'Clear erythema flushing across snout bridge and ventral abdominal wall captured at 1.0m feeder rig.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Large White)',
        bboxPct: [10, 14, 78, 72],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Erythema_Snout_Abdomen',
        bboxPct: [16, 44, 34, 28],
        polygonPct: [[18, 48], [39, 44], [49, 59], [36, 71], [17, 65]],
      },
    ],
  },
  {
    id: 'ds-own-003',
    sampleCode: 'PGF-LUN-2026-003',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-10-21',
    farmLocation: 'Nisce Heritage Backyard Piggery — Isolation Stall',
    barangayName: 'Barangay Barrientos, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'Axel Jillian Bumatay',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/african_swine_fever/african_swine_fever_sample_03.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Landrace',
    diseaseClass: 'ASF_Cyanosis_Purple_Patch',
    notes: 'Violet-purple cyanotic discoloration on dependent ear tips & hindquarter dermis; CIE-LAB a* = 21.4.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Landrace)',
        bboxPct: [12, 12, 74, 76],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Cyanosis_Purple_Patch',
        bboxPct: [46, 22, 30, 32],
        polygonPct: [[48, 25], [69, 22], [75, 42], [62, 53], [46, 44]],
      },
    ],
  },
  {
    id: 'ds-own-004',
    sampleCode: 'PGF-LUN-2026-004',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-10-24',
    farmLocation: 'Nalvo Norte Coastal Backyard Pen — Grower Run',
    barangayName: 'Barangay Nalvo Norte, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'Davimher Landas',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/swine_erysipelas/swine_erysipelas_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Landrace',
    diseaseClass: 'ASF_Hemorrhagic_Lesions',
    notes: 'Raised hemorrhagic plaques logged for differential comparison between ASFV petechiae & Erysipelas.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Landrace)',
        bboxPct: [15, 18, 70, 68],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Hemorrhagic_Lesions',
        bboxPct: [38, 30, 26, 24],
        polygonPct: [[40, 33], [56, 30], [63, 45], [50, 54], [38, 46]],
      },
    ],
  },
  {
    id: 'ds-own-005',
    sampleCode: 'PGF-LUN-2026-005',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-10-27',
    farmLocation: 'Oaqui Highway Border Piggery — Pen C Overhead',
    barangayName: 'Barangay Oaqui No. 2, Luna, La Union',
    cameraAngle: 'Overhead',
    imageResolution: '2560x1440',
    annotatedBy: 'John Michael Danque',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/african_swine_fever/african_swine_fever_sample_04.jpg',
    fallbackImageUrl: '/landing/swine-biosecurity-pen.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Duroc',
    diseaseClass: 'Behavioral_Lethargy_Recumbency',
    notes: '2.8m overhead camera capture showing isolated lateral recumbency away from feeder cluster (>40.8°C MLX).',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Duroc)',
        bboxPct: [22, 28, 56, 46],
      },
      {
        type: 'clinical_sign',
        label: 'Behavioral_Lethargy_Recumbency',
        bboxPct: [24, 30, 52, 42],
        polygonPct: [[25, 34], [52, 29], [74, 48], [66, 70], [27, 67]],
      },
    ],
  },
  {
    id: 'ds-own-006',
    sampleCode: 'PGF-LUN-2026-006',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-11-01',
    farmLocation: 'Sto. Domingo Norte Breeder Site — Pen A',
    barangayName: 'Barangay Sto. Domingo Norte, Luna, La Union',
    cameraAngle: 'Overhead',
    imageResolution: '1920x1080',
    annotatedBy: 'Davimher Landas',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/healthy_swine/healthy_swine_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-biosecurity-pen.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Large White',
    diseaseClass: 'Healthy_Swine',
    notes: 'Healthy active feeding cohort with clean skin, normal locomotion, and zero erythema triggers.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Large White)',
        bboxPct: [18, 22, 62, 58],
      },
      {
        type: 'clinical_sign',
        label: 'Healthy_Swine',
        bboxPct: [21, 25, 56, 52],
        polygonPct: [[22, 26], [72, 25], [76, 68], [24, 74]],
      },
    ],
  },
  {
    id: 'ds-own-007',
    sampleCode: 'PGF-LUN-2026-007',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-11-03',
    farmLocation: 'Victoria Riverside Native Nursery — Bamboo Pen 1',
    barangayName: 'Barangay Victoria, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'Axel Jillian Bumatay',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/healthy_swine/healthy_swine_sample_02.jpg',
    fallbackImageUrl: '/landing/swine-scan-subject.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Native Pig',
    diseaseClass: 'Healthy_Swine',
    notes: 'Baseline Baboy Katutubo dark melanin validation showing intact coat and uninflamed ear margins.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Native Pig)',
        bboxPct: [16, 18, 66, 66],
      },
      {
        type: 'clinical_sign',
        label: 'Healthy_Swine',
        bboxPct: [20, 22, 58, 56],
        polygonPct: [[20, 24], [74, 23], [77, 72], [22, 75]],
      },
    ],
  },
  {
    id: 'ds-own-008',
    sampleCode: 'PGF-LUN-2026-008',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-11-05',
    farmLocation: 'Darigayos Cove Backyard Herd — Finishing Trough',
    barangayName: 'Barangay Darigayos, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '1920x1080',
    annotatedBy: 'John Michael Danque',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/porcine_dermatitis_pdns/porcine_dermatitis_pdns_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Duroc',
    diseaseClass: 'ASF_Hemorrhagic_Lesions',
    notes: 'Multifocal cutaneous hemorrhagic lesions on flank and thigh captured for Tier-2 differential screening.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Duroc)',
        bboxPct: [14, 16, 70, 68],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Hemorrhagic_Lesions',
        bboxPct: [34, 38, 34, 28],
        polygonPct: [[35, 42], [58, 37], [67, 54], [54, 65], [36, 59]],
      },
    ],
  },
  {
    id: 'ds-own-009',
    sampleCode: 'PGF-LUN-2026-009',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-11-07',
    farmLocation: 'Rimos Coastal Swine Coop — Nursery Pen',
    barangayName: 'Barangay Rimos No. 3, Luna, La Union',
    cameraAngle: 'Overhead',
    imageResolution: '1920x1080',
    annotatedBy: 'Davimher Landas',
    verifiedByVet: 'Pending PVO Spot-Check',
    imageUrl: '/api/dataset-samples/healthy_swine/healthy_swine_sample_03.jpg',
    fallbackImageUrl: '/landing/swine-biosecurity-pen.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Landrace',
    diseaseClass: 'Healthy_Swine',
    notes: 'Overhead wide-angle baseline frame with ByteTrack spatial zone mapping.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Landrace)',
        bboxPct: [20, 20, 60, 60],
      },
      {
        type: 'clinical_sign',
        label: 'Healthy_Swine',
        bboxPct: [24, 24, 52, 52],
        polygonPct: [[25, 25], [75, 26], [74, 74], [26, 72]],
      },
    ],
  },
  {
    id: 'ds-own-010',
    sampleCode: 'PGF-LUN-2026-010',
    sourceOrigin: 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: '2026-11-09',
    farmLocation: 'Ayaoan Agro-Backyard Piggery — Sow Stall',
    barangayName: 'Barangay Ayaoan, Luna, La Union',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '3840x2160',
    annotatedBy: 'Axel Jillian Bumatay',
    verifiedByVet: 'Dr. Elena Ramos (PVO Validator)',
    imageUrl: '/api/dataset-samples/sarcoptic_mange/sarcoptic_mange_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Native Pig',
    diseaseClass: 'ASF_Erythema_Ears',
    notes: 'Ear pinna inspection differentiating mild mechanical rubbing erythema vs. febrile ASF flare.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Native Pig)',
        bboxPct: [16, 14, 68, 72],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Erythema_Ears',
        bboxPct: [22, 20, 25, 22],
        polygonPct: [[23, 24], [38, 20], [46, 33], [36, 42], [22, 36]],
      },
    ],
  },
  {
    id: 'ds-ref-011',
    sampleCode: 'PGF-REF-2026-011',
    sourceOrigin: 'Augmented / Roboflow Reference',
    captureDate: '2026-09-20',
    farmLocation: 'Augmented Crossbreed Synthetic Scene #104',
    barangayName: 'Reference Augmentation Pool',
    cameraAngle: 'Close-Up Feeder',
    imageResolution: '800x600',
    annotatedBy: 'John Michael Danque',
    verifiedByVet: 'Roboflow QA Approved',
    imageUrl: '/api/dataset-samples/greasy_pig_disease/greasy_pig_disease_sample_01.jpg',
    fallbackImageUrl: '/landing/swine-scan-subject.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Large White',
    diseaseClass: 'ASF_Hemorrhagic_Lesions',
    notes: 'Multi-angle augmentation improving lesion robustness under dim shed illumination.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Large White)',
        bboxPct: [14, 15, 72, 70],
      },
      {
        type: 'clinical_sign',
        label: 'ASF_Hemorrhagic_Lesions',
        bboxPct: [32, 34, 30, 28],
        polygonPct: [[34, 36], [58, 34], [61, 55], [40, 60]],
      },
    ],
  },
  {
    id: 'ds-ref-012',
    sampleCode: 'PGF-REF-2026-012',
    sourceOrigin: 'Augmented / Roboflow Reference',
    captureDate: '2026-09-25',
    farmLocation: 'Augmented Clinical Validation Scene #188',
    barangayName: 'Reference Augmentation Pool',
    cameraAngle: 'Overhead',
    imageResolution: '800x600',
    annotatedBy: 'Davimher Landas',
    verifiedByVet: 'Roboflow QA Approved',
    imageUrl: '/api/dataset-samples/healthy_swine/healthy_swine_sample_04.jpg',
    fallbackImageUrl: '/landing/swine-biosecurity-pen.jpg',
    speciesScientific: 'Sus scrofa domesticus',
    breedClass: 'Duroc',
    diseaseClass: 'Healthy_Swine',
    notes: 'Clean coat Duroc reference class balancing class prior distribution.',
    annotations: [
      {
        type: 'species_breed',
        label: 'Sus scrofa domesticus (Duroc)',
        bboxPct: [18, 20, 64, 60],
      },
      {
        type: 'clinical_sign',
        label: 'Healthy_Swine',
        bboxPct: [22, 24, 56, 52],
        polygonPct: [[23, 25], [76, 25], [75, 74], [24, 73]],
      },
    ],
  },
];

let storeState = null;

function buildDefaultState() {
  return {
    city: 'Municipality of Luna, La Union',
    province: 'La Union (Region I)',
    center: { lat: 16.8530, lng: 120.3802 },
    owners: SEED_OWNERS.map(deriveReconciledOwner),
    checkpoints: [...SEED_CHECKPOINTS],
    datasetAnnotations: [...SEED_DATASET_RECORDS],
    cctvSyncLog: [],
    alertSettings: {
      persistenceThresholdFrames: 15,
      confidenceThreshold: 0.75,
      autoBroadcastCriticalRed: true,
    },
    lastUpdatedAt: new Date().toISOString(),
  };
}

function loadStore() {
  if (storeState) return storeState;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (raw && Array.isArray(raw.owners) && raw.owners.length > 0) {
        storeState = {
          ...buildDefaultState(),
          ...raw,
          owners: raw.owners.map(deriveReconciledOwner),
        };
        return storeState;
      }
    }
  } catch (err) {
    console.warn('[SurveillanceStore] Re-seeding due to read notice:', err.message);
  }
  storeState = buildDefaultState();
  saveStore();
  return storeState;
}

function saveStore() {
  if (!storeState) return;
  try {
    storeState.lastUpdatedAt = new Date().toISOString();
    fs.writeFileSync(DB_FILE, JSON.stringify(storeState, null, 2), 'utf8');
  } catch (err) {
    console.warn('[SurveillanceStore] Failed persisting JSON backup:', err.message);
  }
}

async function mirrorOwnerToSupabase(owner) {
  try {
    const { error: ownerErr } = await supabaseAdmin.from('farm_owners').upsert(
      {
        owner_id: owner.ownerId,
        owner_full_name: owner.ownerFullName,
        farm_name: owner.farmName,
        contact_number: owner.contactNumber,
        email: owner.email,
        barangay_name: owner.barangayName,
        exact_address: owner.exactAddress,
        rsbsa_number: owner.rsbsaNumber,
        farm_permit_status: owner.farmPermitStatus,
        latitude: owner.latitude,
        longitude: owner.longitude,
        updated_at: owner.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'owner_id' }
    );
    if (ownerErr) throw ownerErr;

    const { error: invErr } = await supabaseAdmin.from('pig_inventories').upsert(
      {
        owner_id: owner.ownerId,
        total_pigs: owner.totalPigs,
        healthy_count: owner.healthyCount,
        under_observation_count: owner.underObservationCount,
        infected_or_suspected_count: owner.infectedOrSuspectedCount,
        quarantined_count: owner.quarantinedCount,
        mortality_count: owner.mortalityCount,
        piglets: owner.stages?.piglets ?? 0,
        growers: owner.stages?.growers ?? 0,
        finishers: owner.stages?.finishers ?? 0,
        sows: owner.stages?.sows ?? 0,
        boars: owner.stages?.boars ?? 0,
        breed_breakdown: owner.breeds || {},
        confirmed_asf_count: owner.confirmedAsfCount,
        suspected_count: owner.suspectedCount,
        num_of_infections: owner.num_of_infections,
        alert_level: owner.alertLevel,
        official_lab_certified: Boolean(owner.officialLabCertified),
        certified_by: owner.certifiedBy || '',
        updated_at: owner.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'owner_id' }
    );
    if (invErr) throw invErr;
    return true;
  } catch (err) {
    return { error: err?.message || 'Supabase owner mirror notice' };
  }
}

async function mirrorCheckpointToSupabase(item) {
  try {
    const { error } = await supabaseAdmin.from('barangay_checkpoints').upsert(
      {
        external_id: item.id,
        barangay_name: item.barangayName,
        checkpoint_name: item.checkpointName,
        officer_name: item.officerName,
        officer_role: item.officerRole,
        compliance_status: item.complianceStatus,
        disinfectant_used: item.disinfectantUsed,
        vehicles_checked: item.vehiclesChecked || 0,
        notes: item.notes || '',
        logged_at: item.loggedAt || new Date().toISOString(),
      },
      { onConflict: 'external_id' }
    );
    if (error) throw error;
    return true;
  } catch (err) {
    return { error: err?.message || 'Supabase checkpoint mirror notice' };
  }
}

async function mirrorDatasetToSupabase(record) {
  try {
    const { error } = await supabaseAdmin.from('dataset_annotations').upsert(
      {
        sample_code: record.sampleCode,
        source_origin: record.sourceOrigin,
        capture_date: record.captureDate || null,
        farm_location: record.farmLocation || '',
        barangay_name: record.barangayName || '',
        camera_angle: record.cameraAngle || '',
        image_resolution: record.imageResolution || '',
        annotated_by: record.annotatedBy || '',
        verified_by_vet: record.verifiedByVet || '',
        image_url: record.imageUrl,
        species_scientific: record.speciesScientific || 'Sus scrofa domesticus',
        breed_class: record.breedClass,
        disease_class: record.diseaseClass,
        annotations: record.annotations || [],
        notes: record.notes || '',
      },
      { onConflict: 'sample_code' }
    );
    if (error) throw error;
    return true;
  } catch (err) {
    return { error: err?.message || 'Supabase dataset mirror notice' };
  }
}

async function syncAllToSupabase() {
  const db = loadStore();
  let ownersSynced = 0;
  let checkpointsSynced = 0;
  let datasetSynced = 0;
  const errors = [];

  for (const owner of db.owners || []) {
    const res = await mirrorOwnerToSupabase(owner);
    if (res === true) ownersSynced += 1;
    else if (res?.error) errors.push(`owner(${owner.ownerId}): ${res.error}`);
  }
  for (const chk of db.checkpoints || []) {
    const res = await mirrorCheckpointToSupabase(chk);
    if (res === true) checkpointsSynced += 1;
    else if (res?.error) errors.push(`checkpoint(${chk.id}): ${res.error}`);
  }
  for (const rec of db.datasetAnnotations || []) {
    const res = await mirrorDatasetToSupabase(rec);
    if (res === true) datasetSynced += 1;
    else if (res?.error) errors.push(`dataset(${rec.sampleCode}): ${res.error}`);
  }

  return { ownersSynced, checkpointsSynced, datasetSynced, errors };
}

function listAllOwners() {
  return loadStore().owners;
}

function getAllBarangaysWithPiggeries() {
  const owners = listAllOwners();
  const byBarangay = new Map();

  for (const own of owners) {
    const key = own.barangayName;
    if (!byBarangay.has(key)) {
      byBarangay.set(key, {
        barangayName: key,
        focalPerson: own.focalPerson || 'Designated BBO Officer',
        ownersCount: 0,
        piggeriesCount: 0,
        totalPigs: 0,
        healthyCount: 0,
        underObservationCount: 0,
        infectedOrSuspectedCount: 0,
        quarantinedCount: 0,
        mortalityCount: 0,
        confirmedAsfCount: 0,
        suspectedCount: 0,
        num_of_infections: 0,
        affectedFarmsCount: 0,
        centerLat: 0,
        centerLng: 0,
        hasOfficialLabConfirmed: false,
      });
    }
    const b = byBarangay.get(key);
    b.ownersCount += 1;
    b.piggeriesCount += 1;
    b.totalPigs += own.totalPigs;
    b.healthyCount += own.healthyCount;
    b.underObservationCount += own.underObservationCount;
    b.infectedOrSuspectedCount += own.infectedOrSuspectedCount;
    b.quarantinedCount += own.quarantinedCount;
    b.mortalityCount += own.mortalityCount;
    b.confirmedAsfCount += own.confirmedAsfCount;
    b.suspectedCount += own.suspectedCount;
    b.num_of_infections += own.num_of_infections;
    if (own.num_of_infections > 0 || own.underObservationCount > 0) {
      b.affectedFarmsCount += 1;
    }
    if (own.officialLabCertified) b.hasOfficialLabConfirmed = true;
    b.centerLat += Number(own.latitude || 16.853);
    b.centerLng += Number(own.longitude || 120.3802);
  }

  return Array.from(byBarangay.values())
    .map((b) => {
      const n = Math.max(1, b.piggeriesCount);
      const morbidityRatePct =
        b.totalPigs > 0 ? Number(((b.num_of_infections / b.totalPigs) * 100).toFixed(2)) : 0;

      let alertBadge = 'Green - ASF Free';
      let alertTone = '#2E7D32';
      if (b.confirmedAsfCount > 0) {
        alertBadge = 'Red - Quarantine Lockdown';
        alertTone = '#DC2626';
      } else if (b.suspectedCount > 0) {
        alertBadge = 'Orange - Suspected Case';
        alertTone = '#EA580C';
      } else if (b.underObservationCount > 0) {
        alertBadge = 'Yellow - Watch';
        alertTone = '#F59E0B';
      }

      return {
        ...b,
        centerLat: Number((b.centerLat / n).toFixed(5)),
        centerLng: Number((b.centerLng / n).toFixed(5)),
        morbidityRatePct,
        alertBadge,
        alertTone,
      };
    })
    .sort((a, b) => b.num_of_infections - a.num_of_infections || b.totalPigs - a.totalPigs);
}

function createOrUpdateOwner(ownerId, updates) {
  const db = loadStore();
  const idx = ownerId ? db.owners.findIndex((o) => o.ownerId === ownerId) : -1;

  if (idx >= 0) {
    const merged = deriveReconciledOwner({
      ...db.owners[idx],
      ...updates,
      ownerId: db.owners[idx].ownerId,
      stages: updates.stages ? { ...db.owners[idx].stages, ...updates.stages } : db.owners[idx].stages,
      breeds: updates.breeds ? { ...db.owners[idx].breeds, ...updates.breeds } : db.owners[idx].breeds,
      updatedAt: new Date().toISOString(),
    });
    db.owners[idx] = merged;
    saveStore();
    void mirrorOwnerToSupabase(merged);
    return merged;
  }

  const nextId = `own-luna-${String(db.owners.length + 1).padStart(2, '0')}-${Date.now().toString(36).slice(-3)}`;
  const created = deriveReconciledOwner({
    ownerId: nextId,
    ownerFullName: updates.ownerFullName || 'Registered Hog Raiser',
    farmName: updates.farmName || `${updates.barangayName || 'Luna'} Backyard Piggery`,
    contactNumber: updates.contactNumber || '0917-555-0100',
    email: updates.email || 'farmer@lunapiggery.ph',
    barangayName: updates.barangayName || 'Barangay Magallanes (Poblacion)',
    exactAddress: updates.exactAddress || 'Luna, La Union',
    rsbsaNumber: updates.rsbsaNumber || `01-33-10-000-${Math.floor(100000 + Math.random() * 899999)}`,
    farmPermitStatus: updates.farmPermitStatus || 'Provisional Backyard Permit',
    latitude: Number(updates.latitude) || 16.8545,
    longitude: Number(updates.longitude) || 120.3825,
    focalPerson: updates.focalPerson || 'Designated BBO Officer',
    cameraIds: Array.isArray(updates.cameraIds) ? updates.cameraIds : [],
    stages: updates.stages || { piglets: 4, growers: 6, finishers: 2, sows: 1, boars: 0 },
    breeds: updates.breeds || { largeWhite: 5, landrace: 4, duroc: 0, nativeBlackPig: 4, crossbreed: 0 },
    underObservationCount: Number(updates.underObservationCount || 0),
    confirmedAsfCount: Number(updates.confirmedAsfCount || 0),
    suspectedCount: Number(updates.suspectedCount || 0),
    quarantinedCount: Number(updates.quarantinedCount || 0),
    mortalityCount: Number(updates.mortalityCount || 0),
    officialLabCertified: Boolean(updates.officialLabCertified),
    certifiedBy: updates.certifiedBy || '',
    recentAiFlags: [],
  });
  db.owners.unshift(created);
  saveStore();
  void mirrorOwnerToSupabase(created);
  return created;
}

function recordCctvDetectionFlag({
  ownerId,
  cameraId = 'CAM-02',
  pigId = 'Pig #01',
  symptom = 'ASF Skin Erythema Flag',
  confidence = 0.86,
  decision = 'flagged', // 'flagged' | 'confirmed_case' | 'false_alarm'
}) {
  const db = loadStore();
  // Locate matching owner by explicit ownerId OR cameraId mapping (default Brgy. Barrientos Pen)
  let idx = ownerId ? db.owners.findIndex((o) => o.ownerId === ownerId) : -1;
  if (idx < 0) {
    idx = db.owners.findIndex((o) => Array.isArray(o.cameraIds) && o.cameraIds.includes(cameraId));
  }
  if (idx < 0) idx = 0;

  const target = { ...db.owners[idx] };
  if (decision === 'confirmed_case') {
    if (target.suspectedCount > 0) target.suspectedCount -= 1;
    else if (target.underObservationCount > 0) target.underObservationCount -= 1;
    target.confirmedAsfCount = (target.confirmedAsfCount || 0) + 1;
    target.quarantinedCount = Math.max(target.quarantinedCount || 0, target.confirmedAsfCount);
  } else if (decision === 'false_alarm') {
    if (target.suspectedCount > 0) target.suspectedCount -= 1;
    else if (target.underObservationCount > 0) target.underObservationCount -= 1;
  } else {
    // AI Tier-1 persistence alert flags 1 pig into Suspected / Under Observation
    target.suspectedCount = (target.suspectedCount || 0) + 1;
    target.underObservationCount = (target.underObservationCount || 0) + 1;
  }

  const flagEvent = {
    id: `flag-${Date.now().toString(36)}`,
    ownerId: target.ownerId,
    farmName: target.farmName,
    barangayName: target.barangayName,
    cameraId,
    pigId,
    symptom,
    confidence,
    decision,
    at: new Date().toISOString(),
  };

  target.recentAiFlags = [flagEvent, ...(target.recentAiFlags || [])].slice(0, 12);
  target.lastCctvFlagAt = flagEvent.at;

  const updated = deriveReconciledOwner(target);
  db.owners[idx] = updated;
  db.cctvSyncLog = [flagEvent, ...(db.cctvSyncLog || [])].slice(0, 40);
  saveStore();
  void mirrorOwnerToSupabase(updated);
  return { owner: updated, flagEvent };
}

function certifyOfficialAsfLab(ownerId, { certifiedBy = 'City Veterinarian (DA Admin)', confirmedCount, notes = '' }) {
  const db = loadStore();
  const idx = db.owners.findIndex((o) => o.ownerId === ownerId);
  if (idx < 0) return null;

  const curr = { ...db.owners[idx] };
  const promoted = Number.isFinite(Number(confirmedCount))
    ? Math.max(1, Number(confirmedCount))
    : Math.max(1, curr.confirmedAsfCount + curr.suspectedCount);

  curr.confirmedAsfCount = promoted;
  curr.suspectedCount = 0;
  curr.quarantinedCount = Math.max(curr.quarantinedCount || 0, promoted);
  curr.officialLabCertified = true;
  curr.certifiedBy = certifiedBy;
  curr.certifiedAt = new Date().toISOString();
  curr.farmPermitStatus = 'LOCKDOWN — Official DA/City Vet ASF Certification';
  if (notes) curr.vetCertificationNotes = notes;

  const updated = deriveReconciledOwner(curr);
  db.owners[idx] = updated;
  saveStore();
  void mirrorOwnerToSupabase(updated);
  return updated;
}

function listCheckpoints(barangayFilter = '') {
  const db = loadStore();
  if (!barangayFilter || barangayFilter === 'ALL') return db.checkpoints || [];
  return (db.checkpoints || []).filter((c) => c.barangayName === barangayFilter);
}

function addCheckpointLog(entry) {
  const db = loadStore();
  const item = {
    id: `chk-${Date.now().toString(36)}`,
    barangayName: entry.barangayName || 'Barangay Barrientos',
    checkpointName: entry.checkpointName || 'Barangay Biosecurity Checkpoint',
    officerName: entry.officerName || 'Barangay Biosecurity Officer',
    officerRole: entry.officerRole || 'BARANGAY_OFFICIAL',
    complianceStatus: entry.complianceStatus || 'Quarantine Compliance Verified',
    disinfectantUsed: entry.disinfectantUsed || 'Virkon S 1.5% / Slaked Lime',
    vehiclesChecked: Number(entry.vehiclesChecked || 0),
    notes: entry.notes || '',
    loggedAt: new Date().toISOString(),
  };
  db.checkpoints.unshift(item);
  if (db.checkpoints.length > 80) db.checkpoints.length = 80;
  saveStore();
  void mirrorCheckpointToSupabase(item);
  return item;
}

function listDatasetAnnotations({ sourceOrigin, speciesBreed, diseaseClass } = {}) {
  const db = loadStore();
  let items = [...(db.datasetAnnotations || [])];
  if (sourceOrigin && sourceOrigin !== 'ALL') {
    items = items.filter((r) => r.sourceOrigin === sourceOrigin);
  }
  if (speciesBreed && speciesBreed !== 'ALL') {
    items = items.filter((r) => String(r.breedClass).toLowerCase() === String(speciesBreed).toLowerCase());
  }
  if (diseaseClass && diseaseClass !== 'ALL') {
    items = items.filter((r) => r.diseaseClass === diseaseClass);
  }
  return items;
}

function addDatasetAnnotation(record) {
  const db = loadStore();
  const nextNum = (db.datasetAnnotations?.length || 0) + 1;
  const item = {
    id: `ds-custom-${Date.now().toString(36)}`,
    sampleCode: record.sampleCode || `PGF-LUN-${new Date().getFullYear()}-${String(nextNum).padStart(3, '0')}`,
    sourceOrigin: record.sourceOrigin || 'Pigify Local Farm Field Capture (Owned Dataset)',
    captureDate: record.captureDate || new Date().toISOString().slice(0, 10),
    farmLocation: record.farmLocation || 'Luna Backyard Swine Pen',
    barangayName: record.barangayName || 'Barangay Barrientos, Luna, La Union',
    cameraAngle: record.cameraAngle || 'Close-Up Feeder',
    imageResolution: record.imageResolution || '1920x1080',
    annotatedBy: record.annotatedBy || 'Axel Jillian Bumatay',
    verifiedByVet: record.verifiedByVet || 'Dr. Elena Ramos (City Vet Review)',
    imageUrl: record.imageUrl || '/landing/swine-health-scan.jpg',
    fallbackImageUrl: '/landing/swine-health-scan.jpg',
    speciesScientific: record.speciesScientific || 'Sus scrofa domesticus',
    breedClass: record.breedClass || 'Native Pig',
    diseaseClass: record.diseaseClass || 'ASF_Erythema_Ears',
    notes: record.notes || 'Curated local farm annotation uploaded to Pigify Local DB.',
    annotations:
      Array.isArray(record.annotations) && record.annotations.length > 0
        ? record.annotations
        : [
            {
              type: 'species_breed',
              label: `Sus scrofa domesticus (${record.breedClass || 'Native Pig'})`,
              bboxPct: [15, 16, 70, 70],
            },
            {
              type: 'clinical_sign',
              label: record.diseaseClass || 'ASF_Erythema_Ears',
              bboxPct: [28, 22, 30, 26],
              polygonPct: [[30, 24], [52, 22], [58, 40], [42, 48], [28, 38]],
            },
          ],
    createdAt: new Date().toISOString(),
  };
  db.datasetAnnotations.unshift(item);
  saveStore();
  void mirrorDatasetToSupabase(item);
  return item;
}

module.exports = {
  loadStore,
  listAllOwners,
  getAllBarangaysWithPiggeries,
  createOrUpdateOwner,
  recordCctvDetectionFlag,
  certifyOfficialAsfLab,
  listCheckpoints,
  addCheckpointLog,
  listDatasetAnnotations,
  addDatasetAnnotation,
  syncAllToSupabase,
};
