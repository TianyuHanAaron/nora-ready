# Vendor Integration Boundaries

Status: Draft v0.1
Owner: Integration Engineering
Last updated: 2026-04-15

## Purpose

This document defines what NORA Bridge may and may not do when integrating with hospital workflow systems, nurse-call vendors, middleware, or future standards-based interfaces.

## Binding boundaries

NORA v1 must not:

- claim universal compatibility with all nurse-call vendors
- write directly to the EHR
- bypass hospital-approved integration channels
- replace certified nurse-call equipment
- allow red-zone escalation to depend on LLM completion
- let adapter-specific payload transforms remove safety-critical fields from upstream task context

## Approved categories of integration

Potentially approved during pilots:

1. Dashboard delivery
   - NORA-owned nurse dashboard
   - internal operator queue

2. Approved webhook delivery
   - hospital middleware
   - secure internal event receiver
   - task orchestration layer approved by hospital IT

3. Mock nurse-call simulator
   - demo only
   - testing only
   - not a production claim of live vendor support

4. Manual export
   - reviewed human-operated fallback
   - early pilot workflow where digital integration is still pending

5. HL7/FHIR placeholder
   - planning boundary only
   - no production delivery in current implementation

## Non-approved categories in v1

Not permitted for first design:

- direct bedside-to-EHR events
- autonomous order entry
- medication administration routing
- diagnosis or treatment messaging
- vendor reverse engineering without approval
- unsupported integration into life-safety systems

## Site approval checklist

Before enabling any live adapter at a site:

- hospital IT approves network path
- security approves auth model and secret handling
- nursing operations approves task semantics
- compliance/privacy stakeholders approve retained fields
- site owner approves downtime and fallback runbook
- support ownership is documented

## Payload transformation rules

Adapter payloads may add channel-specific fields such as:

- target URL
- route or queue name
- external priority mapping
- interface metadata

Adapter payloads may not remove or obscure:

- `correlationId`
- `nurseTaskId`
- original patient wording
- AI-assisted summary
- zone
- safety reason
- recommended action
- delivery outcome

## HL7/FHIR boundary stance

The `hl7_fhir_placeholder` adapter exists so the architecture acknowledges future standards work without allowing scope creep.

Current stance:

- no direct EHR writeback
- no claim that FHIR is already integrated
- no claim that nurse-call vendors can be reached through FHIR without site review
- any future HL7/FHIR work requires a new adapter design, mapping review, security review, and likely a separate ADR

## Nurse-call vendor boundary

NORA Bridge may support nurse-call pilots only when one of the following is true:

- vendor provides an approved interface
- hospital middleware is already approved to intermediate the connection
- site uses a supervised human-operated export or operator workflow

NORA Bridge must not imply that a simulator equals certified device interoperability.

## Operational boundary for red events

For red events:

- bridge may attempt approved digital escalation path
- failures must be logged and surfaced
- deterministic fallback must execute
- fallback must not be hidden from operators
- hospital runbook must specify who acts on fallback artifacts

## Recommended commercial phrasing

Use:

- adapter-based retrofit architecture
- approved workflow channels
- site-specific pilot integration
- deterministic fallback and audit trail

Avoid:

- universal vendor support
- EHR integration out of the box
- nurse-call replacement
- autonomous emergency handling
