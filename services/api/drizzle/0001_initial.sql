CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'zone') THEN
    CREATE TYPE zone AS ENUM ('green', 'amber', 'red');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bedside_request_status') THEN
    CREATE TYPE bedside_request_status AS ENUM ('received', 'classified', 'routed', 'closed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'patient_response_class') THEN
    CREATE TYPE patient_response_class AS ENUM ('green_ack', 'amber_escalation', 'red_block', 'downgraded');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'nurse_task_status') THEN
    CREATE TYPE nurse_task_status AS ENUM ('open', 'acknowledged', 'in_progress', 'completed', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bridge_delivery_status') THEN
    CREATE TYPE bridge_delivery_status AS ENUM ('pending', 'sent', 'delivered', 'retrying', 'failed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'device_status') THEN
    CREATE TYPE device_status AS ENUM ('online', 'degraded', 'offline', 'maintenance');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS organizations_code_uidx
  ON organizations (code);

CREATE TABLE IF NOT EXISTS wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS wards_organization_code_uidx
  ON wards (organization_id, code);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ward_id UUID NOT NULL REFERENCES wards (id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS rooms_ward_number_uidx
  ON rooms (ward_id, room_number);

CREATE TABLE IF NOT EXISTS beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  bed_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS beds_room_label_uidx
  ON beds (room_id, bed_label);

CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bed_id UUID NOT NULL REFERENCES beds (id) ON DELETE CASCADE,
  serial_number TEXT NOT NULL,
  firmware_version TEXT,
  status device_status NOT NULL DEFAULT 'online',
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS devices_serial_number_uidx
  ON devices (serial_number);

CREATE TABLE IF NOT EXISTS patient_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bed_id UUID NOT NULL REFERENCES beds (id) ON DELETE RESTRICT,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bedside_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id UUID NOT NULL,
  bed_id UUID NOT NULL REFERENCES beds (id) ON DELETE RESTRICT,
  patient_session_id UUID REFERENCES patient_sessions (id) ON DELETE SET NULL,
  source TEXT NOT NULL,
  original_patient_wording TEXT NOT NULL,
  structured_request JSONB,
  status bedside_request_status NOT NULL DEFAULT 'received',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS bedside_requests_correlation_uidx
  ON bedside_requests (correlation_id);

CREATE TABLE IF NOT EXISTS zone_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bedside_request_id UUID NOT NULL REFERENCES bedside_requests (id) ON DELETE CASCADE,
  zone zone NOT NULL,
  blocked_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  safety_reason TEXT NOT NULL,
  nurse_visibility_required BOOLEAN NOT NULL DEFAULT TRUE,
  emergency_path_required BOOLEAN NOT NULL DEFAULT FALSE,
  classifier_trace JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS zone_decisions_request_uidx
  ON zone_decisions (bedside_request_id);

CREATE TABLE IF NOT EXISTS patient_response_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bedside_request_id UUID NOT NULL REFERENCES bedside_requests (id) ON DELETE CASCADE,
  response_class patient_response_class NOT NULL,
  approved_text TEXT NOT NULL,
  broker_decision TEXT NOT NULL,
  nurse_notification_created BOOLEAN NOT NULL DEFAULT FALSE,
  model_proposal JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS patient_response_decisions_request_uidx
  ON patient_response_decisions (bedside_request_id);

CREATE TABLE IF NOT EXISTS nurse_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bedside_request_id UUID NOT NULL REFERENCES bedside_requests (id) ON DELETE CASCADE,
  ward_id UUID NOT NULL REFERENCES wards (id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  bed_id UUID NOT NULL REFERENCES beds (id) ON DELETE RESTRICT,
  zone zone NOT NULL,
  status nurse_task_status NOT NULL DEFAULT 'open',
  original_patient_wording TEXT NOT NULL,
  ai_assisted_summary TEXT NOT NULL,
  operational_summary TEXT NOT NULL,
  escalation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bridge_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nurse_task_id UUID NOT NULL REFERENCES nurse_tasks (id) ON DELETE CASCADE,
  command_type TEXT NOT NULL,
  destination TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  delivery_status bridge_delivery_status NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS bridge_deliveries_idempotency_uidx
  ON bridge_deliveries (idempotency_key);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id UUID NOT NULL,
  actor_type TEXT NOT NULL,
  actor_id TEXT,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  safety_impact TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
