# NORA Project Plan

## Project Name
NORA: Nurse Operations and Response Assistance

## 1. Vision
NORA is an AI-powered bedside calling system for hospitals and healthcare facilities. It replaces the traditional "press and wait" nurse call flow with a smarter experience that can:

- understand what the patient needs,
- translate across languages,
- identify urgent cases faster,
- reassure the patient that help is coming,
- reduce low-value interruptions for nurses, and
- create a clear record of requests and responses.

## 2. Problem Statement
Traditional nurse call buttons are inefficient because they do not explain why the patient is calling. Patients often wait in uncertainty, while nurses are overloaded by a queue of calls with no context or prioritization.

This creates three main problems:

- patients feel anxious because they do not know if their request has been received,
- nurses receive too many undifferentiated requests, and
- genuinely urgent cases can be hidden among routine requests.

## 3. Product Concept
NORA should have a very simple patient-facing interface with two primary actions:

- `General Mode`: the patient speaks or types to an AI assistant for non-emergency help such as hospital schedule questions, translation, comfort requests, basic orientation, non-diagnostic health questions, and supportive mental-health check-ins.
- `Emergency Mode`: the patient presses an emergency button and immediately alerts staff, then describes symptoms or the situation so NORA can summarize and relay context to nurses.

## 4. Safety Principles
This project should be built around safety from day one.

- Emergency alerts must never depend on the LLM finishing successfully.
- NORA should not diagnose, prescribe, or replace clinicians.
- Mental-health support should be supportive and screening-oriented, not a substitute for licensed therapy.
- Any sign of self-harm, suicide risk, severe confusion, chest pain, breathing difficulty, stroke symptoms, falls, or loss of consciousness should trigger immediate escalation.
- Every AI output shown to staff should be marked as AI-generated and reviewable.
- High-risk decisions should use rules plus AI, not AI alone.

## 5. Best MVP Direction
Do not start with custom hardware.

The fastest MVP is:

- a bedside tablet or wall-mounted touchscreen,
- a big-button interface with microphone and speaker,
- a nurse dashboard for staff,
- backend AI orchestration,
- integration into existing nurse-call workflows where possible.

This lets you validate the workflow before investing in specialized medical hardware.

## 6. Core User Flows
### Patient Flow: General Mode
1. Patient taps `General Mode`.
2. Patient speaks in any language.
3. NORA converts speech to text, translates if needed, and classifies the request.
4. NORA either:
   - answers directly for safe, low-risk requests, or
   - creates a nurse task with a short summary and priority.
5. Patient sees a confirmation such as: "Your request has been received. A nurse has been notified."
6. Nurse sees the translated summary, urgency level, and recommended next step.

### Patient Flow: Emergency Mode
1. Patient taps `Emergency`.
2. Nurse alert is sent immediately.
3. Patient can describe symptoms by voice.
4. NORA summarizes symptoms, recent vitals, room number, language, and risk flags.
5. Nurse dashboard highlights this case at the top of the queue.
6. Patient hears or sees reassurance that help is on the way.

### Nurse Flow
1. Nurse opens dashboard or mobile alert.
2. Requests are ranked by urgency.
3. Each request shows:
   - room and patient identity,
   - translated patient statement,
   - urgency reason,
   - recent vitals if available,
   - recommended action,
   - response timer and ownership status.
4. Nurse accepts, resolves, escalates, or hands off the request.
5. System stores an audit log of what happened.

## 7. MVP Features
Focus the first version on the smallest set that proves value.

- Two-button patient interface: `General` and `Emergency`
- Voice input and text input
- Speech-to-text and text-to-speech
- Multilingual translation
- AI summary of patient request
- Rule-based emergency keyword detection
- Nurse dashboard with prioritized queue
- Patient confirmation message
- Request status tracking
- Audit log of request, summary, staff action, and timestamps
- Mental-health red-flag detection with human escalation

## 8. Features For Phase 2
These are strong next-step features after the MVP is safe and stable.

- integration with bed sensors and wearable vitals,
- integration with EHR and hospital systems,
- personalized patient context,
- nurse workload balancing,
- predictive staffing insights,
- family updates where policy allows,
- richer analytics for response times and care bottlenecks.

## 9. System Architecture
### Frontend
- Patient bedside app: tablet-friendly UI with large buttons, voice-first design, accessibility support, and offline-safe emergency action.
- Nurse dashboard: web or mobile interface for triage, queue management, and audit review.

### Backend Services
- Authentication and patient-session service
- Request intake service
- Speech-to-text and translation service
- LLM orchestration service
- Safety and escalation rules engine
- Notification and paging service
- Audit and reporting service

### Data and Integration Layer
- PostgreSQL for requests, tasks, users, and audit events
- Object storage for encrypted audio if policy allows
- FHIR or HL7 integration adapter for patient context and observations
- Device or nurse-call integration adapter

### AI Layer
- intent classification,
- translation,
- summarization,
- urgency suggestion,
- mental-health red-flag detection,
- safe response generation for low-risk general questions.

## 10. Critical Design Decision
The emergency path should be rule-first, not LLM-first.

Recommended design:

- button press immediately creates a high-priority alert,
- backend sends nurse notification instantly,
- LLM runs only as a second step to enrich the context,
- if AI fails, the alert still goes through.

This is the single most important design choice in the entire project.

## 11. AI Responsibilities
### What AI should do
- understand patient speech,
- translate between languages,
- summarize requests,
- suggest urgency,
- detect emotional distress or self-harm language,
- provide calm, basic, non-diagnostic reassurance,
- help nurses read a concise situation summary.

### What AI should not do
- diagnose disease,
- recommend medication changes,
- override emergency escalation,
- replace nurse judgment,
- act as a standalone therapist.

## 12. Mental Health Support Design
This feature is valuable, but it needs strong guardrails.

- Use AI to detect signs of depression, panic, confusion, delirium, or suicidal language.
- Route all high-risk mental-health content to humans immediately.
- Keep patient-facing mental-health responses supportive, short, and safety-oriented.
- For U.S. deployments, crisis workflows should align with the 988 Suicide & Crisis Lifeline for mental-health emergencies.
- Log all high-risk interactions for review under hospital policy.

## 13. Triage Logic
Use a hybrid approach instead of relying only on an LLM.

- Rules handle hard-stop events such as chest pain, breathing difficulty, severe bleeding, fall, suicidal statements, or no response.
- Vitals raise or lower urgency where integrated.
- LLM adds natural-language understanding and concise summaries.
- Nurses always keep the final decision-making authority.

Example priority levels:

- `P1 Critical`: immediate nurse or rapid response attention
- `P2 Urgent`: nurse should attend very soon
- `P3 Routine`: nurse task in normal queue
- `P4 Self-service`: answered safely by NORA with optional follow-up

## 14. Suggested Tech Stack
One practical stack for a first build:

- Frontend: Next.js or React for bedside UI and nurse dashboard
- Mobile option: React Native if nurses need a handheld app
- Backend: Node.js or Python service layer
- Database: PostgreSQL
- Realtime: WebSockets or Firebase-style realtime events
- AI providers:
  - speech-to-text,
  - translation,
  - LLM summarization and triage assistance,
  - optional sentiment or safety classifiers
- Integrations: FHIR APIs, paging systems, nurse-call adapters

## 15. Data Model
Main entities you should design early:

- `Patient`
- `Room`
- `Request`
- `RequestTranscript`
- `TriageDecision`
- `Alert`
- `NurseAction`
- `AuditEvent`
- `VitalSnapshot`
- `EscalationPolicy`

## 16. Security, Privacy, and Compliance Workstream
You should treat this as a core product track, not a final polish task.

- encrypt data in transit and at rest,
- limit access by role,
- store audit trails for all request and action events,
- define retention rules for transcripts and audio,
- review whether the product is handling protected health information,
- assess whether any claimed clinical functionality changes medical-device obligations in your target market,
- run model evaluations for bias, hallucination risk, and unsafe advice,
- create human-review policies for high-risk conversations.

## 17. Recommended Project Phases
### Phase 0: Discovery and Clinical Design
Duration: 2 to 3 weeks

- interview nurses, patients, and ward managers,
- document top 20 request types,
- map current nurse-call workflow,
- define escalation policies,
- define prohibited AI behaviors,
- confirm pilot ward and success metrics.

### Phase 1: Prototype
Duration: 4 to 6 weeks

- build patient interface,
- build basic dashboard,
- add voice input, translation, and summaries,
- create emergency alert flow,
- add simple task queue and confirmation states.

### Phase 2: Safe MVP Pilot
Duration: 6 to 8 weeks

- add authentication and patient-room mapping,
- connect to a real notification channel,
- add audit logging,
- add mental-health red-flag escalation,
- test with simulated urgent and non-urgent scenarios,
- run a limited ward pilot.

### Phase 3: Integration and Hardening
Duration: 8 to 12 weeks

- integrate vitals and EHR context,
- improve triage models,
- add analytics and reporting,
- strengthen privacy and compliance controls,
- run security review and failure-mode testing.

### Phase 4: Production Rollout
Duration: depends on hospital approval cycle

- expand to more wards,
- train staff,
- monitor response-time improvements,
- tune workflows based on nurse feedback,
- publish governance and incident procedures.

## 18. Team You Need
- Product lead
- Clinical lead or nurse champion
- Frontend engineer
- Backend engineer
- AI engineer
- Integration engineer
- Security and compliance advisor
- UX designer with accessibility experience

## 19. Success Metrics
Track these from the pilot:

- median nurse response time,
- time from emergency press to nurse acknowledgment,
- percentage of requests resolved without nurse interruption,
- nurse-reported workload reduction,
- patient satisfaction,
- translation accuracy,
- false negative rate on urgent events,
- false positive rate on emergency escalation,
- number of mental-health high-risk cases successfully escalated.

## 20. Biggest Risks
- Over-trusting the LLM in emergencies
- Unsafe medical or psychological advice
- Alert fatigue from poor prioritization
- Poor integration with existing hospital systems
- Privacy failures around transcripts and audio
- Bias or reduced quality for some languages or accents
- Staff resistance if the workflow adds friction

## 21. Recommended First 30 Days
If you want to start immediately, this is the best sequence.

1. Write a one-page product requirements document.
2. Define the exact boundary between `General` and `Emergency`.
3. List the top emergency triggers that must bypass AI.
4. Design the bedside UI wireframe.
5. Design the nurse dashboard queue.
6. Choose your first pilot environment: simulated ward, clinic, or hospital partner.
7. Build the request pipeline: voice -> transcript -> translation -> summary -> queue.
8. Build patient acknowledgment and nurse acknowledgment states.
9. Add audit logs before the pilot.
10. Run scenario testing with nurses before touching real patients.

## 22. Strong Recommendation
Position NORA first as an intelligent communication and triage assistant, not as an autonomous medical advisor.

That positioning is safer, easier to pilot, easier to get approved, and much more likely to succeed in a real hospital environment.

## 23. Suggested MVP Scope Statement
NORA MVP is a bedside AI communication assistant that captures patient requests in any language, classifies urgency, instantly escalates emergencies, reassures patients that help is coming, and provides nurses with a translated, prioritized request queue and full audit trail.

## 24. Official Reference Points
These are useful starting points for the governance side of the project:

- HHS on HIPAA Security Rule and healthcare cybersecurity: https://www.hhs.gov/hipaa/for-professionals/security/hipaa-security-rule-nprm/index.html
- FDA on device software functions and clinical decision support considerations: https://www.fda.gov/medical-devices/digital-health-center-excellence/device-software-functions-including-mobile-medical-applications
- NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
- HL7 FHIR overview for healthcare interoperability: https://fhir.hl7.org/fhir/overview-patient.html
- SAMHSA 988 crisis support reference: https://www.samhsa.gov/mental-health/988/key-messages

## 25. Assumption
This plan assumes you are starting from zero and aiming for a U.S.-style pilot workflow. If your target deployment is in Australia or another market, the privacy, clinical governance, and interoperability requirements should be adjusted for that jurisdiction before implementation.
