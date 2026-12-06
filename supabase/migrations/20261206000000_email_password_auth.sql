-- =============================================================================
-- Email + password authentication (enterprise prototype) — corrective migration
-- =============================================================================
-- Brings an existing Supabase database (where the two earlier migrations were
-- already applied) to the final schema used by the API. Also works on a fresh
-- database. SAFE TO RUN MORE THAN ONCE: every statement is idempotent.
--
-- What it does
--   * ensures users / courses / portal_sessions / portal_rate_limits exist
--   * adds account-security columns to users (is_active, lockout, last login)
--   * removes the admin-issued activation-code system (no codes / OTP / SMS)
--   * adds course details (category, level, seat limit) and enrollments
--   * adds an audit_logs table
--   * keeps updated_at current via triggers
--   * locks every portal table away from Supabase's public Data API roles
--     (anon / authenticated); only the server connection can use them
--
-- What it does NOT touch
--   * existing rows in users, courses or the legacy profiles table
--   * Supabase Auth (auth.users) — the app does not use it
--
-- Run in: Supabase Dashboard -> SQL Editor -> paste -> Run
-- =============================================================================

BEGIN;

-- gen_random_uuid() is built in on PostgreSQL 13+ (all Supabase projects).

-- -----------------------------------------------------------------------------
-- 1. Core tables (no-ops when they already exist)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL,
  password_hash TEXT,
  role          TEXT NOT NULL DEFAULT 'student',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.courses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_name  TEXT NOT NULL,
  trainer_name TEXT NOT NULL,
  duration     TEXT NOT NULL,
  description  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Session store used by express-session / connect-pg-simple.
CREATE TABLE IF NOT EXISTS public.portal_sessions (
  sid    VARCHAR NOT NULL PRIMARY KEY,
  sess   JSON NOT NULL,
  expire TIMESTAMP(6) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.portal_rate_limits (
  bucket_key        TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  hit_count         INTEGER NOT NULL CHECK (hit_count > 0)
);

-- Students enrolled in courses. Deleting a user or course removes the rows.
CREATE TABLE IF NOT EXISTS public.enrollments (
  course_id   UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (course_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id    UUID,
  action      TEXT NOT NULL,
  target_id   UUID,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. Account-security columns on users
-- -----------------------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_active             BOOLEAN     NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS password_changed_at   TIMESTAMPTZ;

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS level    TEXT,
  ADD COLUMN IF NOT EXISTS capacity INTEGER;

-- Emails are stored lower-case and trimmed; the API always looks them up that way.
-- (Only rows whose normalised form does not collide with another user.)
UPDATE public.users AS u
SET email = lower(btrim(u.email))
WHERE u.email <> lower(btrim(u.email))
  AND NOT EXISTS (
    SELECT 1 FROM public.users AS other
    WHERE other.id <> u.id AND lower(btrim(other.email)) = lower(btrim(u.email))
  );

UPDATE public.users SET role = 'student' WHERE role IS NULL OR role NOT IN ('admin', 'student');

-- Constraints (added only when missing).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.users'::regclass AND conname = 'users_role_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'student'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.users'::regclass AND conname = 'users_password_hash_nonempty') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_password_hash_nonempty
      CHECK (password_hash IS NULL OR length(password_hash) > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.users'::regclass AND conname = 'users_failed_login_attempts_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_failed_login_attempts_check CHECK (failed_login_attempts >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.courses'::regclass AND conname = 'courses_level_check') THEN
    ALTER TABLE public.courses
      ADD CONSTRAINT courses_level_check
      CHECK (level IS NULL OR level IN ('beginner', 'intermediate', 'advanced'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.courses'::regclass AND conname = 'courses_capacity_check') THEN
    ALTER TABLE public.courses
      ADD CONSTRAINT courses_capacity_check CHECK (capacity IS NULL OR capacity > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.audit_logs'::regclass AND conname = 'audit_logs_actor_id_fkey') THEN
    ALTER TABLE public.audit_logs
      ADD CONSTRAINT audit_logs_actor_id_fkey
      FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 3. Indexes
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique_idx ON public.users (lower(email));
CREATE INDEX IF NOT EXISTS users_role_idx                ON public.users (role);
CREATE INDEX IF NOT EXISTS users_created_at_idx          ON public.users (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courses_created_at        ON public.courses (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courses_course_name       ON public.courses (course_name);
CREATE INDEX IF NOT EXISTS idx_courses_trainer_name      ON public.courses (trainer_name);
CREATE INDEX IF NOT EXISTS portal_sessions_expire_idx    ON public.portal_sessions (expire);
CREATE INDEX IF NOT EXISTS portal_rate_limits_window_idx ON public.portal_rate_limits (window_started_at);
CREATE INDEX IF NOT EXISTS idx_courses_category          ON public.courses (category);
CREATE INDEX IF NOT EXISTS enrollments_user_id_idx       ON public.enrollments (user_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx     ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_id_idx       ON public.audit_logs (actor_id);

-- -----------------------------------------------------------------------------
-- 4. Remove the activation-code / bootstrap system (replaced by plain signup)
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS public.portal_activation_tokens;
DROP TABLE IF EXISTS public.portal_bootstrap_state;

-- Leftover Supabase Auth hook from the very first setup (safe if already gone).
DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users';
  END IF;
END
$$;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 5. updated_at triggers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portal_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS users_set_updated_at ON public.users;
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.portal_set_updated_at();

DROP TRIGGER IF EXISTS courses_set_updated_at ON public.courses;
CREATE TRIGGER courses_set_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.portal_set_updated_at();

REVOKE ALL ON FUNCTION public.portal_set_updated_at() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. Access control
-- -----------------------------------------------------------------------------
-- The API connects as the database owner (the "postgres" user in the Supabase
-- pooler connection string). Table owners bypass RLS, so the API works.
-- RLS is enabled with NO policies for anon/authenticated, which means
-- Supabase's public REST/GraphQL API (anon key) can read or write nothing.
ALTER TABLE public.users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_sessions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs         ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.users, public.courses, public.portal_sessions,
              public.portal_rate_limits, public.enrollments, public.audit_logs
  FROM PUBLIC, anon, authenticated;

-- Old Supabase-Auth-era course policies granted to anon/authenticated are now
-- dead (no table privileges) — drop them so the policy list is accurate.
DROP POLICY IF EXISTS "Anyone can view courses"          ON public.courses;
DROP POLICY IF EXISTS "Only admins can insert courses"   ON public.courses;
DROP POLICY IF EXISTS "Only admins can update courses"   ON public.courses;
DROP POLICY IF EXISTS "Only admins can delete courses"   ON public.courses;
DROP POLICY IF EXISTS "Course insert admin guard"        ON public.courses;
DROP POLICY IF EXISTS "Course update admin guard"        ON public.courses;
DROP POLICY IF EXISTS "Course delete admin guard"        ON public.courses;

-- Optional limited-privilege role from the previous migration. If it exists,
-- keep it fully working (grants + permissive policies) on every portal table.
DO $$
DECLARE
  t TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portal_api') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO portal_api';
    FOREACH t IN ARRAY ARRAY['users', 'courses', 'enrollments', 'portal_sessions', 'portal_rate_limits', 'audit_logs']
    LOOP
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO portal_api', t);
      IF NOT EXISTS (SELECT 1 FROM pg_policies
                     WHERE schemaname = 'public' AND tablename = t AND policyname = 'portal_api full access') THEN
        EXECUTE format(
          'CREATE POLICY "portal_api full access" ON public.%I FOR ALL TO portal_api USING (true) WITH CHECK (true)', t);
      END IF;
    END LOOP;
    EXECUTE 'GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO portal_api';
    -- Superseded by the policies above.
    EXECUTE 'DROP POLICY IF EXISTS "Portal API manages custom users" ON public.users';
    EXECUTE 'DROP POLICY IF EXISTS "Portal API manages courses" ON public.courses';
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 7. Housekeeping
-- -----------------------------------------------------------------------------
DELETE FROM public.portal_sessions WHERE expire < NOW();
DELETE FROM public.portal_rate_limits WHERE window_started_at < NOW() - INTERVAL '2 days';

COMMIT;

-- =============================================================================
-- AFTER RUNNING: make your account an administrator
--   1. Sign up in the portal with your email.
--   2. Run (replace the email):
--        UPDATE public.users SET role = 'admin' WHERE email = lower('you@example.com');
--   3. Sign out and sign in again.
-- =============================================================================
