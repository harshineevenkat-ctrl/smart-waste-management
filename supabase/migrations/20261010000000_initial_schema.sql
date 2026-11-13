-- ==============================================================================
-- SMART WASTE MANAGEMENT SYSTEM - INITIAL DATABASE SCHEMA
-- Phase 1: Core Foundation, Roles, Bins, Sensor Telemetry & RLS Policies
-- Migration: 20261010000000_initial_schema.sql
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('household', 'corporation');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE waste_type AS ENUM ('organic', 'recyclable');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE bin_status AS ENUM ('normal', 'warning', 'full', 'offline');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE alert_severity AS ENUM ('low', 'medium', 'high');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE collection_status AS ENUM ('pending', 'assigned', 'collected');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'household',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. BINS TABLE
CREATE TABLE IF NOT EXISTS public.bins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bin_code TEXT UNIQUE NOT NULL,
    bin_name TEXT NOT NULL,
    waste_type waste_type NOT NULL,
    location_name TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    fill_level INTEGER NOT NULL DEFAULT 0 CHECK (fill_level BETWEEN 0 AND 100),
    status bin_status NOT NULL DEFAULT 'normal',
    last_updated TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT check_coordinates CHECK (
        (latitude IS NULL AND longitude IS NULL) OR 
        (latitude IS NOT NULL AND longitude IS NOT NULL)
    )
);

-- 5. SENSOR READINGS TABLE (HC-SR04 ultrasonic telemetry)
CREATE TABLE IF NOT EXISTS public.sensor_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bin_id UUID NOT NULL REFERENCES public.bins(id) ON DELETE CASCADE,
    device_id TEXT,
    distance_cm DOUBLE PRECISION NOT NULL CHECK (distance_cm >= 0),
    fill_percentage INTEGER NOT NULL CHECK (fill_percentage BETWEEN 0 AND 100),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. WASTE PREDICTIONS TABLE (AI Classification records)
CREATE TABLE IF NOT EXISTS public.waste_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    bin_id UUID REFERENCES public.bins(id) ON DELETE SET NULL,
    predicted_class TEXT NOT NULL CHECK (predicted_class IN ('ORGANIC', 'RECYCLABLE', 'UNKNOWN')),
    confidence NUMERIC(4,3) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
    selected_bin TEXT,
    action_taken TEXT NOT NULL,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. ALERTS TABLE (Corporation Notifications)
CREATE TABLE IF NOT EXISTS public.alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bin_id UUID REFERENCES public.bins(id) ON DELETE SET NULL,
    alert_type TEXT NOT NULL,
    message TEXT NOT NULL,
    severity alert_severity NOT NULL DEFAULT 'medium',
    is_resolved BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. COLLECTION TASKS TABLE (Municipal Dispatches)
CREATE TABLE IF NOT EXISTS public.collection_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bin_id UUID NOT NULL REFERENCES public.bins(id) ON DELETE CASCADE,
    priority alert_severity NOT NULL DEFAULT 'medium',
    status collection_status NOT NULL DEFAULT 'pending',
    assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. SYSTEM EVENTS TABLE (Audit & Hardware Activity Log)
CREATE TABLE IF NOT EXISTS public.system_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type TEXT NOT NULL,
    device_id TEXT,
    message TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    success BOOLEAN NOT NULL DEFAULT true,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_bins_code ON public.bins(bin_code);
CREATE INDEX IF NOT EXISTS idx_bins_status ON public.bins(status);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_bin_id ON public.sensor_readings(bin_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_waste_predictions_user ON public.waste_predictions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_unresolved ON public.alerts(is_resolved, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_collection_tasks_status ON public.collection_tasks(status, priority);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 11. TRIGGER FUNCTION: AUTO-UPDATE updated_at TIMESTAMP
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bins_updated_at ON public.bins;
CREATE TRIGGER trg_bins_updated_at
BEFORE UPDATE ON public.bins
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_alerts_updated_at ON public.alerts;
CREATE TRIGGER trg_alerts_updated_at
BEFORE UPDATE ON public.alerts
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_collection_tasks_updated_at ON public.collection_tasks;
CREATE TRIGGER trg_collection_tasks_updated_at
BEFORE UPDATE ON public.collection_tasks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 12. SECURITY DEFINER HELPER: SAFE ROLE CHECK (NO RECURSIVE POLICIES)
CREATE OR REPLACE FUNCTION public.get_auth_user_role()
RETURNS user_role AS $$
DECLARE
    v_role user_role;
BEGIN
    SELECT role INTO v_role
    FROM public.profiles
    WHERE id = auth.uid();
    
    RETURN v_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.is_corporation_user()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (SELECT public.get_auth_user_role() = 'corporation'::user_role);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- 13. AUTH USER SIGNUP TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_raw_role TEXT;
    v_role user_role;
    v_full_name TEXT;
BEGIN
    v_raw_role := NEW.raw_user_meta_data->>'role';
    IF v_raw_role IN ('household', 'corporation') THEN
        v_role := v_raw_role::user_role;
    ELSE
        v_role := 'household'::user_role;
    END IF;

    v_full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        split_part(NEW.email, '@', 1)
    );

    INSERT INTO public.profiles (id, full_name, email, role, created_at, updated_at)
    VALUES (NEW.id, v_full_name, NEW.email, v_role, now(), now())
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 14. PREVENT USERS FROM SELF-ESCALATING TO CORPORATION IN PROFILES
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.role <> NEW.role THEN
        -- Only service role / superuser can change roles directly
        IF auth.uid() IS NOT NULL AND auth.uid() = OLD.id THEN
            RAISE EXCEPTION 'Users cannot alter their own system role';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_self_role_escalation();

-- 15. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_events ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can read own profile or corporation can read all"
ON public.profiles FOR SELECT
USING (auth.uid() = id OR public.is_corporation_user());

CREATE POLICY "Users can update own non-role profile fields"
ON public.profiles FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Bins Policies: All authenticated users can view bins (locations & fill levels)
CREATE POLICY "Authenticated users can read bins"
ON public.bins FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Corporation users can manage bins"
ON public.bins FOR ALL
TO authenticated
USING (public.is_corporation_user())
WITH CHECK (public.is_corporation_user());

-- Sensor Readings Policies: Corporation can view readings
CREATE POLICY "Corporation users can read sensor readings"
ON public.sensor_readings FOR SELECT
TO authenticated
USING (public.is_corporation_user());

-- Waste Predictions Policies
CREATE POLICY "Households can read own predictions"
ON public.waste_predictions FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR public.is_corporation_user());

CREATE POLICY "Households can insert own predictions"
ON public.waste_predictions FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Alerts Policies
CREATE POLICY "Corporation users can view alerts"
ON public.alerts FOR SELECT
TO authenticated
USING (public.is_corporation_user());

CREATE POLICY "Corporation users can update alerts"
ON public.alerts FOR UPDATE
TO authenticated
USING (public.is_corporation_user())
WITH CHECK (public.is_corporation_user());

-- Collection Tasks Policies
CREATE POLICY "Corporation users can manage collection tasks"
ON public.collection_tasks FOR ALL
TO authenticated
USING (public.is_corporation_user())
WITH CHECK (public.is_corporation_user());

-- System Events Policies
CREATE POLICY "Corporation users can view system events"
ON public.system_events FOR SELECT
TO authenticated
USING (public.is_corporation_user());

-- 16. SEED DATA (IDEMPOTENT INSERT ... ON CONFLICT)
-- Seed Demo Bins
INSERT INTO public.bins (bin_code, bin_name, waste_type, location_name, latitude, longitude, fill_level, status)
VALUES 
    ('BIN-ORGANIC', 'Organic Bin (A Block)', 'organic', 'A Block', 10.65655, 77.03635, 35, 'normal'),
    ('BIN-RECYCLABLE', 'Recyclable Bin (B Block)', 'recyclable', 'B Block', 10.65545, 77.03655, 70, 'warning')
ON CONFLICT (bin_code) DO UPDATE 
SET bin_name = EXCLUDED.bin_name,
    waste_type = EXCLUDED.waste_type,
    location_name = EXCLUDED.location_name,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    fill_level = EXCLUDED.fill_level,
    status = EXCLUDED.status,
    last_updated = now();

-- Seed Demo Sensor Readings
INSERT INTO public.sensor_readings (bin_id, device_id, distance_cm, fill_percentage, recorded_at)
SELECT b.id, 'HC-SR04-DEV-01', 32.5, 35, now() - INTERVAL '15 minutes'
FROM public.bins b WHERE b.bin_code = 'BIN-ORGANIC'
LIMIT 1;

INSERT INTO public.sensor_readings (bin_id, device_id, distance_cm, fill_percentage, recorded_at)
SELECT b.id, 'HC-SR04-DEV-02', 15.0, 70, now() - INTERVAL '10 minutes'
FROM public.bins b WHERE b.bin_code = 'BIN-RECYCLABLE'
LIMIT 1;

-- Seed Demo Prediction
INSERT INTO public.waste_predictions (bin_id, predicted_class, confidence, selected_bin, action_taken, created_at)
SELECT b.id, 'ORGANIC', 0.942, 'BIN-ORGANIC', 'OPEN_ORGANIC_BIN', now() - INTERVAL '30 minutes'
FROM public.bins b WHERE b.bin_code = 'BIN-ORGANIC'
LIMIT 1;

-- Seed Demo Alert
INSERT INTO public.alerts (bin_id, alert_type, message, severity, is_resolved, created_at)
SELECT b.id, 'THRESHOLD_WARNING', 'Recyclable Bin has reached 70% capacity at Canteen.', 'medium', false, now() - INTERVAL '20 minutes'
FROM public.bins b WHERE b.bin_code = 'BIN-RECYCLABLE'
LIMIT 1;

-- Seed Demo Collection Task
INSERT INTO public.collection_tasks (bin_id, priority, status, created_at)
SELECT b.id, 'medium', 'pending', now() - INTERVAL '18 minutes'
FROM public.bins b WHERE b.bin_code = 'BIN-RECYCLABLE'
LIMIT 1;

-- Seed Demo System Event
INSERT INTO public.system_events (event_type, device_id, message, metadata, success)
VALUES (
    'HARDWARE_INITIALIZED',
    'ARDUINO_UNO_DEV',
    'Arduino Uno pin mapping verified: D5 Organic Servo, D6 Recyclable Servo, D8/D9 HC-SR04-1, D10/D11 HC-SR04-2.',
    '{"baudRate": 9600, "firmware": "v1.0-prototype"}'::jsonb,
    true
);
