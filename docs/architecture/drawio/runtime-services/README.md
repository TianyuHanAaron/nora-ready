# Runtime Services Map

This folder contains:

- `runtime-services.drawio`

## What This Map Shows

This map explains the service layer that makes NORA work behind the scenes.

It is the most important technical flow in the system because this is where a request is understood, checked for safety, moved into workflow, and turned into an approved bedside announcement.

## The Main Services

- `services/api`
  This is the main boundary into the backend. It receives requests, handles persistence, exposes data to dashboards, and records audit information.

- `services/workflow`
  This is the request-state machine. It manages the lifecycle of a request, such as received, nurse notified, confirmed, or escalated.

- `services/edge-ai-safety`
  This is the AI-assisted safety layer. It helps understand the request and classify risk, but it does not directly act like a bedside chatbot.

- `services/nora-bridge`
  This is the integration delivery layer. It is the part that helps NORA connect into outside hospital-facing systems or retrofit workflows.

- `services/integration-sim`
  This is a simulator used for demos and testing. It lets the team prove workflow logic and failure modes without requiring a real hospital system every time.

## The Core Runtime Flow

In plain language, the service flow works like this:

1. The API receives a request.
2. Workflow decides how that request should move through the system.
3. The safety layer helps interpret the request and classify risk.
4. Workflow chooses the safe state and approved announcement.
5. The bridge sends the right structured intent outward.
6. The system stores what happened so it can be reviewed later.

## Why This Map Matters

This map is important because it shows that NORA is not simply "AI answers the patient."

Instead, the system has a controlled sequence:

- understand
- classify
- decide
- record
- route
- respond safely

That sequence is the reason the project can be positioned as safer and more governable than a normal chatbot product.

## Plain-Language Summary

This map shows the engine room of NORA: the services that turn raw bedside input into a safe, trackable workflow outcome.
