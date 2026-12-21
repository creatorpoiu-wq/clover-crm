-- ============================================================================
-- Clover Security Hardening Migration
-- Run in Supabase SQL Editor to remove permissive RLS policies and harden
-- SECURITY DEFINER functions.
-- ============================================================================

-- 1. Drop permissive WITH CHECK (true) / USING (true) policies on Marketing_Campaign_Recipients
--    (Server-side tracking uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS safely.)
DROP POLICY IF EXISTS "Service Role can insert recipients" ON public."Marketing_Campaign_Recipients";
DROP POLICY IF EXISTS "Service Role can update recipients (tracking)" ON public."Marketing_Campaign_Recipients";

-- Add explicit owner-scoped INSERT / UPDATE / DELETE policies
DROP POLICY IF EXISTS "Users can insert recipients for their campaigns" ON public."Marketing_Campaign_Recipients";
CREATE POLICY "Users can insert recipients for their campaigns"
ON public."Marketing_Campaign_Recipients" FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public."Marketing_Campaigns" mc
    WHERE mc.id = "Marketing_Campaign_Recipients".campaign_id
      AND mc.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can update recipients of their campaigns" ON public."Marketing_Campaign_Recipients";
CREATE POLICY "Users can update recipients of their campaigns"
ON public."Marketing_Campaign_Recipients" FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public."Marketing_Campaigns" mc
    WHERE mc.id = "Marketing_Campaign_Recipients".campaign_id
      AND mc.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public."Marketing_Campaigns" mc
    WHERE mc.id = "Marketing_Campaign_Recipients".campaign_id
      AND mc.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can delete recipients of their campaigns" ON public."Marketing_Campaign_Recipients";
CREATE POLICY "Users can delete recipients of their campaigns"
ON public."Marketing_Campaign_Recipients" FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public."Marketing_Campaigns" mc
    WHERE mc.id = "Marketing_Campaign_Recipients".campaign_id
      AND mc.user_id = auth.uid()
  )
);

-- 2. Drop permissive public SELECT USING (true) on Proposals
--    (Public proposal viewing goes through /api/proposals/[id] on the server.)
DROP POLICY IF EXISTS "Proposals: public read" ON public."Proposals";

-- Replace FOR ALL with explicit owner policies for SELECT, INSERT, UPDATE, DELETE
DROP POLICY IF EXISTS "Proposals: owner full access" ON public."Proposals";
DROP POLICY IF EXISTS "Proposals: owner select" ON public."Proposals";
DROP POLICY IF EXISTS "Proposals: owner insert" ON public."Proposals";
DROP POLICY IF EXISTS "Proposals: owner update" ON public."Proposals";
DROP POLICY IF EXISTS "Proposals: owner delete" ON public."Proposals";

CREATE POLICY "Proposals: owner select"
  ON public."Proposals" FOR SELECT
  USING (auth.uid() = "user_id");

CREATE POLICY "Proposals: owner insert"
  ON public."Proposals" FOR INSERT
  WITH CHECK (auth.uid() = "user_id");

CREATE POLICY "Proposals: owner update"
  ON public."Proposals" FOR UPDATE
  USING (auth.uid() = "user_id")
  WITH CHECK (auth.uid() = "user_id");

CREATE POLICY "Proposals: owner delete"
  ON public."Proposals" FOR DELETE
  USING (auth.uid() = "user_id");

-- 3. Harden SECURITY DEFINER functions with explicit SET search_path = public
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public."AppConfig" (user_id) VALUES (NEW.id);
  INSERT INTO public."Booking_Settings" (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW."Updated_At" = now();
  RETURN NEW;
END;
$$;
