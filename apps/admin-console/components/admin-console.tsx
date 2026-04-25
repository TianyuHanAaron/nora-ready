"use client";

import { useMemo, useState } from "react";
import type { ResponseClass, SupportedLocale } from "@nora/message-catalog";
import {
  DEVICE_STATUSES,
  INTEGRATION_ADAPTER_MODES,
  INTEGRATION_FALLBACK_MODES,
} from "../../../services/api/src/domain/models";
import type {
  DeviceStatus,
  IntegrationAdapterMode,
  IntegrationFallbackMode,
} from "../../../services/api/src/domain/models";

import type {
  AdminConsoleModel,
  AdminConsoleSnapshot,
  AdminFacilityRow,
  AuditEvent,
  IntegrationAdapterConfig,
  PolicyBoundaryConfig,
} from "../lib/admin-types";

type AdminConsoleSurfaceProps = {
  model: AdminConsoleModel;
};

type FacilityFormState = {
  organizationCode: string;
  organizationName: string;
  wardCode: string;
  wardName: string;
  roomNumber: string;
  bedLabel: string;
  deviceSerialNumber: string;
  firmwareVersion: string;
  deviceStatus: DeviceStatus;
};

type IntegrationFormState = {
  organizationCode: string;
  adapterKey: string;
  displayName: string;
  adapterType: string;
  mode: IntegrationAdapterMode;
  enabled: boolean;
  endpointUrl: string;
  secretRef: string;
  notes: string;
};

type PolicyFormState = {
  organizationCode: string;
  translationEnabled: boolean;
  voiceInputEnabled: boolean;
  clarifierLimit: number;
  enabledLocales: SupportedLocale[];
  enabledResponseClasses: ResponseClass[];
  integrationFallbackMode: IntegrationFallbackMode;
};

function formatTime(value: string | null | undefined) {
  if (!value) {
    return "Not recorded";
  }

  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function humanize(value: string) {
  return value.replaceAll("_", " ");
}

function normalizeAuditActorType(value: string | null | undefined): AuditEvent["actorType"] {
  switch (value) {
    case "staff":
    case "admin":
    case "service":
    case "device":
    case "system":
      return value;
    default:
      return "admin";
  }
}

function isDeviceStatus(value: string): value is DeviceStatus {
  return DEVICE_STATUSES.includes(value as DeviceStatus);
}

function isIntegrationAdapterMode(value: string): value is IntegrationAdapterMode {
  return INTEGRATION_ADAPTER_MODES.includes(value as IntegrationAdapterMode);
}

function isIntegrationFallbackMode(value: string): value is IntegrationFallbackMode {
  return INTEGRATION_FALLBACK_MODES.includes(value as IntegrationFallbackMode);
}

function normalizeDeviceStatusForForm(value: string | null | undefined): DeviceStatus {
  return value && isDeviceStatus(value) ? value : "online";
}

function createLocalAuditEvent(
  model: AdminConsoleModel,
  details: {
    action: NonNullable<AuditEvent["knownAction"]>;
    summary: string;
    resourceType: AuditEvent["resourceType"];
    resourceId: string;
    safetyImpact?: AuditEvent["safetyImpact"];
  },
): AuditEvent {
  const fallbackId = `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : fallbackId,
    occurredAt: new Date().toISOString(),
    actorType: normalizeAuditActorType(model.viewerAccess?.actorType),
    actorId: model.viewerAccess?.actorId ?? "unknown-admin",
    resourceType: details.resourceType,
    resourceId: details.resourceId,
    action: details.action,
    knownAction: details.action,
    outcome: "success",
    summary: details.summary,
    safetyImpact: details.safetyImpact ?? "amber",
    policyVersion:
      model.snapshot.policyBoundary?.policyVersion ??
      model.platformStatus.policyVersion,
  };
}

export function AdminConsoleSurface({ model }: AdminConsoleSurfaceProps) {
  const [snapshot, setSnapshot] = useState<AdminConsoleSnapshot>(model.snapshot);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"facility" | "integration" | "policy" | null>(null);
  const role = model.viewerAccess?.role ?? "unknown";
  const liveMode = model.mode === "live";
  const canManageFacility = role === "ward_manager" || role === "ops_admin";
  const canManageIntegration = role === "integration_admin";
  const canManagePolicy = role === "ops_admin";

  const defaultOrganizationCode =
    model.viewerAccess?.organizationCode ??
    snapshot.facilities[0]?.organizationCode ??
    "NORA-DEMO";
  const defaultWardCode =
    model.viewerAccess?.wardCode ?? snapshot.facilities[0]?.wardCode ?? "WARD-A";
  const defaultOrganizationName =
    snapshot.facilities[0]?.organizationName ?? "NORA Demo Hospital";
  const defaultWardName = snapshot.facilities[0]?.wardName ?? "Ward A";

  const [facilityForm, setFacilityForm] = useState<FacilityFormState>({
    organizationCode: defaultOrganizationCode,
    organizationName: defaultOrganizationName,
    wardCode: defaultWardCode,
    wardName: defaultWardName,
    roomNumber: snapshot.facilities[0]?.roomNumber ?? "401",
    bedLabel: snapshot.facilities[0]?.bedLabel ?? "A",
    deviceSerialNumber: snapshot.facilities[0]?.deviceSerialNumber ?? "NORA-DEMO-401-A",
    firmwareVersion: snapshot.facilities[0]?.firmwareVersion ?? "pilot-0.1.0",
    deviceStatus: normalizeDeviceStatusForForm(snapshot.facilities[0]?.deviceStatus),
  });

  const [integrationForm, setIntegrationForm] = useState<IntegrationFormState>({
    organizationCode: defaultOrganizationCode,
    adapterKey: snapshot.integrations[0]?.adapterKey ?? "bridge-simulator",
    displayName: snapshot.integrations[0]?.displayName ?? "Bridge Simulator",
    adapterType: snapshot.integrations[0]?.adapterType ?? "bridge",
    mode: snapshot.integrations[0]?.mode ?? "simulator",
    enabled: snapshot.integrations[0]?.enabled ?? true,
    endpointUrl: snapshot.integrations[0]?.endpointUrl ?? "http://localhost:4401/events",
    secretRef:
      snapshot.integrations[0]?.secretRef ?? "env://NORA_BRIDGE_SIMULATOR_SECRET",
    notes:
      snapshot.integrations[0]?.notes ??
      "Pilot-safe adapter boundary for simulator or approved webhook rollout.",
  });

  const [policyForm, setPolicyForm] = useState<PolicyFormState>({
    organizationCode: defaultOrganizationCode,
    translationEnabled: snapshot.policyBoundary?.translationEnabled ?? true,
    voiceInputEnabled: snapshot.policyBoundary?.voiceInputEnabled ?? false,
    clarifierLimit: snapshot.policyBoundary?.clarifierLimit ?? 1,
    enabledLocales:
      snapshot.policyBoundary?.enabledLocales ??
      snapshot.messageCatalog.supportedLocales,
    enabledResponseClasses:
      snapshot.policyBoundary?.enabledResponseClasses ??
      snapshot.messageCatalog.responseClasses.map((entry) => entry.responseClass),
    integrationFallbackMode:
      snapshot.policyBoundary?.integrationFallbackMode ?? "manual_export",
  });

  const counts = useMemo(
    () => ({
      beds: snapshot.facilities.length,
      assignedDevices: snapshot.facilities.filter((row) => row.deviceSerialNumber).length,
      activeAdapters: snapshot.integrations.filter((row) => row.enabled).length,
      governedResponseClasses:
        snapshot.policyBoundary?.enabledResponseClasses.length ??
        snapshot.messageCatalog.responseClasses.length,
      recentChanges: snapshot.recentConfigChanges.length,
    }),
    [snapshot],
  );

  const templatesByLocale = useMemo(() => {
    return snapshot.messageCatalog.supportedLocales.map((locale) => ({
      locale,
      templates: snapshot.messageCatalog.templates.filter(
        (template) => template.locale === locale,
      ),
    }));
  }, [snapshot.messageCatalog]);

  async function postJson<T>(path: string, payload: unknown): Promise<T> {
    const response = await fetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const json = (await response.json()) as T & {
      message?: string;
    };

    if (!response.ok) {
      throw new Error(json.message ?? "Admin mutation failed.");
    }

    return json;
  }

  function toggleLocale(locale: SupportedLocale) {
    setPolicyForm((current) => {
      const enabledLocales = current.enabledLocales.includes(locale)
        ? current.enabledLocales.filter((item) => item !== locale)
        : [...current.enabledLocales, locale];

      return {
        ...current,
        enabledLocales,
      };
    });
  }

  function toggleResponseClass(responseClass: ResponseClass, required: boolean) {
    if (required) {
      return;
    }

    setPolicyForm((current) => {
      const enabledResponseClasses = current.enabledResponseClasses.includes(
        responseClass,
      )
        ? current.enabledResponseClasses.filter((item) => item !== responseClass)
        : [...current.enabledResponseClasses, responseClass];

      return {
        ...current,
        enabledResponseClasses,
      };
    });
  }

  async function handleFacilitySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!liveMode) {
      setMessage("The console is in simulation mode, so facility changes are disabled.");
      return;
    }
    if (!canManageFacility) {
      setMessage("Your current role can review facility state but cannot change bed or device mappings.");
      return;
    }

    setBusy("facility");
    setMessage(null);

    try {
      const row = await postJson<AdminFacilityRow>("/api/admin/facility", facilityForm);
      setSnapshot((current) => {
        const others = current.facilities.filter((item) => item.bedId !== row.bedId);
        const auditEvent = createLocalAuditEvent(model, {
          action: "admin_bed_config_upserted",
          summary: `Bed ${row.wardCode}/${row.roomNumber}/${row.bedLabel} is now mapped to ${row.deviceSerialNumber ?? "an unassigned device state"}.`,
          resourceType: "device_assignment",
          resourceId: `${row.organizationCode}:${row.wardCode}:${row.roomNumber}:${row.bedLabel}`,
        });

        return {
          ...current,
          facilities: [...others, row].sort((a, b) =>
            `${a.wardCode}:${a.roomNumber}:${a.bedLabel}`.localeCompare(
              `${b.wardCode}:${b.roomNumber}:${b.bedLabel}`,
            ),
          ),
          recentConfigChanges: [auditEvent, ...current.recentConfigChanges].slice(0, 12),
        };
      });
      setMessage("Bed and device configuration updated successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Facility update failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleIntegrationSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!liveMode) {
      setMessage("The console is in simulation mode, so integration changes are disabled.");
      return;
    }
    if (!canManageIntegration) {
      setMessage("Your current role can review integrations but cannot change adapter configuration.");
      return;
    }

    setBusy("integration");
    setMessage(null);

    try {
      const row = await postJson<IntegrationAdapterConfig>(
        "/api/admin/integration",
        integrationForm,
      );
      setSnapshot((current) => {
        const others = current.integrations.filter(
          (item) => item.adapterKey !== row.adapterKey,
        );
        const auditEvent = createLocalAuditEvent(model, {
          action: "admin_integration_adapter_upserted",
          summary: `Adapter ${row.adapterKey} updated in ${row.mode} mode with secrets kept external to the UI.`,
          resourceType: "integration_adapter",
          resourceId: `${row.organizationCode}:${row.adapterKey}`,
        });

        return {
          ...current,
          integrations: [...others, row].sort((a, b) =>
            a.adapterKey.localeCompare(b.adapterKey),
          ),
          recentConfigChanges: [auditEvent, ...current.recentConfigChanges].slice(0, 12),
        };
      });
      setMessage("Integration adapter boundary updated successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Integration update failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handlePolicySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!liveMode) {
      setMessage("The console is in simulation mode, so policy changes are disabled.");
      return;
    }
    if (!canManagePolicy) {
      setMessage("Your current role can review policy boundaries but cannot change them.");
      return;
    }

    setBusy("policy");
    setMessage(null);

    try {
      const row = await postJson<PolicyBoundaryConfig>("/api/admin/policy", policyForm);
      setPolicyForm({
        organizationCode: row.organizationCode,
        translationEnabled: row.translationEnabled,
        voiceInputEnabled: row.voiceInputEnabled,
        clarifierLimit: row.clarifierLimit,
        enabledLocales: row.enabledLocales,
        enabledResponseClasses: row.enabledResponseClasses,
        integrationFallbackMode: row.integrationFallbackMode,
      });
      setSnapshot((current) => ({
        ...current,
        policyBoundary: row,
        recentConfigChanges: [
          createLocalAuditEvent(model, {
            action: "admin_policy_boundary_updated",
            summary: `Policy boundary updated for ${row.organizationCode} with clarifier limit ${row.clarifierLimit} and fallback ${row.integrationFallbackMode}.`,
            resourceType: "policy_boundary",
            resourceId: row.organizationCode,
          }),
          createLocalAuditEvent(model, {
            action: "admin_message_catalog_boundary_updated",
            summary: `Message governance updated for ${row.organizationCode} with locales ${row.enabledLocales.join(", ")} on ${row.messageCatalogVersion}.`,
            resourceType: "message_catalog",
            resourceId: row.organizationCode,
          }),
          createLocalAuditEvent(model, {
            action: "admin_response_class_boundary_updated",
            summary: `Response class enablement updated for ${row.organizationCode} with ${row.enabledResponseClasses.length} approved classes on ${row.responseClassCatalogVersion}.`,
            resourceType: "response_class_boundary",
            resourceId: row.organizationCode,
          }),
          ...current.recentConfigChanges,
        ].slice(0, 12),
      }));
      setMessage(
        "Policy and message governance updated successfully without exposing unrestricted model behavior.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Policy update failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="admin-shell">
      <div className="admin-frame">
        <header className="admin-header">
          <section>
            <p className="eyebrow">NORA Admin Console</p>
            <h1 className="hero-title">Pilot configuration with explicit auditability.</h1>
            <p className="hero-copy">
              This console is intentionally narrow: bed and device setup, adapter metadata,
              bounded policy guardrails, approved bedside message governance, and recent admin
              changes. It governs what NORA may say without pretending operators can tune an
              unrestricted bedside AI speaker.
            </p>
            <div className="chip-row">
              <span className="chip">{model.sourceLabel}</span>
              <span className="chip">
                {model.viewerAccess?.role ?? "unknown"} · {model.viewerAccess?.organizationCode ?? "unknown"}
              </span>
              <span className="chip">
                DB {model.platformStatus.databaseReachable ? "reachable" : "unavailable"}
              </span>
            </div>
          </section>

          <section className="summary-grid">
            <article className="summary-card">
              <p className="eyebrow">Configured beds</p>
              <h2>{counts.beds}</h2>
              <p>Pilot bed mappings visible to the current admin scope.</p>
            </article>
            <article className="summary-card">
              <p className="eyebrow">Assigned devices</p>
              <h2>{counts.assignedDevices}</h2>
              <p>Serial-to-bed mappings that reduce wrong-bed risk.</p>
            </article>
            <article className="summary-card">
              <p className="eyebrow">Governed responses</p>
              <h2>{counts.governedResponseClasses}</h2>
              <p>Approved response classes currently enabled for bedside status messaging.</p>
            </article>
            <article className="summary-card">
              <p className="eyebrow">Recent changes</p>
              <h2>{counts.recentChanges}</h2>
              <p>Append-only admin events surfaced for review.</p>
            </article>
          </section>
        </header>

        <section className={`banner ${model.mode === "live" ? "live" : "demo"}`}>
          <div>
            <p className="eyebrow">{model.mode === "live" ? "Live console" : "Simulation fallback"}</p>
            <h3>{model.mode === "live" ? "Authenticated admin path" : "Read-only simulation path"}</h3>
          </div>
          <p>{model.sourceDetail}</p>
        </section>

        {message ? <div className="message-banner">{message}</div> : null}

        <section className="content-grid">
          <section className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Pilot Setup</p>
                <h3>Ward, room, bed, and device assignment</h3>
              </div>
            </div>
            <p className="helper-copy">
              {canManageFacility
                ? "This role can update bed mappings inside its allowed scope."
                : "This role is read-only for bed and device mappings."}
            </p>

            <form className="form-grid" onSubmit={handleFacilitySubmit}>
              <fieldset
                className="field-grid"
                disabled={!liveMode || !canManageFacility || busy === "facility"}
              >
                <label className="field">
                  <span>Organization code</span>
                  <input
                    value={facilityForm.organizationCode}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        organizationCode: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Organization name</span>
                  <input
                    value={facilityForm.organizationName}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        organizationName: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Ward code</span>
                  <input
                    value={facilityForm.wardCode}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        wardCode: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Ward name</span>
                  <input
                    value={facilityForm.wardName}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        wardName: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Room</span>
                  <input
                    value={facilityForm.roomNumber}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        roomNumber: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Bed label</span>
                  <input
                    value={facilityForm.bedLabel}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        bedLabel: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Device serial</span>
                  <input
                    value={facilityForm.deviceSerialNumber}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        deviceSerialNumber: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Firmware version</span>
                  <input
                    value={facilityForm.firmwareVersion}
                    onChange={(event) =>
                      setFacilityForm((current) => ({
                        ...current,
                        firmwareVersion: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Device status</span>
                  <select
                    value={facilityForm.deviceStatus}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (!isDeviceStatus(nextValue)) {
                        return;
                      }

                      setFacilityForm((current) => ({
                        ...current,
                        deviceStatus: nextValue,
                      }));
                    }}
                  >
                    {DEVICE_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </fieldset>

              <button
                className="primary-button"
                disabled={!liveMode || !canManageFacility || busy === "facility"}
                type="submit"
              >
                {busy === "facility" ? "Saving..." : "Save bed and device mapping"}
              </button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ward</th>
                    <th>Room</th>
                    <th>Bed</th>
                    <th>Device</th>
                    <th>Status</th>
                    <th>Last seen</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.facilities.map((row) => (
                    <tr key={row.bedId}>
                      <td>{row.wardCode}</td>
                      <td>{row.roomNumber}</td>
                      <td>{row.bedLabel}</td>
                      <td>{row.deviceSerialNumber ?? "Unassigned"}</td>
                      <td>{row.deviceStatus}</td>
                      <td>{formatTime(row.lastSeenAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <p className="eyebrow">Integration Boundary</p>
            <h3>Approved adapter metadata only</h3>
            <p className="helper-copy">
              {canManageIntegration
                ? "This role can manage adapter boundaries without handling raw secrets."
                : "This role can review integration state but cannot change adapter configuration."}
            </p>
            <form className="form-grid" onSubmit={handleIntegrationSubmit}>
              <fieldset
                className="field-grid"
                disabled={!liveMode || !canManageIntegration || busy === "integration"}
              >
                <label className="field">
                  <span>Organization code</span>
                  <input
                    value={integrationForm.organizationCode}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        organizationCode: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Adapter key</span>
                  <input
                    value={integrationForm.adapterKey}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        adapterKey: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Display name</span>
                  <input
                    value={integrationForm.displayName}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        displayName: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Adapter type</span>
                  <input
                    value={integrationForm.adapterType}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        adapterType: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Mode</span>
                  <select
                    value={integrationForm.mode}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (!isIntegrationAdapterMode(nextValue)) {
                        return;
                      }

                      setIntegrationForm((current) => ({
                        ...current,
                        mode: nextValue,
                      }));
                    }}
                  >
                    {INTEGRATION_ADAPTER_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Endpoint URL</span>
                  <input
                    value={integrationForm.endpointUrl}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        endpointUrl: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Secret reference</span>
                  <input
                    value={integrationForm.secretRef}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        secretRef: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field field-wide">
                  <span>Notes</span>
                  <textarea
                    rows={4}
                    value={integrationForm.notes}
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        notes: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field checkbox-field">
                  <input
                    checked={integrationForm.enabled}
                    type="checkbox"
                    onChange={(event) =>
                      setIntegrationForm((current) => ({
                        ...current,
                        enabled: event.target.checked,
                      }))
                    }
                  />
                  <span>Adapter enabled</span>
                </label>
              </fieldset>

              <button
                className="primary-button"
                disabled={!liveMode || !canManageIntegration || busy === "integration"}
                type="submit"
              >
                {busy === "integration" ? "Saving..." : "Save adapter boundary"}
              </button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Adapter</th>
                    <th>Mode</th>
                    <th>Enabled</th>
                    <th>Secret status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.integrations.map((row) => (
                    <tr key={row.id}>
                      <td>{row.displayName}</td>
                      <td>{row.mode}</td>
                      <td>{row.enabled ? "yes" : "no"}</td>
                      <td>{row.secretStatus}</td>
                      <td>{formatTime(row.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <p className="eyebrow">Policy Boundary</p>
            <h3>Pilot-safe policy and message governance</h3>
            <p className="helper-copy">
              {canManagePolicy
                ? "Ops admins can change bounded policy and message-governance settings, but they cannot tune unrestricted model behavior."
                : "This role can review policy and message-governance settings but cannot change them."}
            </p>
            <div className="notice-panel">
              <strong>Safety lock:</strong> the admin console can enable approved locales and bedside
              response classes, but it cannot edit raw secret values, bypass the broker, or turn
              NORA into an open-ended bedside speaker.
            </div>
            <form className="form-grid" onSubmit={handlePolicySubmit}>
              <fieldset
                className="field-grid compact-grid"
                disabled={!liveMode || !canManagePolicy || busy === "policy"}
              >
                <label className="field">
                  <span>Organization code</span>
                  <input
                    value={policyForm.organizationCode}
                    onChange={(event) =>
                      setPolicyForm((current) => ({
                        ...current,
                        organizationCode: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span>Clarifier limit</span>
                  <select
                    value={String(policyForm.clarifierLimit)}
                    onChange={(event) =>
                      setPolicyForm((current) => ({
                        ...current,
                        clarifierLimit: Number.parseInt(event.target.value, 10),
                      }))
                    }
                  >
                    <option value="0">0</option>
                    <option value="1">1</option>
                  </select>
                </label>
                <label className="field">
                  <span>Integration fallback</span>
                  <select
                    value={policyForm.integrationFallbackMode}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (!isIntegrationFallbackMode(nextValue)) {
                        return;
                      }

                      setPolicyForm((current) => ({
                        ...current,
                        integrationFallbackMode: nextValue,
                      }));
                    }}
                  >
                    {INTEGRATION_FALLBACK_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field checkbox-field">
                  <input
                    checked={policyForm.translationEnabled}
                    type="checkbox"
                    onChange={(event) =>
                      setPolicyForm((current) => ({
                        ...current,
                        translationEnabled: event.target.checked,
                      }))
                    }
                  />
                  <span>Translation enabled</span>
                </label>
                <label className="field checkbox-field">
                  <input
                    checked={policyForm.voiceInputEnabled}
                    type="checkbox"
                    onChange={(event) =>
                      setPolicyForm((current) => ({
                        ...current,
                        voiceInputEnabled: event.target.checked,
                      }))
                    }
                  />
                  <span>Voice input enabled</span>
                </label>
              </fieldset>
              <div className="governance-grid">
                <section className="governance-card">
                  <p className="eyebrow">Enabled locales</p>
                  <h4>Approved bedside languages only</h4>
                  <p className="helper-copy">
                    Locales must already exist in the approved catalog before they can be enabled.
                  </p>
                  <div className="checkbox-stack">
                    {snapshot.messageCatalog.supportedLocales.map((locale) => (
                      <label className="checkbox-row" key={locale}>
                        <input
                          checked={policyForm.enabledLocales.includes(locale)}
                          onChange={() => toggleLocale(locale)}
                          type="checkbox"
                        />
                        <span>{locale}</span>
                      </label>
                    ))}
                  </div>
                </section>

                <section className="governance-card">
                  <p className="eyebrow">Response class enablement</p>
                  <h4>Bounded bedside output classes</h4>
                  <p className="helper-copy">
                    Required classes remain locked on. Optional classes control operational status
                    messaging only.
                  </p>
                  <div className="checkbox-stack">
                    {snapshot.messageCatalog.responseClasses.map((entry) => (
                      <label className="checkbox-row" key={entry.responseClass}>
                        <input
                          checked={policyForm.enabledResponseClasses.includes(
                            entry.responseClass,
                          )}
                          disabled={entry.required}
                          onChange={() =>
                            toggleResponseClass(entry.responseClass, entry.required)
                          }
                          type="checkbox"
                        />
                        <span>
                          {entry.responseClass}
                          {entry.required ? " · safety-locked" : ""}
                        </span>
                      </label>
                    ))}
                  </div>
                </section>
              </div>
              <button
                className="primary-button"
                disabled={!liveMode || !canManagePolicy || busy === "policy"}
                type="submit"
              >
                {busy === "policy" ? "Saving..." : "Save policy boundary"}
              </button>
            </form>

            <div className="detail-grid">
              <div className="detail-card">
                <span>Escalation mode</span>
                <strong>{snapshot.policyBoundary?.escalationMode ?? "nurse_visible"}</strong>
              </div>
              <div className="detail-card">
                <span>Policy version</span>
                <strong>{snapshot.policyBoundary?.policyVersion ?? model.platformStatus.policyVersion}</strong>
              </div>
              <div className="detail-card">
                <span>Broker version</span>
                <strong>{snapshot.policyBoundary?.brokerVersion ?? model.platformStatus.brokerVersion}</strong>
              </div>
              <div className="detail-card">
                <span>Message catalog</span>
                <strong>
                  {snapshot.policyBoundary?.messageCatalogVersion ??
                    snapshot.messageCatalog.messageCatalogVersion}
                </strong>
              </div>
              <div className="detail-card">
                <span>Response catalog</span>
                <strong>
                  {snapshot.policyBoundary?.responseClassCatalogVersion ??
                    snapshot.messageCatalog.responseClassCatalogVersion}
                </strong>
              </div>
              <div className="detail-card">
                <span>Updated</span>
                <strong>{formatTime(snapshot.policyBoundary?.updatedAt)}</strong>
              </div>
            </div>
          </section>

          <section className="panel">
            <p className="eyebrow">Governed Message Catalog</p>
            <h3>Approved bedside templates by locale</h3>
            <p className="helper-copy">
              Templates are reviewable here for audit and rollout planning. This surface does not
              allow freeform template editing in the browser.
            </p>

            <div className="catalog-summary-grid">
              {snapshot.messageCatalog.responseClasses.map((entry) => (
                <div className="catalog-card" key={entry.responseClass}>
                  <span>{entry.responseClass}</span>
                  <strong>{entry.defaultTemplateKey}</strong>
                  <p>{entry.description}</p>
                </div>
              ))}
            </div>

            {templatesByLocale.map((section) => (
              <div className="table-wrap" key={section.locale}>
                <table>
                  <caption>{section.locale} approved bedside messages</caption>
                  <thead>
                    <tr>
                      <th>Response class</th>
                      <th>Template key</th>
                      <th>Display text</th>
                      <th>Speech text</th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.templates.map((template) => (
                      <tr key={`${template.locale}:${template.templateKey}`}>
                        <td>{template.responseClass}</td>
                        <td>{template.templateKey}</td>
                        <td>{template.displayText}</td>
                        <td>{template.speechText ?? "Matches display text"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </section>

          <section className="panel">
            <p className="eyebrow">Role Capabilities</p>
            <h3>Least-privilege pilot roles</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Scope</th>
                    <th>Permissions</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.roleCapabilities.map((row) => (
                    <tr key={row.role}>
                      <td>{row.label}</td>
                      <td>{row.scope}</td>
                      <td>{row.permissions.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <p className="eyebrow">Recent Config Changes</p>
            <h3>Append-only admin review</h3>
            <div className="audit-list">
              {snapshot.recentConfigChanges.map((event) => (
                <div className="audit-item" key={event.id}>
                  <h4>{humanize(event.action)}</h4>
                  <p>{event.summary}</p>
                  <div className="audit-meta">
                    <span>{formatTime(event.occurredAt)}</span>
                    <span>{event.actorId ?? event.actorType}</span>
                    <span>{event.resourceType}</span>
                    <span>{event.safetyImpact}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
