# Shared Packages Map

This folder contains:

- `shared-packages.drawio`

## What This Map Shows

This map explains the reusable packages that keep the whole NORA system consistent.

These packages are not full applications by themselves. They are shared building blocks used by the apps, services, and device runtime.

## The Main Shared Packages

- `packages/contracts`
  This defines the common event shapes and schemas. It helps all parts of the system agree on what a request, task, or announcement looks like.

- `packages/message-catalog`
  This defines the approved patient-facing wording. It is how NORA makes sure the bedside output stays bounded and controlled.

- `packages/safety-policy`
  This holds product-boundary safety constraints for bedside output.

- `packages/clinical-rules`
  This holds deterministic escalation logic and other rule-driven safety behavior.

- `packages/ui`
  This contains shared user-interface building blocks used by the main product surfaces.

## Why Shared Packages Matter

Without shared packages, every part of the system could drift apart.

For example:

- the bedside UI might use one wording model
- the workflow service might use another
- the bridge might expect a different event shape

That would make the system fragile and hard to trust.

Shared packages reduce that risk by giving the system one common source of truth for:

- data structure
- wording rules
- safety constraints
- reusable UI pieces

## Plain-Language Summary

This map shows the common rulebook and toolkit that the rest of NORA depends on to stay aligned.
