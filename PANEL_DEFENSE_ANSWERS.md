# Pigify Technical Defense Specification & Panelist Q&A Architecture Guide

> Prepared for Panelist **Sir Julius Silang** — Addressing the 4 Core Computer Vision & System Validation Questions plus the **Two-Tier Surveillance Workflow** (Tier-1 Raspberry Pi / CCTV 24/7 First Monitoring -> Tier-2 Mobile Phone Camera Secondary Confirmation).

---

## Executive Architecture Summary: Two-Tier ASF Vision Pipeline

1. **Tier 1 — Continuous Stationary Pen Monitoring (Raspberry Pi 5 + CCTV / Uploaded Footage):**
   Runs 24/7 across a **2-Camera per Pen / 4-Camera Multi-Pen Grid** without stressing swine. Tracks individual pigs across frames, validates skin redness (`Pula sa Baboy`) through a two-stage ROI zoom + HSV/CIE-LAB pipeline, filters single-frame flicker via a persistence frame threshold (`N` continuous frames), and dispatches immediate alerts to the farm owner.
2. **Tier 2 — Handheld Mobile Phone Confirmation (`mobile/screens/ScanScreen.js`):**
   Once Tier 1 alerts the farm owner on mobile/web, the handler walks to the flagged pen (`Pen A` / `Pen B`), taps **Verify Phone** on the active Tier-1 alert inside the mobile app, and captures an up-close confirmation photo with the phone camera (`CameraView` / gallery upload). Confirming or dismissing the alert (`Confirm Case` vs. `Mark False Alarm`) synchronizes in real time back to `/api/cctv/alerts/:alertId/validate` and updates the Web Dashboard via Server-Sent Events (SSE).

---

## Panelist Question 1: How does the system accept both live pen cameras and recorded CCTV test footage?
### Dual Input Pipeline (`Live Stream + Recorded CCTV Video Upload`)

Both live streams and recorded CCTV files flow through the **exact same computer-vision tracking, two-stage erythema validation, and persistence alert engine** inside [`CctvPipelineCoordinator.process_frame()`](backend/cctv_engine.py):

- **Live Stream Mode (Real-Time 24/7 Monitoring):**
  - Supports RTSP IP streams (`rtsp://...`), USB/local webcams (`cv2.VideoCapture`), and Raspberry Pi 5 MJPEG feeds (`http://[IP]:8080/stream.mjpg`).
  - Backend endpoints in [`backend/cctv_engine.py`](backend/cctv_engine.py) (`start_live_camera`, `stop_live_camera`, `tick_live_camera`, `stream_live_mjpeg`) and Node proxy routes in [`backend/routes/cctvRoutes.js`](backend/routes/cctvRoutes.js) (`/api/cctv/live/start`, `/api/cctv/live/tick/:cameraId`, `/api/cctv/live/mjpeg/:cameraId`).
  - Frontend live stream URL input & start/stop tracking controls in [`CctvSurveillanceHub`](frontend/src/components/user/CctvSurveillanceHub.jsx).
- **Recorded CCTV Upload Mode (Defense Testing & Forensics):**
  - Accepts `.mp4`, `.avi`, `.mkv`, and `.mov` footage via `POST /api/cctv/upload-video` ([`cctvController.uploadCctvVideo`](backend/controllers/cctvController.js)) backed by [`analyze_cctv_video()`](backend/cctv_engine.py).
  - [`_decode_video_frames()`](backend/cctv_engine.py) extracts frames sequentially (`cv2.VideoCapture`, with `ffmpeg` and pure-Python decoder fallbacks when OpenCV codecs are absent on a host) and runs each frame identically through ByteTrack + Stage-1/Stage-2 validation + Persistence Alerting.
  - Interactive upload dropzone & per-slot switcher (`Live RTSP/RPi` vs. `CCTV Upload`) in [`CctvSurveillanceHub`](frontend/src/components/user/CctvSurveillanceHub.jsx).

---

## Panelist Question 2: *"Which pig is affected?"* — Individual Pig Identification & Multi-Object Tracking

- **Persistent Unique IDs (`Pig #01`, `Pig #02`, ..., `Pig #04`):**
  - [`SwineByteTrackTracker`](backend/cctv_engine.py) integrates **Ultralytics ByteTrack** (`model.track(bgr, persist=True, tracker="bytetrack.yaml", conf=0.35)`) whenever YOLO weights (`backend/ml_models/swine_yolo.pt` etc.) are present, and cleanly falls back to our IOU + velocity-prediction multi-object tracker (`_associate_iou_tracks`) maintaining IDs across temporary occlusions (up to 20 missed frames).
- **4-Field Per-Detection Tagging (`PersistenceAlertEngine.evaluate()` & `_annotate_full_frame()`):**
  1. **Camera / Pen ID:** `CAM-01` .. `CAM-04` mapped to `Pen A` / `Pen B`.
  2. **Persistent Tracking ID:** `Pig #01`, `Pig #02`, etc. drawn directly onto bounding boxes.
  3. **Spatial Zone Coordinates:** [`_infer_spatial_zone()`](backend/cctv_engine.py) partitions the pen into quadrant zones (`Zone NW: Feeder Trough`, `Zone NE: Drinking Nipple`, `Zone SW: Resting Corner`, `Zone SE: Center Floor`) alongside exact `[x1, y1, x2, y2]` bounding boxes.
  4. **Auto-Captured Annotated Snapshot:** Saves Base64 JPEG full-frame snapshots (`full_frame_snapshot`) with pen telemetry stamps, quadrant gridlines, pig IDs, and validated redness percentages.

---

## Panelist Question 3: How do you validate skin redness (*"Pula sa Baboy"*) and prevent red-light or dirt false alarms?
### Two-Stage Scanning & Zoom-In Validation Pipeline

Implemented in [`validate_erythema_two_stage()`](backend/cctv_engine.py) + [`ZoomValidationModal`](frontend/src/components/user/ZoomValidationModal.jsx):

- **Stage 1 — Primary Detection & High-Resolution ROI Auto-Zoom:**
  - Crops each tracked pig bounding box, isolates peak redness/cyanosis density via [`_locate_peak_erythema_subroi()`](backend/cctv_engine.py) (focusing on ear pinnae, snout, or flank lesions), and magnifies **2.4x–3.0x** (`Image.Resampling.LANCZOS`) into `zoom_roi_snapshot`.
- **Stage 2 — HSV & CIE-LAB Erythema Color-Space Validator + Artifact Rejection:**
  - [`_rgb_to_hsv_and_lab()`](backend/cctv_engine.py) computes HSV (`H`, `S`, `V`) and perceptually uniform **CIE-LAB (`L*`, `a*`, `b*`)** chromaticity (using `cv2.cvtColor` when installed, or vectorized ITU-R BT.709 sRGB -> D65 XYZ -> CIE-LAB math in NumPy).
  - Measures pathological erythema (`H <= 13 or H >= 166`, `S >= 52`, `a* >= 15`) and ASF purplish ear cyanosis (`H in [115..165]`, `a* >= 9`, `b* <= 5`, `L* < 58`).
  - **False-Positive Filters:**
    - Rejects **ambient red/infrared heat-lamp wash** when global background `a* > 24` covers >62% of the pen (`artifact_reason = "ambient_heat_lamp_wash"`).
    - Rejects **mud/brown dirt** (`H in [16..34]`, `b* > 18`, `a* < 14`).
    - Rejects **wet floor specular glare** (`V > 242`, `glare_pct > 55%`).
  - Generates `redness_heatmap_snapshot` via [`_apply_redness_colormap()`](backend/cctv_engine.py) showing exact spatial erythema heat concentration.
- **UI Zoom-In Validation Modal (`ZoomValidationModal.jsx`):**
  - Clicking any alert in the Real-Time Alert Drawer opens a 3-panel inspection dialog displaying: (1) Full Pen Frame with ByteTrack bounding box, (2) Stage-1 2x–4x Auto-Zoomed ROI Crop, (3) Stage-2 HSV/CIE-LAB Redness Heatmap + exact Erythema %, `a*` index, Confidence %, Persistence count, Tier-2 Mobile verification status, and **`Confirm ASF Suspect Case & Lock Alert`** / **`Mark as False Alarm`** buttons.

---

## Panelist Question 4: How do you prevent single-frame false alarms, manage multiple cameras, and integrate Phone + Raspberry Pi?

### A. Immediate Alert Engine with Anti-Flicker Persistence & Cooldown
- **Temporal Persistence Threshold ([`PersistenceAlertEngine.evaluate()`](backend/cctv_engine.py)):**
  Single-frame camera flicker never triggers alarms. A specific `(camera_id, pig_id)` must sustain `erythema_validated == True` AND `stage2_confidence >= 0.75` continuously for `N` consecutive frames (configurable 2–30 frames in UI; default production threshold 15–30 frames) before an alert is raised.
- **5-Minute Per-Pig Cooldown (`cooldown_seconds = 300.0`):**
  Once an alert fires for a given `Pig #ID` on a camera, repeat alerts for that same pig are throttled for 300 seconds so SMS/Telegram/Email channels aren't flooded.
- **Multi-Channel Dispatch ([`backend/controllers/cctvController.js`](backend/controllers/cctvController.js)):**
  1. **In-App Real-Time SSE + Siren:** Pushes live events over `/api/cctv/alerts/stream` (`broadcastSseEvent`) to [`CctvSurveillanceHub`](frontend/src/components/user/CctvSurveillanceHub.jsx) with a toggleable Web Audio siren (`playAlertChime`) and instant warning banner.
  2. **External Push Channels:** `dispatchExternalAlertChannels()` formats Timestamp, Camera/Pen Name, Pig ID, Symptom + Confidence, and zoomed snapshot details for **Telegram Bot API**, **SMS/Generic Webhooks**, and **SMTP Email** (`backend/config/email.js`).

### B. 2-Camera per Pen / 4-Camera Multi-Pen Hardware Layout
Configured explicitly in `_build_default_cameras()` ([`backend/cctv_engine.py`](backend/cctv_engine.py)) and rendered in the Multi-Camera Grid in [`CctvSurveillanceHub`](frontend/src/components/user/CctvSurveillanceHub.jsx):
- **`CAM-01` & `CAM-03` — Overhead Wide-Angle (1080p/2K, mounted 2.5m–3.0m):** Full-pen coverage, multi-pig ByteTrack ID persistence, and lethargy/isolation tracking.
- **`CAM-02` & `CAM-04` — Feeder Eye-Level Close-Up (1080p/4K, mounted 0.8m–1.2m):** Positioned at the feeding/drinking trough where pigs naturally pause—capturing undistorted ear, snout, and flank macro scans for HSV/CIE-LAB erythema validation.
- Each slot supports independent switching between **Live Stream** and **CCTV Video Upload**.

### C. Restored Mobile Phone Camera Scanner (`Tier 2 Secondary Confirmation`)
- Restored inside [`mobile/screens/ScanScreen.js`](mobile/screens/ScanScreen.js) using `CameraView` (`expo-camera`), `useCameraPermissions`, and `ImagePicker` (`expo-image-picker`) alongside `ScanService` endpoints ([`mobile/services/ScanService.js`](mobile/services/ScanService.js)):
  - **Tier 1 Tab (`Tier 1: RPi / CCTV`):** Shows active Tier-1 CCTV alerts (`ScanService.getCctvAlerts('pending_review')`) with a 1-tap **`Verify Phone`** button plus Raspberry Pi 5 Pen Vision controls.
  - **Tier 2 Tab (`Tier 2: Phone Scanner`):** Opens the live mobile phone `CameraView` viewfinder (with Native/Commercial melanin breed toggle, torch, camera flip, gallery upload, and optical capture) linked to the selected CCTV alert.
  - After scanning the suspect pig up close, the result view displays **`Confirm Case (Lock ASF)`** / **`Mark False Alarm`**, invoking `ScanService.validateCctvAlert()` (`POST /api/cctv/alerts/:alertId/validate`) so the confirmation updates both Mobile and Web in real time.

---

## Defense Live Demo Checklist
1. **Start Backend:** `cd backend; npm start` (auto-starts Express on `:5000` and FastAPI CV engine `uvicorn main:app` on `:8000`).
2. **Start Web Frontend:** `cd frontend; npm run dev` -> Navigate to `/ai-analysis` (**Scanner**).
3. **Demo Multi-Camera Grid & Dual Pipeline:** Toggle `CAM-02` between `Live RTSP/RPi` (`Start Live AI Tracking`) and `CCTV Upload` (`.mp4`/`.avi`/`.mkv`). Set Persistence Frames to `3–5` for quick defense demo.
4. **Demo Anti-Flicker + Zoom-In Modal:** Observe persistent `Pig #01` / `Pig #02` bounding boxes, Spatial Zones, and the triggered ASF Alert Drawer entry. Click **Inspect Zoom-In & Heatmap** to display the 2x–4x ROI crop, HSV/CIE-LAB redness heatmap overlay, and `Confirm` / `False Alarm` buttons.
5. **Demo Two-Tier Phone Confirmation (`mobile/screens/ScanScreen.js`):** Open the Pigify Mobile App -> **Scan** -> view the synced Tier-1 alert -> tap **Verify Phone** -> capture photo with Phone Camera -> submit **Confirm Case (Lock ASF)** and watch the Web Dashboard alert badge update via SSE.

---

# Part II: Surveillance, GIS Heatmap, Inventory, RBAC, DA Branding & Owned Dataset Architecture (Luna, La Union)

To directly answer panel questions regarding **GIS mapping costs, pig & owner headcounts, Barangay access ("May Access ba ang Barangay?"), institutional UI alignment, and dataset ownership/annotation rigor**, Pigify includes the following 6 integrated architecture modules:

### 1. 100% Free ASF Infection Heatmap (`Leaflet` + `OpenStreetMap` + `leaflet.heat`)
- **Zero-Cost Tile Stack:** Uses `leaflet`, `react-leaflet`, and `leaflet.heat` (`frontend/src/components/map/AsfLeafletHeatmap.jsx`) backed by public **OpenStreetMap** tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) with **no API keys or billing quotas**.
- **Infection Weighting Formula:** Centered on Luna, La Union (`16.8530°N, 120.3802°E`), heatmap intensity weights registered piggeries by `confirmedAsfCount * 1.0 + suspectedCount * 0.6`.
- **Interactive Popups & Layer Controls:** Clicking any pin marker displays Piggery & Owner Name, Barangay, Healthy / Under Observation / Suspected or Infected headcounts, `num_of_infections`, and Alert Level (`Normal`, `Yellow`, `Orange`, `Red`), with toggles for **Infection Heatmap Layer**, **Piggery Pins**, **Barangay Boundary Circles**, and **Filter by Barangay**.

### 2. Pig Inventory & Farm Owner Registry (`farm_owners`, `pig_inventories`)
- **Schema & Persistence (`backend/scripts/supabase_migration.sql` & `backend/services/surveillanceStore.js`):** Tracks Owner Profiles (`ownerId`, `ownerFullName`, `contactNumber`, `email`, `barangayName`, `exactAddress`, `rsbsaNumber`, `farmPermitStatus`), Health Breakdown (`healthyCount`, `underObservationCount`, `infectedOrSuspectedCount`, `quarantinedCount`, `mortalityCount`), Growth Stages (`piglets`, `growers`, `finishers`, `sows`, `boars`), and `Sus scrofa domesticus` breeds (`Large White`, `Landrace`, `Duroc`, `Native / Philippine Black Pig`, `Crossbreed`).
- **Live CCTV-to-Inventory Sync:** `cctvController.js` invokes `surveillanceStore.recordCctvDetectionFlag` and emits `inventory_updated` SSE events (and `/api/surveillance/sync-cctv-flag`), automatically updating headcounts when ASF symptoms persist across CCTV frames.

### 3. Role-Based Access Control (RBAC) — *"May Access ba ang Barangay?"*
Implemented in `backend/middleware/rbacMiddleware.js`, `frontend/src/context/RoleContext.jsx`, and `frontend/src/components/rbac/RoleMatrixModal.jsx` with a **live header Role Switcher** (`X-Pigify-Role`, `X-Pigify-Barangay`, `X-Pigify-Owner-Id`) for defense demonstration:
- **`FARM_OWNER`:** Scoped strictly to their own registered piggery, CCTV feeds (Pen A), Pig Inventory, and personal scan alerts.
- **`BARANGAY_OFFICIAL` (YES — Dedicated Barangay Access):** Accesses the scoped **Barangay Surveillance Portal** for their assigned Barangay (and summary border awareness of neighboring Barangays with piggeries), including local owners, Barangay swine totals, Infection Heatmap, Level 2/3 alerts, and **Biosecurity Checkpoint logging** (`POST /api/surveillance/checkpoints`). **Restricted (`HTTP 403 RBAC_FORBIDDEN`):** Cannot issue official clinical ASF lab certifications.
- **`CITY_VET_ADMIN` (City Veterinarian / DA Admin):** Full City-wide access across all Barangays with piggeries plus exclusive authority to certify official ASF laboratory confirmations (`POST /api/surveillance/certify-asf/:ownerId`).

### 4. Barangay Piggery Statistics & Biosecurity Checkpoints (`BarangayStatisticsPanel.jsx`)
- **Aggregated Surveillance Directory (`GET /api/surveillance/barangays`):** Compiles monitored Luna, La Union Barangays with piggeries, reporting focal officer, farm count, total swine population, `num_of_infections`, affected farm count, morbidity rate `%`, color-coded risk badges, Recharts bar/donut charts, and checkpoint verification logs.

### 5. Official Philippine Department of Agriculture (DA) Light-Mode Branding
- Styled cleanly across Web CSS (`frontend/src/theme.css`, headers, navigation, and dashboards) and Mobile theme tokens (`mobile/context/ThemeContext.js`, `mobile/App.js`) using **DA Forest Green (`#1B5E20`)**, **Leaf Green (`#2E7D32`)**, **Harvest Gold (`#FDB813`)**, **Barangay Civic Blue (`#0038A8`)**, and **Agricultural Mint-White (`#F4F7F4`) / Crisp White (`#FFFFFF`)** surfaces with accessible contrast.

### 6. Self-Owned Database & Dual Annotations Explorer (`DatasetExplorerPanel.jsx`)
- **Provenance Separation:** Explicitly distinguishes `Pigify Local Farm Field Capture (Owned Dataset)` records (served via `/api/dataset-samples` and `/api/training-uploads`) from `Augmented / Roboflow Reference` samples, complete with `captureDate`, `farmLocation`, `cameraAngle` (Overhead vs Close-Up Feeder), `imageResolution`, `annotatedBy`, and `verifiedByVet`.
- **Dual Bounding-Box & Polygon Overlay:** Supports simultaneous inspection of **`Sus scrofa domesticus` Breed Classes** (`Large White`, `Landrace`, `Duroc`, `Native Pig`) and **6 Clinical/Behavior Classes** (`ASF_Erythema_Ears`, `ASF_Erythema_Snout_Abdomen`, `ASF_Cyanosis_Purple_Patch`, `ASF_Hemorrhagic_Lesions`, `Behavioral_Lethargy_Recumbency`, `Healthy_Swine`).

---

## Defense Cheat Sheet (Paano Sagutin sa Panel — Oral Script)

1. **Paano gumagana yung Heat Map at Number of Infections? (Anong API ang gamit?)**
   > Gumamit kami ng **Leaflet.js + OpenStreetMap + `leaflet.heat`** (`AsfLeafletHeatmap.jsx`) na 100% free at open-source (walang credit card o expiring token). Kinukuha ng heatmap ang GPS coordinates ng bawat rehistradong piggery sa database at kinukuwenta ang thermal intensity base sa `num_of_infections` (`confirmedAsfCount * 1.0 + suspectedCount * 0.6`). Green = ASF-free, Yellow/Orange = under observation o suspected, at Red hotspot = mataas ang infection count sa barangay.
2. **Paano naka-track yung Inventory of Pigs at Owner?**
   > Bawat piggery ay naka-link sa Owner Profile (`ownerFullName`, contact number, **RSBSA ID**, Barangay address) at real-time Swine Inventory (`pig_inventories`) na hinati ayon sa **Growth Stage** (`piglets`, `growers`, `finishers`, `sows`, `boars`), **Breed/Species** (`Large White`, `Landrace`, `Duroc`, `Native`), at **Health Status**. Kapag may na-flag ang CCTV AI (`recordCctvDetectionFlag`), automatic na ina-update ng system ang bilang mula Healthy papuntang Under Observation / Suspected.
3. **May access ba ang Barangay? Ano-ano ang Roles sa system?**
   > Opo, may sariling dedicated access ang Barangay sa pamamagitan ng **3-Role RBAC (`rbacMiddleware.js`)**:
   > - **`FARM_OWNER`:** Sariling farm CCTV cameras, sariling Pig Inventory, at personal alerts lang.
   > - **`BARANGAY_OFFICIAL`:** Kita ang lahat ng piggeries at total pig inventory sa nakatalagang Barangay, Barangay Heatmap (`num_of_infections`), Level 2/3 alerts, at pwedeng mag-log ng quarantine checkpoints—ngunit naka-lock (`HTTP 403`) sa official clinical ASF lab confirmation.
   > - **`CITY_VET_ADMIN`:** Full Municipal access sa lahat ng Barangays, CCTV zoom-in redness validation, dataset registry curation, at exclusive ASF lab confirmation.
4. **Ano ang makikita sa Statistics at Details ng Barangay (All Barangays na may Piggery)?**
   > Sa **Barangay Piggery Statistics (`BarangayStatisticsPanel.jsx`)**, naka-lista ang lahat ng rehistradong Barangay na may piggery kasama ang **Total Piggery Owners**, **Total Swine Population**, **`num_of_infections` & Affected Farms**, **Morbidity Rate (%)**, at **Biosecurity Alert Badge** (`Green`, `Yellow`, `Orange`, `Red`).
5. **Bakit ganito ang kulay ng UI? (Department of Agriculture / Barangay Branding)**
   > Naka-align ang design system (`theme.css`) sa opisyal na **Department of Agriculture (DA)** at LGU branding: **DA Forest Green (`#1B5E20`)** at **Leaf Green (`#2E7D32`)** para sa agrikultura at kaligtasan ng livestock, **Harvest Golden Yellow (`#FDB813`)** para sa DA official seal highlights, **Barangay Civic Blue (`#0038A8`)** para sa LGU badges, at 4-tier semantic alert colors.
6. **Saan galing ang Database at paano ginawa ang Annotations ng Disease at Species?**
   > Naka-store sa **Self-Owned Local DB + Supabase (`dataset_annotations`)** kung saan hiwalay ang `Pigify Local Farm Field Capture (Owned Dataset)` sa `Augmented / Roboflow Reference`. Bawat larawan ay may **Dual-Layer Annotation**: **`Sus scrofa domesticus` Breed Bounding Box** + **Clinical Lesion Polygon/BBox Masks** (`ASF_Erythema_Ears`, `ASF_Erythema_Snout_Abdomen`, `ASF_Cyanosis_Purple_Patch`, `ASF_Hemorrhagic_Lesions`, `Behavioral_Lethargy_Recumbency`, `Healthy_Swine`).


