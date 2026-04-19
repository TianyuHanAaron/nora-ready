# Runtime And Data Flow Map

This folder contains:

- `runtime-and-data-flow.drawio`

## What This Map Shows

This is the main software-path diagram for the current NORA prototype.

It shows how bedside input moves through:

- API ingestion
- workflow state handling
- edge AI safety
- shared contracts and policy packages
- persistence and audit
- nurse, admin, and bridge outputs

## How To Read It

Read the diagram from left to right:

1. bedside input enters through the product surface
2. API and workflow own the request lifecycle
3. safety and shared packages constrain classification and output
4. persistence, audit, and downstream surfaces receive the broker-governed result

## Main Takeaway

NORA uses AI for understanding, but deterministic policy, approved wording, and workflow control still govern what the patient and staff actually see.
