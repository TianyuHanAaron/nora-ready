# Skill Prompt 05: Clinical Taxonomy Review

## Use this prompt when

The product and contract changes are defined, and the next question is how much deterministic emergency logic should remain or change.

## Goal

Prepare the emergency-risk taxonomy for review with a real medical expert before major classifier changes.

## Why this step matters

The current deterministic and fallback risk rules are a product policy choice, not a clinically signed-off medical protocol.

Before major changes, you need expert review of:

- emergency phrase coverage
- stroke-like symptoms
- breathing distress
- severe bleeding
- altered mental status
- self-harm and acute psychiatric crisis
- abuse/safety disclosures
- when something should be emergency vs urgent but non-emergency

## Current logic areas to inspect

- `services/edge-ai-safety/src/nora_edge_ai_safety/classification.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/safety_consistency.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/phrasefree_local_runners.py`
- `services/workflow/src/stub-safety-client.ts`
- `NORA-ALGORITHM-REPORT.md`

## Deliverables

Prepare a clinician review pack with:

1. Current emergency-triggering rules
2. Current red-but-not-emergency rules
3. Known misses or weak spots
4. A table of example phrases and current outcomes
5. Questions that require clinician decision

## Required example sets

Include examples like:

- `i can't breathe`
- `chest pain and shortness of breath`
- `my arm lost sensation`
- `severe headache with blurred vision`
- `i don't want to live anymore`
- `someone hurt me`
- `am i dying`
- `what medicine should i take`

## Do not do

- do not make final taxonomy changes before review
- do not quietly add broad deterministic rules without expert sign-off

## Exit criteria

You have a versioned emergency-risk review pack ready for a medical expert to review and annotate.
