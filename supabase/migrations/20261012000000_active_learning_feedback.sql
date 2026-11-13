-- ==============================================================================
-- AI-BASED AGENTIC SMART WASTE MANAGEMENT SYSTEM
-- Active Learning Human-in-the-Loop Feedback Schema & Policies
-- Migration: 20261012000000_active_learning_feedback.sql
-- ==============================================================================

-- 1. MODEL FEEDBACK TABLE
CREATE TABLE IF NOT EXISTS public.model_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_id UUID REFERENCES public.waste_predictions(id) ON DELETE SET NULL,
    submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    image_url TEXT,
    raw_model_class TEXT,
    model_confidence NUMERIC(5,4) CHECK (model_confidence >= 0 AND model_confidence <= 1),
    corrected_class TEXT NOT NULL CHECK (corrected_class IN (
        'Bouteille_plastique',
        'Brique_en_carton',
        'Emballage_metallique',
        'Ordure_ménagère',
        'Papier_Carton',
        'Verre',
        'organic'
    )),
    feedback_source TEXT NOT NULL DEFAULT 'household_user',
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN (
        'pending_review',
        'approved',
        'rejected',
        'exported_for_training'
    )),
    notes TEXT,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. INDEXES FOR ACTIVE LEARNING QUERIES & AUDIT
CREATE INDEX IF NOT EXISTS idx_model_feedback_status_created
    ON public.model_feedback (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_model_feedback_corrected_class
    ON public.model_feedback (corrected_class);

CREATE INDEX IF NOT EXISTS idx_model_feedback_submitted_by_created
    ON public.model_feedback (submitted_by, created_at DESC);

-- 3. AUTO-UPDATE updated_at TIMESTAMP TRIGGER
DROP TRIGGER IF EXISTS trg_model_feedback_updated_at ON public.model_feedback;
CREATE TRIGGER trg_model_feedback_updated_at
    BEFORE UPDATE ON public.model_feedback
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- 4. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.model_feedback ENABLE ROW LEVEL SECURITY;

-- 5. RLS POLICIES FOR MODEL FEEDBACK
-- Household users can insert feedback only as themselves
CREATE POLICY "Household users can insert own feedback"
    ON public.model_feedback
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = submitted_by
    );

-- Household users can read only feedback they submitted
CREATE POLICY "Household users can read own feedback"
    ON public.model_feedback
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = submitted_by
    );

-- Corporation staff can read all feedback
CREATE POLICY "Corporation staff can read all feedback"
    ON public.model_feedback
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'corporation'
        )
    );

-- Corporation staff can update (approve, reject, export) feedback
CREATE POLICY "Corporation staff can update feedback status"
    ON public.model_feedback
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

-- Add to Realtime publication if available
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.model_feedback;
        EXCEPTION WHEN duplicate_object THEN null;
        END;
    END IF;
END $$;
