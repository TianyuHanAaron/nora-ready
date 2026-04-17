# Project Overview Map

This folder contains the main NORA architecture overview:

- `nora-project-architecture.drawio`

## What This Map Shows

This is the "big picture" map of the whole NORA project. It is meant to answer one simple question:

How does the product move from a patient request at the bedside to a safe, trackable action for staff?

The map does not try to show every file or every technical detail. Instead, it groups the system into a few large blocks so someone can understand the overall shape of the product quickly.

## How To Read It

Read the map from left to right and then downward.

- The left side shows the people and environment around NORA.
- The middle shows the product surfaces and runtime services.
- The right side shows data storage and deployment infrastructure.
- The lower section shows shared packages, governance, evidence, and commercial material that support the runtime system.

## What Each Block Means

- `External Actors & Environment`
  This is the real-world setting around NORA: patients, ward staff, administrators, and the existing hospital environment.

- `Product Surfaces & Device Runtime`
  These are the parts people directly touch or see. This includes the bedside interface, the nurse dashboard, the admin console, and the device runtime that would later power the physical bedside unit.

- `Runtime Services`
  These are the main "working parts" of the software. They receive requests, classify them safely, manage request state, and send structured events to other parts of the system.

- `Data & Infra`
  This is where NORA stores information and how the system is deployed and configured.

- `Shared Packages`
  These are reusable rules and definitions that keep all parts of the system aligned. They make sure the bedside surface, services, and device runtime all speak the same language.

- `Governance, Evidence & Commercial`
  This is the documentation and proof layer. It includes safety documents, evaluation results, demo material, and commercial positioning assets.

## The Most Important Idea In This Map

The most important message is that NORA is not designed as a free-speaking bedside chatbot.

Instead, the system works like this:

1. A patient makes a request.
2. NORA understands the request.
3. NORA applies safety and workflow rules.
4. NORA stores the result and routes it to staff systems.
5. NORA gives the patient only an approved status response.

That is the core design principle behind the whole project.

## Why This Matters

This overview helps technical and non-technical teammates stay aligned on what NORA really is:

- a structured bedside request-and-status system
- a safety-gated workflow product
- a product that uses AI internally, but does not let raw AI output directly control what patients see

If someone wants more detail, they should open the specific block folder for the area they care about.
