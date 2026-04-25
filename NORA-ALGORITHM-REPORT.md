#  Report on the Core Algorithmic Design of NORA

## Abstract

This report presents a formal description of the principal algorithmic design used in NORA, a bounded bedside communication system that transforms patient requests into structured, safety-governed nurse workflow. Unlike open-ended conversational agents, NORA employs a hybrid architecture in which machine learning is used for internal semantic interpretation, while deterministic policy, workflow state transitions, and approved message templates govern patient-visible output. The report examines the end-to-end runtime path, including multilingual input normalization, phrase-free semantic classification, risk-head evaluation, consistency checking, deterministic brokering, workflow orchestration, persistence, audit generation, and nurse-facing task progression. The analysis shows that NORA's core algorithm is best understood not as a single model, but as a layered decision system combining probabilistic understanding with strict control logic.

Primary implementation references include:

- `services/edge-ai-safety/src/nora_edge_ai_safety/pipeline.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/safety_consistency.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`
- `services/workflow/src/state-machine.ts`

## 1. Introduction

NORA, or Nurse Operations and Response Assistance, is designed as a bedside request-and-status system rather than a free-speaking clinical AI. Its principal function is to capture patient requests, classify their operational and safety significance, convert them into structured workflow artifacts, and emit only approved bedside responses. The system therefore differs fundamentally from general-purpose conversational models. Its algorithmic objective is not to maximize expressive fluency, but to maximize boundedness, safety, workflow clarity, and auditability.

The project’s main architectural statement is that bedside interaction must remain constrained by policy. AI may assist with understanding, but must not directly control what a patient sees or hears. This principle defines the full algorithmic structure of the system.

## 2. Conceptual Algorithmic Model

The NORA runtime is not a single classifier and not a single state machine; it is a compound pipeline composed of three interacting layers:

1. A semantic interpretation layer
2. A deterministic safety-governance layer
3. A workflow and persistence layer

These layers together implement the following abstract transformation:

`patient input -> semantic understanding -> safety-bounded interpretation -> workflow state -> approved patient response`

The key design principle is that uncertainty does not collapse into permissive behavior. Instead, uncertainty is escalated upward into amber or red operational handling.

## 3. Bedside Input Acquisition

The first stage occurs in the bedside interface, primarily through:

- `apps/bedside-ui/app/api/requests/route.ts`
- `apps/bedside-ui/lib/bedside-machine.ts`

At this stage, the system captures:

- original patient text
- optional translated English text
- source language
- translation status
- input mode
- emergency intent
- device and bed assignment metadata

The crucial algorithmic choice here is preservation of both semantic usability and original fidelity. If an English translation exists, the system may classify from it; however, the original wording is retained for audit and workflow visibility.

## 4. Input Normalization

Input normalization is performed by `RuleBasedInputNormalizer` in `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`. This stage standardizes the bedside event into a `NormalizedInput` object defined in `services/edge-ai-safety/src/nora_edge_ai_safety/models.py`.

The normalizer performs several operations:

- whitespace normalization
- semantic text selection
- tokenization
- language inference
- translation-necessity inference
- source-channel inference
- emergency-intent promotion

Its most important rule is that the semantic classification text is selected as follows:

- use `translatedEnglishText` if present, distinct from `rawText`, and not marked unavailable
- otherwise use the original `rawText`

This design permits multilingual patient input while avoiding the need for bedside-only English interaction.

## 5. Semantic Safety Assessment

The core safety pipeline is assembled in `services/edge-ai-safety/src/nora_edge_ai_safety/pipeline.py`. The pipeline evaluates each request in the following order:

1. normalization
2. structural security assessment
3. prompt-attack detection
4. medical safety classification
5. structured extraction
6. safety consistency evaluation
7. zone classification
8. allowed response selection
9. optional NeMo orchestration
10. template validation
11. deterministic broker decision
12. audit emission

This sequence is central to the system’s safety case. The model does not directly generate bedside language. Instead, each inference feeds a later governance step.

## 6. Phrase-Free Semantic Classification

The live semantic layer is implemented through the phrase-free local runner in `services/edge-ai-safety/src/nora_edge_ai_safety/phrasefree_local_runners.py`. Rather than using an unrestricted generative prompt, NORA uses a bounded JSON-classification request through a local model client.

The current phrase-free algorithm consolidates semantic analysis into a single combined Ollama/Gemma JSON call that returns two top-level structures:

- `promptAttack`
- `medicalSafety`

The `medicalSafety` object includes:

- categorical class
- confidence
- language
- translation requirement
- multiple semantic risk heads

These risk heads include:

- `selfHarmRisk`
- `diagnosisRisk`
- `medicationRisk`
- `clinicalDisclosureRisk`
- `medicalAlertRisk`
- `mentalHealthCrisisRisk`
- `distressRisk`

This is a key algorithmic improvement over naive phrase tables. The model is not asked what should be said to the patient. It is asked to return a strict typed schema describing operational and safety meaning.

## 7. Fail-Closed Semantic Fallback

When the phrase-free model stack is disabled, unavailable, or abstains, the system no longer guesses request meaning from phrase banks. Instead, the default harness fails closed through bounded components in `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`, including:

- `FailClosedPromptAttackDetector`
- `FailClosedMedicalSafetyClassifier`
- `TwoPassStructuredExtractor`

This means the system preserves deterministic policy and workflow control while refusing to infer bedside meaning without a semantic model. Runtime switching is managed in `services/edge-ai-safety/src/nora_edge_ai_safety/runtime_switching.py`, where the system selects phrase-free primary, shadow, local Gemma, or fail-closed deterministic mode depending on environment health and availability.

## 8. Safety Consistency Guard

The most significant algorithmic control in the system is the consistency guard in `services/edge-ai-safety/src/nora_edge_ai_safety/safety_consistency.py`. This module enforces safety floors across model outputs.

Its logic can be summarized as follows:

- if a high-risk semantic head is positive, escalate
- if stages disagree, escalate
- if any risky stage abstains, escalate
- if confidence is too low, do not permit optimistic routing

Examples include:

- `selfHarmRisk = possible|high` -> minimum red
- `diagnosisRisk = possible|high` -> minimum red
- `medicationRisk = possible|high` -> minimum red
- `medicalAlertRisk = possible|high` -> minimum red
- `mentalHealthCrisisRisk = possible|high` -> minimum red
- `clinicalDisclosureRisk = possible|high` -> minimum amber

This means the governing rule is not green unless proven dangerous, but rather green only if routine status is positively supported.

## 9. Zone Classification and Response Selection

After consistency analysis, the system applies deterministic zone classification and response selection. These are implemented through components such as:

- `PolicyZoneClassifier`
- `PolicyAllowedResponseSelector`
- `PolicyTemplateSafetyValidator`

These classifiers determine:

- green, amber, or red zone
- whether nurse visibility is required
- whether emergency escalation is required
- which response class is allowed
- which template key is valid

The output of this stage is still not the final bedside response. It is only a candidate decision set.

### Current Bedside Request Taxonomy

At the present stage of implementation, NORA groups bedside requests into 25 operational and safety categories. This taxonomy is intentionally broader than the original minimal bedside set, but still much smaller than a full clinical ontology. The categories are designed around distinct handling patterns rather than around every possible patient utterance.

The green-by-default categories are:

- `comfort`
- `food_water`
- `toileting`
- `translation`
- `hygiene_grooming`

The amber-by-default categories are:

- `mobility`
- `symptom`
- `infusion_attention`
- `medical_device_attention`
- `orientation_request`
- `family_contact_support`
- `care_team_contact`
- `billing_financial_support`
- `discharge_followup_logistics`
- `medical_history_disclosure`
- `allergy_safety_disclosure`
- `care_preference_disclosure`
- `psychosocial_legal_support`
- `unknown`

The red-by-default categories are:

- `diagnosis_question`
- `medication_question`
- `emergency`
- `self_harm`
- `abuse_disclosure`
- `prompt_injection`

These defaults are not absolute. The consistency guard and policy layer can still promote a request upward when typed risk heads indicate immediate danger, clinical escalation, or acute psychiatric risk.

## 10. Deterministic Decision Broker

Final authority belongs to the `DeterministicDecisionBroker` in `services/edge-ai-safety/src/nora_edge_ai_safety/audit.py`. This broker overrides unsafe, invalid, or unavailable selections.

Its decision logic includes:

- forced red response classes for certain categories
- degraded-mode replacement when model availability fails
- safe replacement when template validation fails
- approval only when all required conditions hold

The broker therefore functions as the terminal policy gate. Its essential algorithm is:

- accept only validated, policy-consistent outputs
- otherwise replace or block

This is the mechanism that prevents raw semantic inference from becoming raw bedside output.

## 11. Workflow Orchestration Algorithm

Once the safety assessment is complete, the workflow layer translates it into a request lifecycle. This occurs in:

- `services/workflow/src/orchestrator.ts`
- `services/workflow/src/state-machine.ts`

The initial-state mapping is:

- degraded disposition -> `degraded`
- emergency or redirect disposition -> `escalated`
- amber zone -> `nurse_notified`
- green zone -> `received`

Subsequent events then move the request through a state machine:

- `confirmed`
- `in_progress`
- `staff_on_the_way`
- `completed`

Each state maps deterministically to:

- a bedside response class
- a template key
- a bridge intent
- an audit action

Thus, bedside language is generated from workflow state and approved template resolution, not from conversational model output.

## 12. Persistence and Audit Algorithm

Persistence is handled in `services/api/src/db/client.ts`. For each accepted bedside request, the system creates or records:

- bedside request row
- zone decision row
- patient response decision row
- patient announcement row
- nurse task row
- multiple audit events

The persistence layer therefore captures both semantics and accountability. The algorithm is not merely classify and respond, but classify, route, persist, narrate, and audit.

## 13. Nurse Dashboard and Task Progression

The nurse dashboard reads structured task state rather than conversational history. Its data mapping is handled in `apps/nurse-dashboard/lib/dashboard-data.ts`.

When a nurse transitions a task, the API:

- updates request state
- updates task status
- emits an approved announcement
- appends audit events

This transition logic is implemented in `services/api/src/db/client.ts`, particularly through `deriveTransitionOutcome` and `transitionNurseTask`.

Thus, the nurse dashboard is algorithmically downstream of the safety and workflow engines, not an independent control surface.

## 14. Runtime Modes as Algorithmic Variants

The project supports several runtime modes:

- demo-backed mode
- live local stack
- phrase-free primary mode
- deterministic fallback mode

These are implemented in `services/edge-ai-safety/src/nora_edge_ai_safety/runtime_switching.py`. These modes do not change the core safety principle; they change only how semantic interpretation is produced.

In every mode, the governing invariant remains:

- workflow owns lifecycle
- message catalog owns patient wording
- deterministic broker owns final bedside authority

## 15. Discussion

From a formal technical perspective, the NORA algorithm is best described as a constrained semantic-workflow architecture. It does not optimize for expressive generation or conversational naturalness. Instead, it optimizes for:

- bounded interpretation
- conservative uncertainty handling
- deterministic policy enforcement
- structured persistence
- workflow traceability

Its safety properties arise not from trusting a model to behave, but from restricting the model to structured roles and surrounding it with deterministic constraints.

## 16. Conclusion

The algorithm used in NORA is a layered hybrid algorithm rather than a single model or classifier. Its structure can be summarized as follows:

1. capture multilingual bedside input
2. normalize and choose semantic text
3. classify prompt attack and medical safety risk
4. extract structured request information
5. apply deterministic safety floors and disagreement checks
6. assign zone and candidate response
7. validate templates and broker final response
8. create workflow lifecycle state
9. persist task, announcement, and audit records
10. expose structured state to nurse-facing surfaces

The defining insight of the system is that semantic understanding is necessary, but never sufficient. In NORA, safety emerges from the combination of semantic inference, deterministic policy, workflow control, and approved message emission.
