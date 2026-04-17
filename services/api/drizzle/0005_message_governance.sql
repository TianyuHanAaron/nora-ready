ALTER TABLE policy_boundaries
  ADD COLUMN IF NOT EXISTS enabled_locales TEXT[] NOT NULL DEFAULT ARRAY['en-AU']::text[];

ALTER TABLE policy_boundaries
  ADD COLUMN IF NOT EXISTS enabled_response_classes TEXT[] NOT NULL DEFAULT ARRAY[
    'REQUEST_RECEIVED',
    'NURSE_NOTIFIED',
    'REQUEST_CONFIRMED',
    'STAFF_ON_THE_WAY',
    'REQUEST_IN_PROGRESS',
    'REQUEST_COMPLETED',
    'INTERPRETER_REQUESTED',
    'EMERGENCY_ESCALATED',
    'DEGRADED_MODE',
    'REDIRECT_TO_STAFF',
    'REQUEST_NOT_UNDERSTOOD',
    'UNSUPPORTED_REQUEST'
  ]::text[];

ALTER TABLE policy_boundaries
  ADD COLUMN IF NOT EXISTS message_catalog_version TEXT NOT NULL DEFAULT 'nora-message-catalog@0.1.0';

ALTER TABLE policy_boundaries
  ADD COLUMN IF NOT EXISTS response_class_catalog_version TEXT NOT NULL DEFAULT 'nora-response-class-catalog@0.1.0';
