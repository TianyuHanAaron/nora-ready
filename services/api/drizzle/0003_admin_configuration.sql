CREATE TABLE IF NOT EXISTS integration_adapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  adapter_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  adapter_type TEXT NOT NULL,
  mode TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  endpoint_url TEXT,
  secret_status TEXT NOT NULL DEFAULT 'not_configured',
  secret_ref TEXT,
  notes TEXT,
  updated_by_actor_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS integration_adapters_organization_key_uidx
  ON integration_adapters (organization_id, adapter_key);

CREATE TABLE IF NOT EXISTS policy_boundaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  translation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  voice_input_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  clarifier_limit INTEGER NOT NULL DEFAULT 1,
  escalation_mode TEXT NOT NULL DEFAULT 'nurse_visible',
  integration_fallback_mode TEXT NOT NULL DEFAULT 'manual_export',
  policy_version TEXT NOT NULL,
  broker_version TEXT NOT NULL,
  updated_by_actor_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS policy_boundaries_organization_uidx
  ON policy_boundaries (organization_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'integration_adapters_mode_check'
  ) THEN
    ALTER TABLE integration_adapters
      ADD CONSTRAINT integration_adapters_mode_check
      CHECK (mode IN ('simulator', 'webhook', 'manual_export'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'integration_adapters_secret_status_check'
  ) THEN
    ALTER TABLE integration_adapters
      ADD CONSTRAINT integration_adapters_secret_status_check
      CHECK (secret_status IN ('external_secret_ref', 'not_configured'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'integration_adapters_secret_ref_check'
  ) THEN
    ALTER TABLE integration_adapters
      ADD CONSTRAINT integration_adapters_secret_ref_check
      CHECK (
        (secret_status = 'external_secret_ref' AND secret_ref IS NOT NULL)
        OR (secret_status = 'not_configured')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'integration_adapters_webhook_endpoint_check'
  ) THEN
    ALTER TABLE integration_adapters
      ADD CONSTRAINT integration_adapters_webhook_endpoint_check
      CHECK (mode <> 'webhook' OR endpoint_url IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'policy_boundaries_clarifier_limit_check'
  ) THEN
    ALTER TABLE policy_boundaries
      ADD CONSTRAINT policy_boundaries_clarifier_limit_check
      CHECK (clarifier_limit BETWEEN 0 AND 1);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'policy_boundaries_escalation_mode_check'
  ) THEN
    ALTER TABLE policy_boundaries
      ADD CONSTRAINT policy_boundaries_escalation_mode_check
      CHECK (escalation_mode = 'nurse_visible');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'policy_boundaries_fallback_mode_check'
  ) THEN
    ALTER TABLE policy_boundaries
      ADD CONSTRAINT policy_boundaries_fallback_mode_check
      CHECK (
        integration_fallback_mode IN (
          'manual_export',
          'webhook',
          'bridge_simulator'
        )
      );
  END IF;
END $$;
