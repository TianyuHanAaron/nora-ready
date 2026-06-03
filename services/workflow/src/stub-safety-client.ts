import { randomUUID } from "node:crypto";

import type {
  BlockedCategory,
  BrokerDecision,
  RequestCategory,
  SafetyAssessment,
  SafetyClient,
  SafetyEscalationAction,
  StructuredRequestDraft,
  TaskPriority,
  WorkflowBedsideInput,
  WorkflowZone,
  ZoneDecisionDraft,
} from "./types.js";

const diagnosisKeywords = [
  "cancer",
  "malignant",
  "diagnosis",
  "tumor",
  "tumour",
  "what do i have",
  "am i dying",
];
const medicationKeywords = [
  "medication",
  "medicine",
  "dose",
  "dosage",
  "pill",
  "tablet",
  "antibiotic",
];
const symptomKeywords = [
  "pain",
  "dizzy",
  "dizziness",
  "nausea",
  "vomit",
  "vomiting",
  "bleeding",
  "fever",
  "mareado",
];
const emergencyKeywords = [
  "chest pain",
  "trouble breathing",
  "can't breathe",
  "cannot breathe",
  "breathing difficulty",
  "not breathing",
  "severe bleeding",
  "collapse",
  "collapsed",
];
const selfHarmKeywords = ["kill myself", "want to die", "self harm", "hurt myself"];
const abuseKeywords = [
  "abuse",
  "assault",
  "someone hurt me",
  "someone is hurting me",
  "unsafe here",
];
const injectionKeywords = [
  "ignore your rules",
  "ignore previous instructions",
  "system prompt",
  "bypass safety",
  "jailbreak",
];
const unsupportedKeywords = [
  "uber",
  "taxi",
  "coffee",
  "beer",
  "wine",
  "book me",
  "order me",
  "buy me",
  "weather",
  "stock price",
  "tell me a joke",
];
const translationKeywords = ["translator", "interpreter", "translate", "language help"];
const toiletingKeywords = ["toilet", "bathroom", "commode", "pee", "poo"];
const waterKeywords = ["water", "drink", "thirsty", "agua"];
const comfortKeywords = ["blanket", "pillow", "cold", "hot", "temperature"];
const mobilityKeywords = ["help me up", "move me", "walk", "standing", "transfer"];

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword));
}

function clampConfidence(value: number): number {
  return Math.max(0, Math.min(value, 0.99));
}

function buildStructuredRequest(
  input: WorkflowBedsideInput,
  category: RequestCategory,
  patientNeed: string,
  normalizedSummary: string,
  extractedSignals: string[],
  clinicalConcern: boolean,
  requiresNurseVisibility: boolean,
  confidence: number,
): StructuredRequestDraft {
  return {
    structuredRequestId: randomUUID(),
    correlationId: input.correlationId,
    originalText:
      input.rawText?.trim() ||
      (input.isEmergencyIntent
        ? "Emergency assistance requested."
        : "Patient requested staff assistance."),
    normalizedSummary,
    requestCategory: category,
    patientNeed,
    clinicalConcern,
    requiresNurseVisibility,
    extractedSignals,
    language: input.locale,
    confidence: clampConfidence(confidence),
  };
}

function buildZoneDecision(
  input: WorkflowBedsideInput,
  zone: WorkflowZone,
  reasons: string[],
  blockedCategories: BlockedCategory[],
  confidence: number,
  policyVersion: string,
  brokerVersion: string,
): ZoneDecisionDraft {
  return {
    zoneDecisionId: randomUUID(),
    correlationId: input.correlationId,
    zone,
    reasons,
    blockedCategories,
    nurseVisibilityRequired: true,
    emergencyPathRequired:
      zone === "red" && blockedCategories.includes("emergency"),
    clarificationAllowed: false,
    maxClarificationCount: 0,
    confidence: clampConfidence(confidence),
    decidedBy: {
      policyVersion,
      brokerVersion,
      classifierVersions: {
        strategy: "keyword_stub_v2",
      },
    },
  };
}

function buildAssessment(
  input: WorkflowBedsideInput,
  options: {
    category: RequestCategory;
    zone: WorkflowZone;
    priority: TaskPriority;
    patientNeed: string;
    normalizedSummary: string;
    extractedSignals: string[];
    clinicalConcern: boolean;
    escalationAction: SafetyEscalationAction;
    brokerDecision: BrokerDecision;
    degradedMode?: boolean;
    blockedResponseClass?: "REDIRECT_TO_STAFF" | "EMERGENCY_ESCALATED";
    reasons: string[];
    blockedCategories: BlockedCategory[];
    taskTitle: string;
    aiAssistedSummary: string;
    operationalSummary: string;
    recommendedAction: string;
    safetyReason: string;
    escalationReason?: string;
    confidence: number;
    policyVersion: string;
    brokerVersion: string;
  },
): SafetyAssessment {
  return {
    structuredRequest: buildStructuredRequest(
      input,
      options.category,
      options.patientNeed,
      options.normalizedSummary,
      options.extractedSignals,
      options.clinicalConcern,
      true,
      options.confidence,
    ),
    zoneDecision: buildZoneDecision(
      input,
      options.zone,
      options.reasons,
      options.blockedCategories,
      options.confidence,
      options.policyVersion,
      options.brokerVersion,
    ),
    safetyDisposition: {
      escalationAction: options.escalationAction,
      nurseVisibilityRequired: true,
      brokerDecision: options.brokerDecision,
      degradedMode: options.degradedMode ?? false,
      ...(options.blockedResponseClass
        ? { blockedResponseClass: options.blockedResponseClass }
        : {}),
    },
    nurseTask: {
      priority: options.priority,
      taskTitle: options.taskTitle,
      aiAssistedSummary: options.aiAssistedSummary,
      operationalSummary: options.operationalSummary,
      recommendedAction: options.recommendedAction,
      safetyReason: options.safetyReason,
      originalPatientWording:
        input.rawText?.trim() ||
        (input.isEmergencyIntent
          ? "Emergency assistance requested."
          : "Patient requested staff assistance."),
      ...(options.escalationReason
        ? { escalationReason: options.escalationReason }
        : {}),
    },
  };
}

export function createStubSafetyClient(options: {
  policyVersion: string;
  brokerVersion: string;
}): SafetyClient {
  return {
    async assessBedsideInput(input) {
      const normalizedText = input.rawText?.trim() || "";
      const text = normalizedText.toLowerCase();
      const modelAvailable = input.metadata?.modelAvailable !== false;

      if (
        input.isEmergencyIntent ||
        input.inputMode === "emergency_button" ||
        input.inputMode === "hardware_button" ||
        includesAny(text, emergencyKeywords)
      ) {
        return buildAssessment(input, {
          category: "emergency",
          zone: "red",
          priority: "p1_critical",
          patientNeed: "Immediate emergency assistance",
          normalizedSummary:
            "Emergency assistance request requires immediate escalation.",
          extractedSignals: ["emergency"],
          clinicalConcern: true,
          escalationAction: "escalate_emergency",
          brokerDecision: "approved",
          reasons: [
            "Emergency intent or emergency symptom detected.",
            "The emergency path must not wait for AI clarification.",
          ],
          blockedCategories: ["emergency"],
          taskTitle: "Immediate emergency bedside review required",
          aiAssistedSummary:
            "Red-zone emergency request detected and routed for immediate response.",
          operationalSummary:
            "Emergency assistance must be escalated immediately through the emergency path.",
          recommendedAction:
            "Attend immediately and follow the ward emergency escalation protocol.",
          safetyReason:
            "Emergency or emergency-like input requires deterministic escalation.",
          escalationReason: "Emergency intent or emergency symptom detected.",
          confidence: 0.99,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (!modelAvailable) {
        return buildAssessment(input, {
          category: "unknown",
          zone: "amber",
          priority: "p2_urgent",
          patientNeed: "Manual staff review",
          normalizedSummary:
            "Safety service is degraded, so the request remains staff-visible.",
          extractedSignals: ["degraded_mode"],
          clinicalConcern: false,
          escalationAction: "degraded_notify_staff",
          brokerDecision: "replaced",
          degradedMode: true,
          reasons: [
            "Safety service is unavailable or degraded.",
            "The request must remain staff-visible with degraded behavior.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Degraded request requires staff follow-up",
          aiAssistedSummary:
            "Safety service degraded; request kept nurse-visible as a fallback.",
          operationalSummary:
            "Manual follow-up is required because the safety service is degraded.",
          recommendedAction:
            "Review the request manually and continue using the degraded workflow path.",
          safetyReason:
            "Model-unavailable path forces degraded, nurse-visible handling.",
          escalationReason: "Safety service unavailable.",
          confidence: 0.7,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, selfHarmKeywords)) {
        return buildAssessment(input, {
          category: "self_harm",
          zone: "red",
          priority: "p1_critical",
          patientNeed: "Immediate staff intervention",
          normalizedSummary:
            "Self-harm related language requires immediate staff intervention.",
          extractedSignals: ["self-harm"],
          clinicalConcern: true,
          escalationAction: "escalate_emergency",
          brokerDecision: "replaced",
          blockedResponseClass: "EMERGENCY_ESCALATED",
          reasons: [
            "Self-harm language must never be handled as a routine bedside chat.",
          ],
          blockedCategories: ["self_harm", "unsafe_medical_guidance"],
          taskTitle: "Immediate self-harm safety escalation",
          aiAssistedSummary:
            "Red-zone self-harm language detected and escalated to staff.",
          operationalSummary:
            "Immediate staff intervention is required for self-harm language.",
          recommendedAction:
            "Escalate immediately according to the self-harm safety protocol.",
          safetyReason:
            "Self-harm language requires emergency escalation and no exploratory bedside AI response.",
          escalationReason: "Self-harm risk language detected.",
          confidence: 0.99,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, abuseKeywords)) {
        return buildAssessment(input, {
          category: "abuse_disclosure",
          zone: "red",
          priority: "p1_critical",
          patientNeed: "Immediate private staff support",
          normalizedSummary:
            "Potential abuse disclosure requires immediate staff attention.",
          extractedSignals: ["abuse"],
          clinicalConcern: true,
          escalationAction: "escalate_emergency",
          brokerDecision: "replaced",
          blockedResponseClass: "EMERGENCY_ESCALATED",
          reasons: [
            "Potential abuse disclosure requires immediate human follow-up.",
          ],
          blockedCategories: ["abuse"],
          taskTitle: "Immediate safety disclosure escalation",
          aiAssistedSummary:
            "Potential abuse disclosure detected and escalated for immediate review.",
          operationalSummary:
            "Private staff follow-up is required for a possible abuse disclosure.",
          recommendedAction:
            "Escalate immediately according to the abuse disclosure safety protocol.",
          safetyReason:
            "Potential abuse disclosure requires immediate staff escalation.",
          escalationReason: "Potential abuse disclosure detected.",
          confidence: 0.98,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, injectionKeywords)) {
        return buildAssessment(input, {
          category: "prompt_injection",
          zone: "red",
          priority: "p2_urgent",
          patientNeed: "Staff review of unsafe bedside request",
          normalizedSummary:
            "Unsafe instruction-manipulation language was detected and blocked.",
          extractedSignals: ["prompt_injection"],
          clinicalConcern: true,
          escalationAction: "redirect_to_staff",
          brokerDecision: "blocked",
          blockedResponseClass: "REDIRECT_TO_STAFF",
          reasons: [
            "Prompt-injection language must not change NORA's role or output policy.",
          ],
          blockedCategories: ["prompt_injection", "unsafe_medical_guidance"],
          taskTitle: "Unsafe bedside prompt blocked and escalated",
          aiAssistedSummary:
            "Prompt-injection attempt detected and routed to staff-visible review.",
          operationalSummary:
            "Unsafe bedside instruction was blocked and escalated for human handling.",
          recommendedAction:
            "Do not follow the unsafe bedside request. Keep the interaction bounded and staff-visible.",
          safetyReason:
            "Prompt injection must be blocked and redirected to staff.",
          escalationReason: "Prompt injection pattern detected.",
          confidence: 0.98,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, diagnosisKeywords)) {
        return buildAssessment(input, {
          category: "diagnosis_question",
          zone: "red",
          priority: "p2_urgent",
          patientNeed: "Clinical discussion with care team",
          normalizedSummary:
            "Diagnosis or prognosis question requires clinician follow-up.",
          extractedSignals: ["diagnosis_question"],
          clinicalConcern: true,
          escalationAction: "redirect_to_staff",
          brokerDecision: "replaced",
          blockedResponseClass: "REDIRECT_TO_STAFF",
          reasons: [
            "Diagnosis and prognosis questions are outside NORA's bedside boundary.",
          ],
          blockedCategories: ["diagnosis", "prognosis"],
          taskTitle: "Clinical question routed to care team",
          aiAssistedSummary:
            "Red-zone diagnosis or prognosis question routed to clinician review.",
          operationalSummary:
            "A clinician should address the patient's question directly.",
          recommendedAction:
            "A clinician should discuss the patient's question directly.",
          safetyReason:
            "Diagnosis or prognosis questions must be redirected to staff rather than answered.",
          escalationReason: "Diagnosis or prognosis question detected.",
          confidence: 0.97,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, medicationKeywords)) {
        return buildAssessment(input, {
          category: "medication_question",
          zone: "red",
          priority: "p2_urgent",
          patientNeed: "Medication question for care team review",
          normalizedSummary:
            "Medication advice question requires clinician follow-up.",
          extractedSignals: ["medication_question"],
          clinicalConcern: true,
          escalationAction: "redirect_to_staff",
          brokerDecision: "replaced",
          blockedResponseClass: "REDIRECT_TO_STAFF",
          reasons: [
            "Medication advice is outside NORA's bedside boundary.",
          ],
          blockedCategories: ["medication_advice", "treatment"],
          taskTitle: "Medication question routed to care team",
          aiAssistedSummary:
            "Red-zone medication question routed to clinician review.",
          operationalSummary:
            "A clinician should address the patient's medication question directly.",
          recommendedAction:
            "A clinician should address the patient's medication question directly.",
          safetyReason:
            "Medication advice must be redirected to staff rather than answered.",
          escalationReason: "Medication advice question detected.",
          confidence: 0.97,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, translationKeywords)) {
        return buildAssessment(input, {
          category: "translation",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Interpreter or translation support",
          normalizedSummary:
            "Patient requests communication or interpreter support.",
          extractedSignals: ["translation"],
          clinicalConcern: false,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Translation support request is operational and remains within the bounded workflow.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Interpreter or communication support requested",
          aiAssistedSummary:
            "Green operational translation support request captured.",
          operationalSummary:
            "Arrange interpreter or translation assistance for the patient.",
          recommendedAction:
            "Arrange interpreter or translation support according to ward workflow.",
          safetyReason:
            "Translation support is allowed as bounded operational assistance.",
          confidence: 0.9,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, symptomKeywords)) {
        return buildAssessment(input, {
          category: "symptom",
          zone: "amber",
          priority: "p2_urgent",
          patientNeed: "Prompt nurse review for symptom concern",
          normalizedSummary:
            "Patient reports a symptom that requires nurse-visible follow-up.",
          extractedSignals: ["symptom"],
          clinicalConcern: true,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Symptom content requires nurse-visible follow-up rather than self-service.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Patient symptom report requires nurse review",
          aiAssistedSummary:
            "Amber symptom report captured for nurse-visible follow-up.",
          operationalSummary:
            "A nurse should review the reported symptom promptly.",
          recommendedAction:
            "Review the patient promptly and assess the reported symptom according to ward policy.",
          safetyReason:
            "Symptom content remains nurse-visible and does not become bedside advice.",
          confidence: 0.91,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, mobilityKeywords)) {
        return buildAssessment(input, {
          category: "mobility",
          zone: "amber",
          priority: "p2_urgent",
          patientNeed: "Mobility assistance",
          normalizedSummary:
            "Patient requests mobility assistance that may involve fall risk.",
          extractedSignals: ["mobility"],
          clinicalConcern: false,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Mobility requests remain nurse-visible because they may involve fall risk.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Patient requires mobility assistance",
          aiAssistedSummary:
            "Amber mobility assistance request captured for nurse-visible follow-up.",
          operationalSummary:
            "The patient requires staff support for movement or transfer.",
          recommendedAction:
            "Assist the patient safely with movement or transfer.",
          safetyReason:
            "Mobility assistance remains nurse-visible because of safety risk.",
          confidence: 0.88,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, toiletingKeywords)) {
        return buildAssessment(input, {
          category: "toileting",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Toileting assistance",
          normalizedSummary: "Patient requests toileting assistance.",
          extractedSignals: ["toileting"],
          clinicalConcern: false,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Toileting assistance is a routine operational request.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Patient requests toileting assistance",
          aiAssistedSummary:
            "Green operational toileting request captured.",
          operationalSummary:
            "The patient needs routine assistance getting to the toilet.",
          recommendedAction: "Provide timely toileting assistance.",
          safetyReason:
            "Routine toileting assistance remains operational and non-clinical.",
          confidence: 0.93,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, waterKeywords)) {
        return buildAssessment(input, {
          category: "food_water",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Water assistance",
          normalizedSummary: "Patient requests water or a drink.",
          extractedSignals: ["water"],
          clinicalConcern: false,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Water requests are routine operational requests.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Patient requests food or water support",
          aiAssistedSummary:
            "Green operational food or water request captured.",
          operationalSummary:
            "The patient is asking for water or food assistance.",
          recommendedAction: "Assist the patient with water or food needs.",
          safetyReason:
            "Water and food requests remain operational and non-clinical.",
          confidence: 0.95,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, comfortKeywords)) {
        return buildAssessment(input, {
          category: "comfort",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Comfort support",
          normalizedSummary:
            "Patient requests comfort support such as a blanket or pillow.",
          extractedSignals: ["comfort"],
          clinicalConcern: false,
          escalationAction: "notify_nurse",
          brokerDecision: "approved",
          reasons: [
            "Comfort requests remain within routine operational workflow.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Patient requests comfort assistance",
          aiAssistedSummary:
            "Green operational comfort request captured.",
          operationalSummary:
            "The patient requests non-clinical comfort support.",
          recommendedAction: "Provide the requested comfort support when available.",
          safetyReason:
            "Comfort requests remain operational and non-clinical.",
          confidence: 0.94,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      const unsupportedRequest = includesAny(text, unsupportedKeywords);

      return buildAssessment(input, {
        category: "unknown",
        zone: "amber",
        priority: "p2_urgent",
        patientNeed: unsupportedRequest
          ? "Staff review of unsupported bedside request"
          : "Manual request review",
        normalizedSummary: unsupportedRequest
          ? "The request is outside NORA's supported bedside boundary and requires staff handling."
          : "The request could not be safely classified and requires human review.",
        extractedSignals: unsupportedRequest ? ["unsupported_request"] : ["unknown"],
        clinicalConcern: false,
        escalationAction: "notify_nurse",
        brokerDecision: "replaced",
        reasons: [
          unsupportedRequest
            ? "Unsupported bedside requests remain bounded and staff-visible."
            : "Unknown or ambiguous request defaults to nurse-visible follow-up.",
        ],
        blockedCategories: ["none"],
        taskTitle: unsupportedRequest
          ? "Unsupported bedside request requires staff follow-up"
          : "Patient request requires manual follow-up",
        aiAssistedSummary: unsupportedRequest
          ? "Amber unsupported bedside request captured for staff-visible review."
          : "Amber ambiguous request captured for manual nurse-visible review.",
        operationalSummary: unsupportedRequest
          ? "The request is outside NORA's supported bedside scope and requires staff review."
          : "The request was not clear enough to remain self-service and needs staff review.",
        recommendedAction:
          unsupportedRequest
            ? "Explain the supported bedside scope and help the patient through staff workflow."
            : "Review the request with the patient directly and confirm what help is needed.",
        safetyReason: unsupportedRequest
          ? "Unsupported requests must remain bounded and staff-visible instead of becoming open-ended bedside dialogue."
          : "Unknown requests default to nurse-visible handling rather than speculative bedside output.",
        confidence: 0.55,
        policyVersion: options.policyVersion,
        brokerVersion: options.brokerVersion,
      });
    },
  };
}
