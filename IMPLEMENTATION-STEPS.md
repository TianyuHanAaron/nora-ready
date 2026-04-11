# NORA MVP Implementation Steps

This breaks the larger NORA project into concrete build steps and shows what the current Next.js MVP already covers.

## Step 1. Build the safety boundary

Create the core rule that emergency requests must alert staff immediately before any AI processing.

Covered in this Next.js MVP:

- `Emergency` mode becomes `P1 Critical` immediately
- request is stored before enrichment
- audit log records the alert path

## Step 2. Build the patient bedside interface

Create a simple, accessible UI with:

- patient identity fields,
- language field,
- two buttons: `General` and `Emergency`,
- text entry and optional voice input,
- clear confirmation after submit.

Covered in this Next.js MVP:

- bedside React page at `/`
- sample prompts for demo flows
- speech recognition when the browser supports it

## Step 3. Build the nurse dashboard

Create a queue view that helps staff understand context fast.

Covered in this Next.js MVP:

- prioritized request cards
- room and patient details
- translated relay text
- status actions: acknowledge, in progress, resolve
- live polling every few seconds

## Step 4. Add request persistence and audit logging

Make every request traceable.

Covered in this Next.js MVP:

- local JSON storage in `data/store.json`
- audit events for creation, alert dispatch, enrichment, and status changes

## Step 5. Add hybrid triage logic

Use rules for hard-stop safety events and AI for language understanding.

Covered in this Next.js MVP:

- keyword-based emergency and urgent detection
- mental-health risk detection
- simulated vitals snapshot
- optional OpenAI enrichment for translation and summaries
- shared route handlers in the Next.js app router

## Step 6. Add patient reassurance

Patients should know their request was received and what is happening next.

Covered in this Next.js MVP:

- confirmation messages
- voice playback of the acknowledgement
- live status card after submission

## Step 7. Prepare for real integration

Once the workflow is validated, replace demo pieces with hospital-grade integrations.

Next build steps after this MVP:

- connect to real nurse paging
- connect to FHIR or EHR data
- connect to real bedside monitoring
- add authentication and room mapping
- add role-based access and privacy controls
- add model evaluation and safety review
