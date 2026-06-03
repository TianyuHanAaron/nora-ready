# Skill Prompt 06: Bedside Fast Path

## Use this prompt when

The product has decided that bedside speed is more important than deep immediate categorization.

## Goal

Make bedside responses faster by prioritizing emergency detection and bounded acknowledgment over full enrichment.

## Strategy

Split the path into fast lanes and slow lanes.

### Fast lane A

Explicit emergency intent:

- emergency button
- long-press emergency

These should remain immediate and local-first.

### Fast lane B

Emergency semantic check:

- detect only whether the request should be flagged as emergency
- do not wait for the full deep taxonomy before acknowledging

### Slow lane

Taxonomy enrichment:

- category
- recommendation
- secondary safety metadata

This can happen after the immediate bedside acknowledgment or in parallel if architecture allows.

## Files likely involved

- `apps/bedside-ui/components/bedside-experience.tsx`
- `apps/bedside-ui/app/api/requests/route.ts`
- `apps/bedside-ui/lib/bedside-machine.ts`
- `services/workflow/src/http-safety-client.ts`
- `services/edge-ai-safety/src/nora_edge_ai_safety/pipeline.py`
- `services/edge-ai-safety/src/nora_edge_ai_safety/phrasefree_local_runners.py`

## Desired product outcome

For bedside:

- emergency button feels immediate
- ordinary request gets fast acknowledgment
- emergency-risk requests are flagged fast
- full enrichment is not on the critical path unless necessary

## Metrics to measure

- bedside request acknowledgment latency
- emergency button latency
- emergency semantic detection latency
- degraded fallback rate
- request timeout rate

## Deliverables

- a measured fast-path design
- implementation of the first reduced-latency path
- before/after latency numbers

## Do not do

- do not remove safety floors
- do not weaken emergency escalation guarantees
- do not make bedside depend on asynchronous enrichment for emergency output

## Exit criteria

The bedside UI becomes noticeably faster, and emergency detection remains safer than the current full-depth synchronous path.
