# Clinical Rules

Deterministic escalation and safety-classification rule notes.

Current shape:

- This folder is documentation-only.
- Runtime clinical safety decisions currently live in the edge AI safety service and workflow state machine.
- Promote code into this package only when deterministic rules need to be shared by multiple TypeScript runtimes.

Scope:

- Emergency symptom red flags.
- Self-harm or abuse disclosure escalation.
- Medication advice hard stop.
- Diagnosis/prognosis hard stop.
- Ambiguous symptom amber routing.

Rules support routing and communication safety. They do not diagnose or recommend treatment.
