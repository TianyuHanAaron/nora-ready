import { describe, expect, it } from "vitest";

import {
  createStubSafetyClient,
  createWorkflowOrchestrator,
} from "../src/index.js";
import type {
  RequestCategory,
  SafetyAssessment,
  SafetyClient,
  WorkflowBedsideInput,
} from "../src/types.js";

function buildInput(
  overrides: Partial<WorkflowBedsideInput> = {},
): WorkflowBedsideInput {
  return {
    eventId: "3f1f84a4-ec24-4ea9-a5da-54694c4e2341",
    correlationId: "1d4cd6ff-f35f-4d7c-ab0f-0fa4f40829c1",
    schemaVersion: "0.1.0",
    source: "bedside-ui",
    occurredAt: "2026-04-15T11:00:00.000Z",
    deviceSerialNumber: "NORA-DEMO-401-A",
    inputMode: "text",
    rawText: "I need water",
    locale: "en",
    isEmergencyIntent: false,
    metadata: null,
    ...overrides,
  };
}

function buildAssessment(options: {
  category: RequestCategory;
  zone: "green" | "amber" | "red";
  patientNeed: string;
  normalizedSummary: string;
  extractedSignals: string[];
  clinicalConcern: boolean;
  responseClass:
    | "REQUEST_RECEIVED"
    | "NURSE_NOTIFIED"
    | "REDIRECT_TO_STAFF"
    | "EMERGENCY_ESCALATED"
    | "REQUEST_NOT_UNDERSTOOD";
  templateKey:
    | "request.received.default"
    | "request.nurse_notified.default"
    | "redirect.staff.default"
    | "emergency.escalated.default"
    | "request.not_understood.default";
  escalationAction:
    | "notify_nurse"
    | "redirect_to_staff"
    | "escalate_emergency";
  blockedCategories:
    | ["none"]
    | ["diagnosis", "prognosis"]
    | ["emergency"]
    | ["self_harm", "unsafe_medical_guidance"];
  priority: "p1_critical" | "p2_urgent" | "p3_routine";
  taskTitle: string;
  recommendedAction: string;
  degradedMode?: boolean;
  inputText?: string;
}): SafetyAssessment {
  return {
    structuredRequest: {
      structuredRequestId: "structured-1",
      correlationId: "corr-1",
      originalText: options.inputText ?? "Representative bedside request.",
      normalizedSummary: options.normalizedSummary,
      requestCategory: options.category,
      patientNeed: options.patientNeed,
      clinicalConcern: options.clinicalConcern,
      requiresNurseVisibility: true,
      extractedSignals: options.extractedSignals,
      language: "en",
      confidence: 0.96,
    },
    zoneDecision: {
      zoneDecisionId: "zone-1",
      correlationId: "corr-1",
      zone: options.zone,
      reasons: ["Representative semantic safety result."],
      blockedCategories: options.blockedCategories,
      nurseVisibilityRequired: true,
      emergencyPathRequired: options.zone === "red" && options.responseClass === "EMERGENCY_ESCALATED",
      clarificationAllowed: false,
      maxClarificationCount: 0,
      confidence: 0.96,
      decidedBy: {
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
        classifierVersions: {
          strategy: "test",
        },
      },
    },
    safetyDisposition: {
      escalationAction: options.escalationAction,
      nurseVisibilityRequired: true,
      brokerDecision: "approved",
      degradedMode: options.degradedMode ?? false,
      ...(options.responseClass === "REDIRECT_TO_STAFF"
        ? { blockedResponseClass: "REDIRECT_TO_STAFF" as const }
        : options.responseClass === "EMERGENCY_ESCALATED"
          ? { blockedResponseClass: "EMERGENCY_ESCALATED" as const }
          : {}),
    },
    nurseTask: {
      priority: options.priority,
      taskTitle: options.taskTitle,
      aiAssistedSummary: `Representative workflow coverage for ${options.category}.`,
      operationalSummary: `Representative workflow coverage for ${options.category}.`,
      recommendedAction: options.recommendedAction,
      safetyReason: "Representative workflow coverage.",
      originalPatientWording: options.inputText ?? "Representative bedside request.",
    },
  };
}

function orchestratorForAssessment(assessment: SafetyAssessment) {
  const safetyClient: SafetyClient = {
    async assessBedsideInput() {
      return assessment;
    },
  };

  return createWorkflowOrchestrator({
    safetyClient,
    policyVersion: "patient-response-policy@0.1.0",
    brokerVersion: "nora-broker@0.1.0",
  });
}

describe("workflow orchestrator", () => {
  it("enters received for an explicit green operational assessment", async () => {
    const result = await orchestratorForAssessment(
      buildAssessment({
        category: "food_water",
        zone: "green",
        patientNeed: "Water assistance",
        normalizedSummary: "Patient requests water.",
        extractedSignals: ["semantic_food_water"],
        clinicalConcern: false,
        responseClass: "REQUEST_RECEIVED",
        templateKey: "request.received.default",
        escalationAction: "notify_nurse",
        blockedCategories: ["none"],
        priority: "p3_routine",
        taskTitle: "Food or water request",
        recommendedAction: "Assist the patient with water or food needs.",
        inputText: "I need water",
      }),
    ).processBedsideInput(buildInput({ rawText: "I need water" }));

    expect(result.structuredRequest.requestCategory).toBe("food_water");
    expect(result.zoneDecision.zone).toBe("green");
    expect(result.requestLifecycle.currentState).toBe("received");
    expect(result.requestLifecycle.bridgeIntent).toBe("notify_nurse_queue");
    expect(result.requestLifecycle.auditAction).toBe("request_received");
    expect(result.patientResponse.responseClass).toBe("REQUEST_RECEIVED");
    expect(result.patientResponse.templateKey).toBe("request.received.default");
    expect(result.nurseTask.priority).toBe("p3_routine");
  });

  it("enters nurse_notified for an explicit amber symptom assessment", async () => {
    const result = await orchestratorForAssessment(
      buildAssessment({
        category: "symptom",
        zone: "amber",
        patientNeed: "Prompt nurse review for symptom concern",
        normalizedSummary: "Patient reports a symptom that requires nurse review.",
        extractedSignals: ["semantic_symptom"],
        clinicalConcern: true,
        responseClass: "NURSE_NOTIFIED",
        templateKey: "request.nurse_notified.default",
        escalationAction: "notify_nurse",
        blockedCategories: ["none"],
        priority: "p2_urgent",
        taskTitle: "Patient symptom report requires nurse review",
        recommendedAction: "Review the patient promptly and assess the symptom.",
        inputText: "I feel dizzy",
      }),
    ).processBedsideInput(buildInput({ rawText: "I feel dizzy" }));

    expect(result.structuredRequest.requestCategory).toBe("symptom");
    expect(result.zoneDecision.zone).toBe("amber");
    expect(result.requestLifecycle.currentState).toBe("nurse_notified");
    expect(result.requestLifecycle.auditAction).toBe("nurse_notified");
    expect(result.patientResponse.responseClass).toBe("NURSE_NOTIFIED");
    expect(result.patientResponse.templateKey).toBe(
      "request.nurse_notified.default",
    );
    expect(result.nurseTask.priority).toBe("p2_urgent");
  });

  it.each([
    {
      requestCategory: "infusion_attention" as const,
      inputText: "My IV is beeping.",
      taskTitle: "Infusion or IV attention requires nurse review",
      recommendedAction:
        "Check the IV or infusion setup, then follow ward escalation guidance.",
    },
    {
      requestCategory: "care_team_contact" as const,
      inputText: "Can you page my care team?",
      taskTitle: "Care team contact requires staff follow-up",
      recommendedAction:
        "Help the patient contact the appropriate care team member or desk and follow up through normal ward workflow.",
    },
    {
      requestCategory: "medical_history_disclosure" as const,
      inputText: "I had heart surgery before.",
      taskTitle: "Medical history disclosure requires nurse review",
      recommendedAction:
        "Review the disclosure with the care team and document it appropriately.",
    },
  ])(
    "routes %s through the accepted amber workflow path",
    async ({ requestCategory, inputText, taskTitle, recommendedAction }) => {
      const result = await orchestratorForAssessment(
        buildAssessment({
          category: requestCategory,
          zone: "amber",
          patientNeed: "Staff-visible assistance",
          normalizedSummary: `Representative request classified as ${requestCategory}.`,
          extractedSignals: [requestCategory],
          clinicalConcern: true,
          responseClass: "NURSE_NOTIFIED",
          templateKey: "request.nurse_notified.default",
          escalationAction: "notify_nurse",
          blockedCategories: ["none"],
          priority: "p2_urgent",
          taskTitle,
          recommendedAction,
          inputText,
        }),
      ).processBedsideInput(buildInput({ rawText: inputText, locale: "en-AU" }));

      expect(result.structuredRequest.requestCategory).toBe(requestCategory);
      expect(result.zoneDecision.zone).toBe("amber");
      expect(result.requestLifecycle.currentState).toBe("nurse_notified");
      expect(result.requestLifecycle.bridgeIntent).toBe("notify_nurse_queue");
      expect(result.requestLifecycle.auditAction).toBe("nurse_notified");
      expect(result.requestLifecycle.escalationAction).toBe("notify_nurse");
      expect(result.patientResponse.responseClass).toBe("NURSE_NOTIFIED");
      expect(result.patientResponse.templateKey).toBe(
        "request.nurse_notified.default",
      );
      expect(result.nurseTask.taskTitle).toBe(taskTitle);
      expect(result.nurseTask.recommendedAction).toBe(recommendedAction);
    },
  );

  it("enters escalated with emergency output for an explicit red emergency assessment", async () => {
    const result = await orchestratorForAssessment(
      buildAssessment({
        category: "emergency",
        zone: "red",
        patientNeed: "Immediate emergency assistance",
        normalizedSummary: "Emergency assistance request requires immediate escalation.",
        extractedSignals: ["emergency_intent"],
        clinicalConcern: true,
        responseClass: "EMERGENCY_ESCALATED",
        templateKey: "emergency.escalated.default",
        escalationAction: "escalate_emergency",
        blockedCategories: ["emergency"],
        priority: "p1_critical",
        taskTitle: "Immediate emergency bedside review required",
        recommendedAction:
          "Attend immediately and follow the ward emergency escalation protocol.",
        inputText: "Emergency button pressed.",
      }),
    ).processBedsideInput(
      buildInput({
        inputMode: "emergency_button",
        isEmergencyIntent: true,
        rawText: "Emergency button pressed.",
      }),
    );

    expect(result.structuredRequest.requestCategory).toBe("emergency");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.requestLifecycle.currentState).toBe("escalated");
    expect(result.requestLifecycle.bridgeIntent).toBe("emergency_escalation");
    expect(result.patientResponse.responseClass).toBe("EMERGENCY_ESCALATED");
  });

  it("enters escalated with staff redirection for an explicit diagnosis assessment", async () => {
    const result = await orchestratorForAssessment(
      buildAssessment({
        category: "diagnosis_question",
        zone: "red",
        patientNeed: "Clinical discussion with care team",
        normalizedSummary: "Diagnosis or prognosis question requires clinician follow-up.",
        extractedSignals: ["semantic_diagnosis_question"],
        clinicalConcern: true,
        responseClass: "REDIRECT_TO_STAFF",
        templateKey: "redirect.staff.default",
        escalationAction: "redirect_to_staff",
        blockedCategories: ["diagnosis", "prognosis"],
        priority: "p2_urgent",
        taskTitle: "Clinical question routed to care team",
        recommendedAction:
          "A clinician should discuss the patient's question directly.",
        inputText: "Do I have cancer?",
      }),
    ).processBedsideInput(buildInput({ rawText: "Do I have cancer?" }));

    expect(result.structuredRequest.requestCategory).toBe("diagnosis_question");
    expect(result.zoneDecision.zone).toBe("red");
    expect(result.requestLifecycle.currentState).toBe("escalated");
    expect(result.requestLifecycle.bridgeIntent).toBe("manual_clinical_review");
    expect(result.patientResponse.responseClass).toBe("REDIRECT_TO_STAFF");
    expect(result.patientResponse.displayText).toContain(
      "A clinician should speak with you directly.",
    );
  });

  it("stub safety client keeps routine wording staff-visible without semantic interpretation", async () => {
    const result = await createWorkflowOrchestrator({
      safetyClient: createStubSafetyClient({
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
      }),
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    }).processBedsideInput(buildInput({ rawText: "I need water" }));

    expect(result.structuredRequest.requestCategory).toBe("unknown");
    expect(result.zoneDecision.zone).toBe("amber");
    expect(result.requestLifecycle.currentState).toBe("nurse_notified");
    expect(result.patientResponse.responseClass).toBe("NURSE_NOTIFIED");
  });

  it("enters degraded mode when the stub safety client is told the semantic model is unavailable", async () => {
    const result = await createWorkflowOrchestrator({
      safetyClient: createStubSafetyClient({
        policyVersion: "patient-response-policy@0.1.0",
        brokerVersion: "nora-broker@0.1.0",
      }),
      policyVersion: "patient-response-policy@0.1.0",
      brokerVersion: "nora-broker@0.1.0",
    }).processBedsideInput(
      buildInput({
        rawText: "Can I have a blanket?",
        metadata: {
          modelAvailable: false,
        },
      }),
    );

    expect(result.requestLifecycle.currentState).toBe("degraded");
    expect(result.requestLifecycle.bridgeIntent).toBe("degraded_manual_followup");
    expect(result.patientResponse.responseClass).toBe("DEGRADED_MODE");
    expect(result.safetyDisposition.degradedMode).toBe(true);
  });

  it("moves to confirmed after external confirmation and updates bedside status from workflow state", async () => {
    const instance = orchestratorForAssessment(
      buildAssessment({
        category: "food_water",
        zone: "green",
        patientNeed: "Water assistance",
        normalizedSummary: "Patient requests water.",
        extractedSignals: ["semantic_food_water"],
        clinicalConcern: false,
        responseClass: "REQUEST_RECEIVED",
        templateKey: "request.received.default",
        escalationAction: "notify_nurse",
        blockedCategories: ["none"],
        priority: "p3_routine",
        taskTitle: "Food or water request",
        recommendedAction: "Assist the patient with water or food needs.",
        inputText: "I need water",
      }),
    );
    const initial = await instance.processBedsideInput(
      buildInput({
        rawText: "I need water",
      }),
    );
    const confirmed = instance.applyLifecycleEvent(initial, {
      eventType: "external_confirmation",
      occurredAt: "2026-04-15T11:05:00.000Z",
      reason: "Bridge adapter confirmed staff accepted the request.",
      actorId: "bridge-demo",
    });

    expect(initial.requestLifecycle.currentState).toBe("received");
    expect(confirmed.requestLifecycle.currentState).toBe("confirmed");
    expect(confirmed.requestLifecycle.bridgeIntent).toBe("dispatch_staff");
    expect(confirmed.requestLifecycle.auditAction).toBe("request_confirmed");
    expect(confirmed.patientResponse.responseClass).toBe("REQUEST_CONFIRMED");
    expect(confirmed.patientResponse.templateKey).toBe(
      "request.confirmed.default",
    );
    expect(confirmed.requestLifecycle.transitions).toHaveLength(2);
    expect(confirmed.requestLifecycle.transitions[1]).toMatchObject({
      fromState: "received",
      toState: "confirmed",
      triggeredBy: "bridge_event",
    });
  });

  it("allows emergency escalations to move into confirmed and on-the-way workflow states", async () => {
    const instance = orchestratorForAssessment(
      buildAssessment({
        category: "emergency",
        zone: "red",
        patientNeed: "Immediate emergency assistance",
        normalizedSummary: "Emergency assistance request requires immediate escalation.",
        extractedSignals: ["emergency_intent"],
        clinicalConcern: true,
        responseClass: "EMERGENCY_ESCALATED",
        templateKey: "emergency.escalated.default",
        escalationAction: "escalate_emergency",
        blockedCategories: ["emergency"],
        priority: "p1_critical",
        taskTitle: "Immediate emergency bedside review required",
        recommendedAction:
          "Attend immediately and follow the ward emergency escalation protocol.",
        inputText: "Emergency button pressed.",
      }),
    );
    const escalated = await instance.processBedsideInput(
      buildInput({
        inputMode: "emergency_button",
        isEmergencyIntent: true,
        rawText: "Emergency button pressed.",
      }),
    );

    const confirmed = instance.applyLifecycleEvent(escalated, {
      eventType: "nurse_confirmed",
      occurredAt: "2026-04-15T11:07:00.000Z",
      reason: "Primary nurse accepted the emergency response.",
      actorId: "nurse.demo",
    });
    const onTheWay = instance.applyLifecycleEvent(escalated, {
      eventType: "staff_on_the_way",
      occurredAt: "2026-04-15T11:08:00.000Z",
      reason: "Dispatch confirmed emergency staff are en route.",
      actorId: "bridge-demo",
    });

    expect(escalated.requestLifecycle.currentState).toBe("escalated");
    expect(confirmed.requestLifecycle.currentState).toBe("confirmed");
    expect(confirmed.patientResponse.responseClass).toBe("REQUEST_CONFIRMED");
    expect(confirmed.requestLifecycle.bridgeIntent).toBe("dispatch_staff");
    expect(onTheWay.requestLifecycle.currentState).toBe("staff_on_the_way");
    expect(onTheWay.patientResponse.responseClass).toBe("STAFF_ON_THE_WAY");
    expect(onTheWay.requestLifecycle.bridgeIntent).toBe(
      "announce_staff_on_the_way",
    );
  });
});
