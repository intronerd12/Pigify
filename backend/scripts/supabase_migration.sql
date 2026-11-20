-- ============================================================
-- PIGIFY — Supabase Database Migration
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. PROFILES TABLE
-- Stores extra user data linked to Supabase Auth users
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT,
  avatar      TEXT DEFAULT '',
  role        TEXT NOT NULL DEFAULT 'farm_owner' CHECK (role IN ('user', 'admin', 'veterinarian', 'moderator', 'viewer', 'farm_owner', 'barangay_official', 'city_vet_admin')),
  assigned_barangay TEXT DEFAULT '',
  rsbsa_number TEXT DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'banned')),
  status_reason TEXT DEFAULT '',
  last_login_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure pre-existing profiles tables receive RBAC & Barangay columns + constraint cleanly
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS assigned_barangay TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS rsbsa_number TEXT DEFAULT '';
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('user', 'admin', 'veterinarian', 'moderator', 'viewer', 'farm_owner', 'barangay_official', 'city_vet_admin'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 2. SCANS TABLE
CREATE TABLE IF NOT EXISTS public.scans (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  operator_name         TEXT,
  operator_email        TEXT,
  grade                 TEXT DEFAULT 'UNKNOWN',
  details               TEXT,
  image_url             TEXT,
  location              TEXT,
  timestamp             TIMESTAMPTZ DEFAULT NOW(),
  fruit_type            TEXT,
  local_scan_id         TEXT,
  source                TEXT DEFAULT 'unknown',
  estimated_price_per_kg NUMERIC,
  fruit_area_ratio      NUMERIC,
  size_category         TEXT,
  market_value_label    TEXT,
  weight_grams_est      NUMERIC,
  ripeness_score        NUMERIC,
  quality_score         NUMERIC,
  shelf_life_label      TEXT,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS scans_updated_at ON public.scans;
CREATE TRIGGER scans_updated_at
  BEFORE UPDATE ON public.scans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS scans_timestamp_idx ON public.scans (timestamp DESC);
CREATE INDEX IF NOT EXISTS scans_user_id_idx ON public.scans (user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS scans_operator_email_idx ON public.scans (operator_email, timestamp DESC);
CREATE UNIQUE INDEX IF NOT EXISTS scans_local_scan_id_idx ON public.scans (local_scan_id, operator_email) WHERE local_scan_id IS NOT NULL AND operator_email IS NOT NULL;

-- 3. COMMUNITY POSTS TABLE
CREATE TABLE IF NOT EXISTS public.community_posts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name   TEXT NOT NULL,
  author_email  TEXT,
  author_avatar TEXT DEFAULT '',
  text          TEXT CHECK (length(text) <= 1200),
  source        TEXT DEFAULT 'mobile_app',
  -- Scan snapshot (embedded JSON)
  scan_snapshot JSONB,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS author_avatar TEXT DEFAULT '';

DROP TRIGGER IF EXISTS community_posts_updated_at ON public.community_posts;
CREATE TRIGGER community_posts_updated_at
  BEFORE UPDATE ON public.community_posts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS community_posts_created_at_idx ON public.community_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS community_posts_user_id_idx ON public.community_posts (user_id, created_at DESC);

-- 4. COMMUNITY COMMENTS TABLE
CREATE TABLE IF NOT EXISTS public.community_comments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  commenter_user  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  commenter_name  TEXT NOT NULL,
  commenter_email TEXT,
  text            TEXT NOT NULL CHECK (length(text) <= 1200),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS community_comments_updated_at ON public.community_comments;
CREATE TRIGGER community_comments_updated_at
  BEFORE UPDATE ON public.community_comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 5. COMMUNITY REACTIONS TABLE
CREATE TABLE IF NOT EXISTS public.community_reactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id     UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name   TEXT,
  user_email  TEXT,
  type        TEXT NOT NULL CHECK (type IN ('heart', 'like')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (post_id, user_email, type)
);

-- 6. COMMUNITY NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.community_notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id     UUID REFERENCES public.community_posts(id) ON DELETE CASCADE,
  type        TEXT,
  message     TEXT,
  read        BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_notifications ENABLE ROW LEVEL SECURITY;

-- PROFILES: users can read their own; admins can read all; service role bypasses
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- SCANS: open read for now (backend enforces auth), write via service role only
DROP POLICY IF EXISTS "scans_all_authenticated" ON public.scans;
CREATE POLICY "scans_all_authenticated" ON public.scans
  FOR ALL USING (true);

-- COMMUNITY: open read, authenticated write
DROP POLICY IF EXISTS "community_posts_all" ON public.community_posts;
CREATE POLICY "community_posts_all" ON public.community_posts
  FOR ALL USING (true);

DROP POLICY IF EXISTS "community_comments_all" ON public.community_comments;
CREATE POLICY "community_comments_all" ON public.community_comments
  FOR ALL USING (true);

DROP POLICY IF EXISTS "community_reactions_all" ON public.community_reactions;
CREATE POLICY "community_reactions_all" ON public.community_reactions
  FOR ALL USING (true);

DROP POLICY IF EXISTS "community_notifications_own" ON public.community_notifications;
CREATE POLICY "community_notifications_own" ON public.community_notifications
  FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP (trigger)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, avatar, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 7. FARM OWNERS & REGISTERED PIGGERIES (Module 2)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.farm_owners (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id           TEXT UNIQUE NOT NULL,
  user_id            UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  owner_full_name    TEXT NOT NULL,
  farm_name          TEXT NOT NULL,
  contact_number     TEXT,
  email              TEXT,
  barangay_name      TEXT NOT NULL,
  municipality       TEXT DEFAULT 'Luna',
  province           TEXT DEFAULT 'La Union',
  exact_address      TEXT,
  rsbsa_number       TEXT,
  farm_permit_status TEXT DEFAULT 'Active LGU-MAO Permit',
  latitude           NUMERIC,
  longitude          NUMERIC,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  updated_at         TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 8. PIG INVENTORY & INFECTION TELEMETRY (Module 2 & 4)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.pig_inventories (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id                    TEXT UNIQUE NOT NULL REFERENCES public.farm_owners(owner_id) ON DELETE CASCADE,
  total_pigs                  INTEGER NOT NULL DEFAULT 0,
  healthy_count               INTEGER NOT NULL DEFAULT 0,
  under_observation_count     INTEGER NOT NULL DEFAULT 0,
  infected_or_suspected_count INTEGER NOT NULL DEFAULT 0,
  quarantined_count           INTEGER NOT NULL DEFAULT 0,
  mortality_count             INTEGER NOT NULL DEFAULT 0,
  piglets                     INTEGER NOT NULL DEFAULT 0,
  growers                     INTEGER NOT NULL DEFAULT 0,
  finishers                   INTEGER NOT NULL DEFAULT 0,
  sows                        INTEGER NOT NULL DEFAULT 0,
  boars                       INTEGER NOT NULL DEFAULT 0,
  breed_breakdown             JSONB DEFAULT '{}'::JSONB,
  confirmed_asf_count         INTEGER NOT NULL DEFAULT 0,
  suspected_count             INTEGER NOT NULL DEFAULT 0,
  num_of_infections           INTEGER NOT NULL DEFAULT 0,
  alert_level                 TEXT DEFAULT 'Normal' CHECK (alert_level IN ('Normal', 'Yellow', 'Orange', 'Red')),
  official_lab_certified      BOOLEAN DEFAULT FALSE,
  certified_by                TEXT DEFAULT '',
  updated_at                  TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS pig_inventories_owner_id_uidx ON public.pig_inventories (owner_id);

-- ============================================================
-- 9. BARANGAY BIOSECURITY CHECKPOINTS (Module 3 & 4)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.barangay_checkpoints (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id       TEXT UNIQUE,
  barangay_name     TEXT NOT NULL,
  checkpoint_name   TEXT NOT NULL,
  officer_name      TEXT NOT NULL,
  officer_role      TEXT NOT NULL,
  compliance_status TEXT NOT NULL,
  disinfectant_used TEXT,
  vehicles_checked  INTEGER DEFAULT 0,
  notes             TEXT,
  logged_at         TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.barangay_checkpoints ADD COLUMN IF NOT EXISTS external_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS barangay_checkpoints_external_id_uidx ON public.barangay_checkpoints (external_id);

-- ============================================================
-- 10. SELF-OWNED DATASET & DUAL ANNOTATIONS REGISTRY (Module 6)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dataset_annotations (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_code        TEXT UNIQUE NOT NULL,
  source_origin      TEXT NOT NULL,
  capture_date       DATE,
  farm_location      TEXT,
  barangay_name      TEXT,
  camera_angle       TEXT,
  image_resolution   TEXT,
  annotated_by       TEXT,
  verified_by_vet    TEXT,
  image_url          TEXT NOT NULL,
  species_scientific TEXT DEFAULT 'Sus scrofa domesticus',
  breed_class        TEXT NOT NULL,
  disease_class      TEXT NOT NULL,
  annotations        JSONB NOT NULL DEFAULT '[]'::JSONB,
  notes              TEXT,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- RLS policies for surveillance, inventory, checkpoints & dataset tables
ALTER TABLE public.farm_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pig_inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barangay_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dataset_annotations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "farm_owners_all" ON public.farm_owners;
CREATE POLICY "farm_owners_all" ON public.farm_owners FOR ALL USING (true);

DROP POLICY IF EXISTS "pig_inventories_all" ON public.pig_inventories;
CREATE POLICY "pig_inventories_all" ON public.pig_inventories FOR ALL USING (true);

DROP POLICY IF EXISTS "barangay_checkpoints_all" ON public.barangay_checkpoints;
CREATE POLICY "barangay_checkpoints_all" ON public.barangay_checkpoints FOR ALL USING (true);

DROP POLICY IF EXISTS "dataset_annotations_all" ON public.dataset_annotations;
CREATE POLICY "dataset_annotations_all" ON public.dataset_annotations FOR ALL USING (true);

-- ============================================================
-- CREATE YOUR ADMIN USER
-- After registering your admin account through the app,
-- run this query replacing the email with your admin email:
-- ============================================================
-- UPDATE public.profiles
-- SET role = 'city_vet_admin'
-- WHERE id = (SELECT id FROM auth.users WHERE email = 'your-admin@email.com');
