# NORA Investor Brief

## NORA In One Sentence

NORA is a bedside communication and nurse workflow system that turns ambiguous patient requests into structured, multilingual, safety-gated nurse tasks while keeping patient-facing behavior bounded and auditable.

## The Problem

Hospital bedside communication is often noisy, ambiguous, and operationally inefficient. Many patient requests arrive through a basic call button or fragmented verbal interaction, which forces nurses to spend time discovering what the patient actually needs before they can act.

This creates three persistent problems:

- routine needs and urgent needs can look similar at intake
- multilingual communication increases friction at exactly the moment clarity matters most
- nurse workflow begins with ambiguity instead of a structured next action

The result is avoidable operational noise, delayed task clarity, and a weaker bedside experience for both patients and staff.

## The Product

NORA treats the bedside as a bounded communication and workflow problem rather than an open-ended AI chat problem.

At the bedside, the system captures the patient's original wording, supports multilingual input, and produces only approved status-style responses. Behind that surface, NORA converts requests into structured nurse-visible tasks, routes higher-risk cases conservatively, and preserves existing emergency escalation paths.

The nurse-side surface then receives a clearer operational queue instead of vague room alerts.

## What Makes NORA Different

NORA combines four ideas in one workflow:

- multilingual bedside request capture
- structured conversion from bedside wording into nurse tasks
- bounded patient-facing responses instead of free-form bedside AI chat
- safety-gated AI with deterministic final control

This matters because most bedside AI concepts fail at the boundary. They either become too limited to be useful or too open-ended to be trusted. NORA is designed around that boundary from the start.

## System Boundary

NORA is not:

- an AI nurse
- a diagnosis or prognosis system
- a medication or treatment recommendation system
- a replacement for certified nurse-call infrastructure
- a replacement for emergency response systems

Human clinical authority remains primary. Emergency behavior must remain deterministic and visible even when the model-assisted path is uncertain or unavailable.

## Why This Can Win

The commercial wedge is operational, not conversational.

NORA does not need to solve all of bedside care. It only needs to solve a narrow but expensive problem well: turning messy bedside communication into safer, clearer workflow.

That creates value through:

- better nurse task clarity
- less low-signal interruption noise
- stronger multilingual usability
- bounded patient messaging that is easier to trust and audit

The architecture also supports a stronger deployment story because the model-assisted understanding layer is separated from the deterministic policy layer that governs what the patient actually sees.

## Current Proof

The current prototype already demonstrates:

- a bedside UI with bounded request/status behavior
- a nurse dashboard that reflects structured nurse-visible tasks
- multilingual bedside input with translation support
- a local AI understanding path backed by Gemma through Ollama
- deterministic fail-safe fallback when the model-assisted path is uncertain or unavailable
- emergency escalation that remains visible and under deterministic control

This is meaningful software proof. It shows the shape of the system, the safety boundary, and the workflow logic.

## What Remains Before Pilot

The current repository is a software prototype, not a production hospital deployment.

Important work remains before pilot readiness:

- repeatable live operation on the target machine without manual recovery steps
- tighter end-to-end integration across the API, workflow, dashboard, and edge safety services
- operational rehearsal under realistic local deployment conditions
- a bedside device path beyond software-only simulation
- production monitoring, access control, audit, and site-specific compliance work

Demo readiness, live local readiness, and pilot readiness should be treated as different stages.

## Near-Term Milestones

The next credible milestones are:

1. prove stable live local operation on the target stack
2. validate a realistic nurse workflow and escalation path end to end
3. harden the bedside-to-dashboard path for repeatable deployment
4. complete the remaining integration and device work needed for pilot planning

## Bottom Line

NORA's opportunity is not to replace clinical judgment. Its opportunity is to become the structured communication layer between bedside requests and nurse workflow.

If that layer becomes clearer, multilingual, safety-gated, and operationally trustworthy, it can create real product value without pretending to be a bedside clinical intelligence system.
