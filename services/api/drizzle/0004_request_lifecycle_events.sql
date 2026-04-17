DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'workflow_request_state') THEN
    CREATE TYPE workflow_request_state AS ENUM (
      'received',
      'nurse_notified',
      'confirmed',
      'in_progress',
      'staff_on_the_way',
      'completed',
      'escalated',
      'degraded'
    );
  END IF;
END $$;

ALTER TABLE bedside_requests
  ADD COLUMN IF NOT EXISTS request_state workflow_request_state NOT NULL DEFAULT 'received';

ALTER TABLE patient_response_decisions
  ADD COLUMN IF NOT EXISTS public_response_class TEXT,
  ADD COLUMN IF NOT EXISTS request_state workflow_request_state NOT NULL DEFAULT 'received',
  ADD COLUMN IF NOT EXISTS template_key TEXT,
  ADD COLUMN IF NOT EXISTS speech_text TEXT,
  ADD COLUMN IF NOT EXISTS audit_action TEXT;

UPDATE patient_response_decisions
SET
  public_response_class = COALESCE(
    public_response_class,
    CASE response_class
      WHEN 'green_ack' THEN 'REQUEST_RECEIVED'
      WHEN 'amber_escalation' THEN 'NURSE_NOTIFIED'
      WHEN 'red_block' THEN 'REDIRECT_TO_STAFF'
      WHEN 'downgraded' THEN 'DEGRADED_MODE'
      ELSE 'REQUEST_RECEIVED'
    END
  ),
  template_key = COALESCE(
    template_key,
    CASE response_class
      WHEN 'green_ack' THEN 'request.received.default'
      WHEN 'amber_escalation' THEN 'request.nurse_notified.default'
      WHEN 'red_block' THEN 'redirect.staff.default'
      WHEN 'downgraded' THEN 'degraded.mode.default'
      ELSE 'request.received.default'
    END
  ),
  speech_text = COALESCE(speech_text, approved_text),
  audit_action = COALESCE(audit_action, 'request_received')
WHERE public_response_class IS NULL
   OR template_key IS NULL
   OR speech_text IS NULL
   OR audit_action IS NULL;

ALTER TABLE patient_response_decisions
  ALTER COLUMN public_response_class SET NOT NULL,
  ALTER COLUMN template_key SET NOT NULL;

CREATE TABLE IF NOT EXISTS patient_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bedside_request_id UUID NOT NULL REFERENCES bedside_requests (id) ON DELETE CASCADE,
  request_state workflow_request_state NOT NULL,
  response_class TEXT NOT NULL,
  template_key TEXT NOT NULL,
  display_text TEXT NOT NULL,
  speech_text TEXT,
  emitted_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
