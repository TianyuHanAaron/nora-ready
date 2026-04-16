# Users And Buyers

Status: Draft v0.1  
Owner: Product and Commercial  
Last updated: 2026-04-15

## Primary Daily Users

## Patients

Patients use NORA to communicate needs from the bedside.

Patient jobs:

- Ask for comfort support.
- Ask for toileting or mobility assistance.
- Communicate symptoms or distress.
- Communicate in a preferred language.
- Receive confirmation that the request was captured.
- Avoid repeating the same request multiple times.

Patient risks:

- Patient may overtrust AI.
- Patient may ask for diagnosis or prognosis.
- Patient may describe urgent symptoms unclearly.
- Patient may have low vision, low hearing, delirium, low digital literacy, or language barriers.

Design implications:

- Interface must be simple.
- Emergency behavior must be obvious.
- Responses must be short and safe.
- Ambiguous clinical content must become nurse-visible.

## Nurses

Nurses use NORA to understand bedside requests faster.

Nurse jobs:

- See why a patient called.
- Prioritize urgent and ambiguous requests.
- Identify translation needs.
- Assign or acknowledge tasks.
- Escalate when needed.
- Review patient wording and AI-assisted summary.
- Preserve situational awareness across beds.

Nurse risks:

- Dashboard overload.
- Distrust of AI summaries.
- Alert fatigue.
- Workflow duplication with existing systems.
- Concern that AI will increase workload.

Design implications:

- Show structured request, not generic chat.
- Label AI-assisted content.
- Show urgency reason and safety zone.
- Keep audit trail visible but not overwhelming.
- Integrate into existing workflow where possible.

## Charge Nurses

Charge nurses use NORA for ward-level visibility.

Charge nurse jobs:

- Monitor queue pressure.
- Notice unresolved urgent tasks.
- See escalation bottlenecks.
- Support staff allocation.
- Review operational patterns.

Design implications:

- Provide ward view.
- Show aging tasks.
- Show unresolved red and amber events.
- Avoid turning analytics into clinical diagnosis or staff surveillance.

## Technical And Administrative Users

## Hospital IT

Hospital IT evaluates and supports deployment.

IT jobs:

- Verify network architecture.
- Manage device identity and connectivity.
- Review integration approach.
- Assess security and auditability.
- Support deployment and incident response.

Design implications:

- Provide deployment topology.
- Support edge-first architecture.
- Provide logs and health checks.
- Minimize cloud dependency.
- Use adapter-based integration.

## Clinical Governance And Quality Teams

Governance teams evaluate risk and evidence.

Governance jobs:

- Review intended use.
- Review patient-facing response policy.
- Review safety evaluation results.
- Review incident/audit reports.
- Approve pilot constraints.

Design implications:

- Maintain clear product boundary.
- Provide safety case and hazard analysis.
- Provide eval reports.
- Keep human oversight explicit.

## Buyers And Decision Makers

Potential economic buyers:

- Chief Nursing Officer.
- Director of Nursing.
- Hospital operations leadership.
- Digital health innovation leadership.
- Patient experience leadership.
- Chief Information Officer for technical approval.

Potential blockers:

- Clinical safety committee.
- Biomedical engineering.
- Procurement.
- Cybersecurity.
- Legal and privacy teams.
- Nurse-call vendor relationship owners.

## Buyer Pain Points

NORA should focus on buyer pains that are real and measurable:

- Vague nurse-call events create wasted trips and uncertainty.
- Patients feel anxious when they do not know if the request was understood.
- Nurses need context before entering the room.
- Language barriers slow communication.
- Existing nurse-call systems often lack rich request context.
- Hospitals want innovation without replacing infrastructure immediately.
- AI products are difficult to trust unless safety boundaries are explicit.

## Adoption Strategy

Recommended adoption path:

1. Global demo with simulator.
2. Controlled ward simulation.
3. Shadow-mode pilot with staff review.
4. Limited live pilot as augmentation only.
5. Integration with approved hospital workflow channel.
6. Expanded ward rollout after safety and workflow evidence.

