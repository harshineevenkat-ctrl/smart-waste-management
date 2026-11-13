-- ==============================================================================
-- SMART WASTE MANAGEMENT SYSTEM - PHASE 3 DATABASE MIGRATION
-- Real Hardware Integration, Telemetry Calibration, Hardware Commands & Indexes
-- Migration: 20261011000000_phase3_hardware_and_calibration.sql
-- ==============================================================================

-- 1. BIN CALIBRATIONS TABLE
CREATE TABLE IF NOT EXISTS public.bin_calibrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bin_id UUID UNIQUE NOT NULL REFERENCES public.bins(id) ON DELETE CASCADE,
    empty_distance_cm NUMERIC NOT NULL CHECK (empty_distance_cm > 0),
    full_distance_cm NUMERIC NOT NULL CHECK (full_distance_cm >= 0),
    full_threshold_percentage INTEGER NOT NULL DEFAULT 80 CHECK (full_threshold_percentage BETWEEN 1 AND 100),
    sensor_offline_timeout_seconds INTEGER NOT NULL DEFAULT 15 CHECK (sensor_offline_timeout_seconds >= 3),
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_calibration_distances CHECK (empty_distance_cm > full_distance_cm)
);

-- 2. HARDWARE COMMANDS AUDIT TABLE
CREATE TABLE IF NOT EXISTS public.hardware_commands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    command TEXT NOT NULL,
    bin_id UUID REFERENCES public.bins(id) ON DELETE SET NULL,
    requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    hardware_mode TEXT NOT NULL CHECK (hardware_mode IN ('mock', 'serial')),
    status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'acknowledged', 'failed', 'blocked')),
    response_message TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

-- 3. ENHANCE WASTE PREDICTIONS FOR ML CONTRACT
ALTER TABLE public.waste_predictions
    ADD COLUMN IF NOT EXISTS model_version TEXT,
    ADD COLUMN IF NOT EXISTS processing_time_ms INTEGER;

-- 4. PERFORMANCE & TELEMETRY INDEXES
CREATE INDEX IF NOT EXISTS idx_sensor_readings_bin_recorded 
    ON public.sensor_readings (bin_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_alerts_bin_resolved_created 
    ON public.alerts (bin_id, is_resolved, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_hardware_commands_created 
    ON public.hardware_commands (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_waste_predictions_user_created 
    ON public.waste_predictions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bin_calibrations_bin_id 
    ON public.bin_calibrations (bin_id);

-- 5. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.bin_calibrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hardware_commands ENABLE ROW LEVEL SECURITY;

-- 6. RLS POLICIES FOR BIN CALIBRATIONS
-- All authenticated users can view calibrations
CREATE POLICY "Allow authenticated users to read bin calibrations"
    ON public.bin_calibrations
    FOR SELECT
    TO authenticated
    USING (true);

-- Only corporation staff can insert or modify calibrations
CREATE POLICY "Allow corporation to insert bin calibrations"
    ON public.bin_calibrations
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

CREATE POLICY "Allow corporation to update bin calibrations"
    ON public.bin_calibrations
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

-- 7. RLS POLICIES FOR HARDWARE COMMANDS
-- Corporation staff can read all hardware command logs
CREATE POLICY "Allow corporation to view hardware command logs"
    ON public.hardware_commands
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

-- Corporation staff can insert actuator commands
CREATE POLICY "Allow corporation to insert hardware commands"
    ON public.hardware_commands
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

-- Corporation staff can update hardware commands (e.g. status acknowledgement)
CREATE POLICY "Allow corporation to update hardware commands"
    ON public.hardware_commands
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

-- 8. DEFAULT CALIBRATION SEED FOR PROTOTYPE BINS
-- Seed calibrations for prototype Organic (bin-001-organic) and Recyclable (bin-002-recycle)
INSERT INTO public.bin_calibrations (bin_id, empty_distance_cm, full_distance_cm, full_threshold_percentage, sensor_offline_timeout_seconds)
SELECT id, 40.0, 5.0, 80, 15
FROM public.bins
WHERE bin_code = 'BIN-ORG-001'
ON CONFLICT (bin_id) DO NOTHING;

INSERT INTO public.bin_calibrations (bin_id, empty_distance_cm, full_distance_cm, full_threshold_percentage, sensor_offline_timeout_seconds)
SELECT id, 40.0, 5.0, 80, 15
FROM public.bins
WHERE bin_code = 'BIN-REC-002'
ON CONFLICT (bin_id) DO NOTHING;

-- 9. ADD OPERATIONAL TABLES TO SUPABASE REALTIME PUBLICATION
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.bins;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.sensor_readings;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.collection_tasks;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.hardware_commands;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.system_events;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.bin_calibrations;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
    END IF;
END $$;
