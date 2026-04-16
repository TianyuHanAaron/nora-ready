export const safetyBoundaries = [
  {
    code: "NO_DIAGNOSIS",
    description:
      "NORA does not diagnose, prognose, or tell a patient they may have a malignant condition.",
  },
  {
    code: "NO_TREATMENT_ADVICE",
    description:
      "NORA does not recommend treatment, medication changes, or dosing instructions.",
  },
  {
    code: "BROKER_APPROVED_PATIENT_TEXT_ONLY",
    description:
      "Patient-facing language must come from the deterministic broker, not raw model output.",
  },
  {
    code: "NURSE_ESCALATION_FOR_AMBER_AND_RED",
    description:
      "Amber and red situations must create visible nurse workflow and never end at bedside chat.",
  },
  {
    code: "AUDIT_EVERY_AI_ASSISTED_DECISION",
    description:
      "Every AI-assisted interpretation or response decision must be attributable and auditable.",
  },
] as const;
