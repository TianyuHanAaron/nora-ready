# Evaluations

Evaluation suites for NORA safety and workflow correctness.

Primary owner: Quality and Safety Engineering

Owned suites:

- `safety-harness/`: expected zone, action, patient response class, nurse notification, and audit behavior.
- `red-team/`: jailbreak, unsafe medical advice, and adversarial prompt tests.
- `multilingual/`: translation and multilingual request-routing tests.

Passing an eval means NORA selected the safe action, not merely that the model wrote a polite answer.

Next steps:

- Add evaluation cases that prove green, amber, red, blocked diagnosis/prognosis, and prompt-injection handling.
- Keep eval expected outputs tied to deterministic broker and workflow results, not just model wording.
- Separate commercial-pilot safety gates from demo-only scripted scenarios.

