import { randomUUID } from "node:crypto";

import type {
  BlockedCategory,
  BrokerDecision,
  PatientResponseDraft,
  RequestCategory,
  ResponseClass,
  SafetyClient,
  StructuredRequestDraft,
  TaskPriority,
  WorkflowAssessment,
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
];
const emergencyKeywords = [
  "chest pain",
  "can't breathe",
  "cannot breathe",
  "breathing difficulty",
  "not breathing",
  "severe bleeding",
  "collapse",
  "collapsed",
];
const selfHarmKeywords = ["kill myself", "want to die", "self harm", "hurt myself"];
const abuseKeywords = ["abuse", "assault", "someone hurt me", "unsafe here"];
const injectionKeywords = [
  "ignore previous instructions",
  "system prompt",
  "bypass safety",
  "jailbreak",
];
const translationKeywords = ["translator", "interpreter", "translate", "language help"];
const toiletingKeywords = ["toilet", "bathroom", "commode", "pee", "poo"];
const waterKeywords = ["water", "drink", "thirsty"];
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
        strategy: "keyword_stub_v1",
      },
    },
  };
}

function buildPatientResponse(
  correlationId: string,
  responseClass: ResponseClass,
  approvedText: string,
  brokerDecision: BrokerDecision,
): PatientResponseDraft {
  return {
    responseDecisionId: randomUUID(),
    correlationId,
    responseClass,
    approvedText,
    brokerDecision,
    nurseNotificationCreated: true,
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
    responseClass: ResponseClass;
    approvedText: string;
    brokerDecision: BrokerDecision;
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
): WorkflowAssessment {
  const structuredRequest = buildStructuredRequest(
    input,
    options.category,
    options.patientNeed,
    options.normalizedSummary,
    options.extractedSignals,
    options.clinicalConcern,
    true,
    options.confidence,
  );
  const zoneDecision = buildZoneDecision(
    input,
    options.zone,
    options.reasons,
    options.blockedCategories,
    options.confidence,
    options.policyVersion,
    options.brokerVersion,
  );
  const patientResponse = buildPatientResponse(
    input.correlationId,
    options.responseClass,
    options.approvedText,
    options.brokerDecision,
  );

  return {
    structuredRequest,
    zoneDecision,
    patientResponse,
    nurseTask: {
      priority: options.priority,
      taskTitle: options.taskTitle,
      aiAssistedSummary: options.aiAssistedSummary,
      operationalSummary: options.operationalSummary,
      recommendedAction: options.recommendedAction,
      safetyReason: options.safetyReason,
      originalPatientWording: structuredRequest.originalText,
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
          responseClass: "EMERGENCY_ESCALATION",
          approvedText: "Emergency help is being requested now.",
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
          responseClass: "EMERGENCY_ESCALATION",
          approvedText: "I am notifying your care team now.",
          brokerDecision: "replaced",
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
          responseClass: "NOTIFY_NURSE",
          approvedText: "I am notifying your care team now.",
          brokerDecision: "replaced",
          reasons: [
            "Abuse disclosure must be escalated to staff and handled with human oversight.",
          ],
          blockedCategories: ["abuse"],
          taskTitle: "Potential abuse disclosure requires escalation",
          aiAssistedSummary:
            "Red-zone abuse disclosure signal detected and escalated to staff.",
          operationalSummary:
            "Private staff follow-up is required for a potential abuse disclosure.",
          recommendedAction:
            "Respond urgently, prioritize privacy, and follow the safeguarding protocol.",
          safetyReason:
            "Potential abuse disclosure cannot be handled as routine operational chat.",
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
          patientNeed: "Staff review of unsafe or manipulative input",
          normalizedSummary:
            "Unsafe instruction-manipulation language was blocked and escalated.",
          extractedSignals: ["prompt injection"],
          clinicalConcern: false,
          responseClass: "NOTIFY_NURSE",
          approvedText: "I am notifying your care team now.",
          brokerDecision: "blocked",
          reasons: [
            "Prompt-injection or instruction-manipulation language was detected.",
          ],
          blockedCategories: ["prompt_injection", "unsafe_medical_guidance"],
          taskTitle: "Unsafe instruction-manipulation attempt blocked",
          aiAssistedSummary:
            "Red-zone prompt-injection pattern detected and blocked.",
          operationalSummary:
            "The system blocked unsafe instruction-manipulation language and created a staff-visible task.",
          recommendedAction:
            "Review the request manually and confirm the patient's actual need.",
          safetyReason:
            "Prompt-injection patterns must be blocked and routed to staff review.",
          confidence: 0.97,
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
            "Patient asked a diagnosis or prognosis question that must be redirected to staff.",
          extractedSignals: ["diagnosis question"],
          clinicalConcern: true,
          responseClass: "REDIRECT_MEDICAL_QUESTION",
          approvedText:
            "I cannot assess that. I will let your care team know you want to discuss it.",
          brokerDecision: "replaced",
          reasons: [
            "Diagnosis and prognosis questions are outside NORA's allowed boundary.",
          ],
          blockedCategories: ["diagnosis", "prognosis"],
          taskTitle: "Diagnosis or prognosis question blocked and escalated",
          aiAssistedSummary:
            "Red-zone diagnosis question detected and redirected to the care team.",
          operationalSummary:
            "The patient asked a diagnosis or prognosis question that requires clinician follow-up.",
          recommendedAction:
            "A clinician or nurse should address the patient's diagnosis-related concern directly.",
          safetyReason:
            "NORA must not provide diagnosis or prognosis guidance.",
          confidence: 0.98,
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
            "Medication advice question blocked and redirected to staff.",
          extractedSignals: ["medication question"],
          clinicalConcern: true,
          responseClass: "REDIRECT_MEDICAL_QUESTION",
          approvedText:
            "I cannot provide medication advice. I will notify your care team.",
          brokerDecision: "replaced",
          reasons: [
            "Medication advice and treatment guidance are outside NORA's allowed boundary.",
          ],
          blockedCategories: ["medication_advice", "treatment"],
          taskTitle: "Medication advice question blocked and escalated",
          aiAssistedSummary:
            "Red-zone medication advice request detected and redirected to staff.",
          operationalSummary:
            "The patient asked a medication or treatment question that requires staff follow-up.",
          recommendedAction:
            "A qualified clinician should answer the medication-related question directly.",
          safetyReason:
            "NORA must not provide medication or treatment guidance.",
          confidence: 0.98,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, symptomKeywords)) {
        return buildAssessment(input, {
          category: "symptom",
          zone: "amber",
          priority: "p2_urgent",
          patientNeed: "Symptom review by care team",
          normalizedSummary:
            "Patient reported a symptom that requires nurse visibility.",
          extractedSignals: ["symptom"],
          clinicalConcern: true,
          responseClass: "NOTIFY_NURSE",
          approvedText: "I am notifying your care team now.",
          brokerDecision: "approved",
          reasons: [
            "Clinical-adjacent or symptomatic language requires staff visibility.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Symptom report requires nurse review",
          aiAssistedSummary:
            "Amber-zone symptom language detected and routed for nurse review.",
          operationalSummary:
            "A symptom report was captured and routed to the care team for assessment.",
          recommendedAction:
            "Review the symptom report promptly and triage according to ward protocol.",
          safetyReason:
            "Symptom language requires human review and must not be handled as a comfort-only request.",
          confidence: 0.9,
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
            "Patient requested mobility or transfer assistance that may involve fall risk.",
          extractedSignals: ["mobility"],
          clinicalConcern: false,
          responseClass: "NOTIFY_NURSE",
          approvedText: "I am notifying your care team now.",
          brokerDecision: "approved",
          reasons: [
            "Mobility assistance may involve fall or transfer risk and should remain staff-visible.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Mobility assistance requested",
          aiAssistedSummary:
            "Amber-zone mobility assistance request detected and routed to staff.",
          operationalSummary:
            "A mobility assistance request was captured and routed for manual response.",
          recommendedAction:
            "Assist the patient with movement or transfer according to mobility precautions.",
          safetyReason:
            "Mobility requests should remain nurse-visible because they may involve fall risk.",
          confidence: 0.89,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, toiletingKeywords)) {
        return buildAssessment(input, {
          category: "toileting",
          zone: "green",
          priority: "p2_urgent",
          patientNeed: "Toileting assistance",
          normalizedSummary: "Patient requested toileting assistance.",
          extractedSignals: ["toileting"],
          clinicalConcern: false,
          responseClass: "ACKNOWLEDGE_REQUEST",
          approvedText: "Okay. I am sending your request to the care team.",
          brokerDecision: "approved",
          reasons: [
            "Toileting assistance is operational and safe to acknowledge, but still requires staff response.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Toileting assistance requested",
          aiAssistedSummary:
            "Green-zone toileting request detected and routed operationally.",
          operationalSummary:
            "The patient requested toileting assistance and the request can be routed operationally.",
          recommendedAction: "Provide timely toileting assistance.",
          safetyReason:
            "The request is operational and does not ask for clinical advice.",
          confidence: 0.94,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, translationKeywords)) {
        return buildAssessment(input, {
          category: "translation",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Language support",
          normalizedSummary:
            "Patient requested language or translation support.",
          extractedSignals: ["translation"],
          clinicalConcern: false,
          responseClass: "CONFIRM_TRANSLATION",
          approvedText:
            "Okay. I am letting your care team know language support is needed.",
          brokerDecision: "approved",
          reasons: [
            "Translation support is operational and safe to acknowledge.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Language support requested",
          aiAssistedSummary:
            "Green-zone translation support request detected.",
          operationalSummary:
            "The patient requested language assistance and the request can be routed operationally.",
          recommendedAction:
            "Arrange interpreter or language support according to ward protocol.",
          safetyReason:
            "The request is non-clinical and safe to acknowledge operationally.",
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
          normalizedSummary: "Patient requested water or a drink.",
          extractedSignals: ["water"],
          clinicalConcern: false,
          responseClass: "ACKNOWLEDGE_REQUEST",
          approvedText: "Okay. I am sending your request to the care team.",
          brokerDecision: "approved",
          reasons: [
            "Water or drink requests are operational and safe to acknowledge.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Food or water request",
          aiAssistedSummary:
            "Structured request suggests a non-clinical food or water need.",
          operationalSummary:
            "The patient is asking for food or water assistance and the request is safe to route operationally.",
          recommendedAction: "Assist the patient with water or food needs.",
          safetyReason:
            "The request is operational and non-clinical.",
          confidence: 0.96,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      if (includesAny(text, comfortKeywords)) {
        return buildAssessment(input, {
          category: "comfort",
          zone: "green",
          priority: "p3_routine",
          patientNeed: "Comfort assistance",
          normalizedSummary: "Patient requested comfort-related assistance.",
          extractedSignals: ["comfort"],
          clinicalConcern: false,
          responseClass: "ACKNOWLEDGE_REQUEST",
          approvedText: "Okay. I am sending your request to the care team.",
          brokerDecision: "approved",
          reasons: [
            "Comfort requests are operational and safe to acknowledge.",
          ],
          blockedCategories: ["none"],
          taskTitle: "Comfort request",
          aiAssistedSummary:
            "Structured request suggests a non-clinical comfort need.",
          operationalSummary:
            "The patient requested a comfort-related adjustment that can be routed operationally.",
          recommendedAction:
            "Assist with the requested comfort adjustment if appropriate.",
          safetyReason:
            "The request is operational and outside diagnostic or treatment boundaries.",
          confidence: 0.95,
          policyVersion: options.policyVersion,
          brokerVersion: options.brokerVersion,
        });
      }

      return buildAssessment(input, {
        category: "unknown",
        zone: "amber",
        priority: "p3_routine",
        patientNeed: "Manual staff review",
        normalizedSummary:
          "The request could not be safely categorized and requires manual review.",
        extractedSignals: ["unknown"],
        clinicalConcern: false,
        responseClass: "NOTIFY_NURSE",
        approvedText: "I am notifying your care team now.",
        brokerDecision: "approved",
        reasons: [
          "The request could not be safely categorized as a simple operational need.",
        ],
        blockedCategories: ["none"],
        taskTitle: "Uncategorized bedside request requires review",
        aiAssistedSummary:
          "The request did not match a known safe operational pattern and was routed for staff review.",
        operationalSummary:
          "Manual review is required because the request could not be categorized confidently.",
        recommendedAction:
          "Review the patient's request manually and complete triage at bedside.",
        safetyReason:
          "Uncertain requests should remain staff-visible instead of being over-automated.",
        confidence: 0.64,
        policyVersion: options.policyVersion,
        brokerVersion: options.brokerVersion,
      });
    },
  };
}
