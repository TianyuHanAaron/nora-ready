DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'nurse_task_status' AND e.enumlabel = 'open'
  ) THEN
    ALTER TYPE nurse_task_status RENAME VALUE 'open' TO 'new';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'nurse_task_status' AND e.enumlabel = 'escalated'
  ) THEN
    ALTER TYPE nurse_task_status ADD VALUE 'escalated';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_priority') THEN
    CREATE TYPE task_priority AS ENUM (
      'p1_critical',
      'p2_urgent',
      'p3_routine',
      'p4_self_service'
    );
  END IF;
END $$;

ALTER TABLE bedside_requests
  ADD COLUMN IF NOT EXISTS accepted_event_id TEXT,
  ADD COLUMN IF NOT EXISTS input_mode TEXT NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS is_emergency_intent BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE bedside_requests
SET accepted_event_id = id::text
WHERE accepted_event_id IS NULL;

ALTER TABLE bedside_requests
  ALTER COLUMN accepted_event_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS bedside_requests_accepted_event_uidx
  ON bedside_requests (accepted_event_id);

ALTER TABLE nurse_tasks
  ADD COLUMN IF NOT EXISTS priority task_priority NOT NULL DEFAULT 'p3_routine',
  ADD COLUMN IF NOT EXISTS task_title TEXT NOT NULL DEFAULT 'Patient request awaiting manual review',
  ADD COLUMN IF NOT EXISTS recommended_action TEXT NOT NULL DEFAULT 'Review the patient request at bedside and complete manual triage.',
  ADD COLUMN IF NOT EXISTS safety_reason TEXT NOT NULL DEFAULT 'Fallback routing requires staff review.',
  ADD COLUMN IF NOT EXISTS operational_summary TEXT NOT NULL DEFAULT 'Fallback workflow created a manual review task.';

ALTER TABLE audit_events
  ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS summary TEXT NOT NULL DEFAULT 'Event recorded',
  ADD COLUMN IF NOT EXISTS policy_version TEXT;
