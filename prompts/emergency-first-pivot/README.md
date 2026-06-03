# Emergency-First Pivot Prompt Pack

This folder contains a step-by-step prompt pack for the next major NORA change:

- make the nurse dashboard primarily an emergency-flagging surface
- stop emphasizing green and amber classifications in the UI
- hide categories and recommended actions by default behind a toggle
- review deterministic medical-risk taxonomy with a real clinical expert
- make bedside responses faster by prioritizing emergency detection over deep enrichment

These are written as "skills-style" execution prompts so they can be used one at a time in later sessions.

## Recommended order

1. [01-freeze-product-direction.md](./01-freeze-product-direction.md)
2. [02-lean-nurse-dashboard-default.md](./02-lean-nurse-dashboard-default.md)
3. [03-hide-ai-details-toggle.md](./03-hide-ai-details-toggle.md)
4. [04-emergency-flag-contract.md](./04-emergency-flag-contract.md)
5. [05-clinical-taxonomy-review.md](./05-clinical-taxonomy-review.md)
6. [06-bedside-fast-path.md](./06-bedside-fast-path.md)
7. [07-rollout-shadow-and-cleanup.md](./07-rollout-shadow-and-cleanup.md)

## Operating rule

Do not start by rewriting the full classifier.

First lock:

- product behavior
- UI defaults
- the emergency-only flag contract
- the clinical review process

Only then change deeper safety logic.
