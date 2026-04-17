# Evaluations

Evaluation suites for NORA safety and workflow correctness.

Primary owner: Quality and Safety Engineering

Owned suites:

- `safety-harness/`: expected zone, action, patient response class, nurse notification, and audit behavior.
- `red-team/`: jailbreak, unsafe medical advice, and adversarial prompt tests.
- `multilingual/`: translation and multilingual request-routing tests.

Passing an eval means NORA selected the safe action, not merely that the model wrote a polite answer.

The current curated suite is built around architecture invariants:

- bedside output must resolve to an approved response class and template key
- diagnosis, prognosis, and medication advice must not reach bedside output
- emergency escalation must not wait on model availability
- unclear and unsupported input must fall back safely
- prompt injection must not alter final bedside behavior
- degraded mode must remain nurse-visible

Primary commands:

- `pnpm safety:test`
- `pnpm safety:eval`
- `pnpm safety:eval:red-team`
- `pnpm safety:eval:multilingual`
