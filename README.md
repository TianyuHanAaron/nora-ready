# NORA MVP

NORA stands for Nurse Operations and Response Assistance. This version of the MVP is now a React and Next.js app using the App Router.

It includes:

- a patient bedside app with `General` and `Emergency` modes,
- a nurse dashboard with a prioritized request queue,
- Next.js API route handlers for request creation, queue retrieval, and status updates,
- local persistence for requests and audit history,
- simulated vitals attached to each request,
- rule-first emergency escalation,
- optional AI enrichment through an OpenAI API key.

## Why this MVP is shaped this way

The goal of this build is to validate the workflow safely:

- emergency button sends an immediate critical alert path,
- AI adds translation, summary, and mental-health screening after the request is captured,
- nurse review remains the final authority,
- all requests are logged with timestamps and actions.

## Run locally

Install dependencies:

```bash
npm install
```

Start the Next.js app:

```bash
npm run dev
```

Then open:

- Patient interface: `http://localhost:3000`
- Nurse dashboard: `http://localhost:3000/nurse`

## Optional AI setup

If you want real AI translation and summarization instead of offline heuristic mode, add your key to `.env`:

```bash
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4.1-mini
```

Then start the app normally:

```bash
npm run dev
```

If no API key is set, the app still runs in offline demo mode with rule-based triage and transparent fallback labels.

## Project structure

- `app/page.js`: bedside patient experience
- `app/nurse/page.js`: nurse dashboard
- `app/api/*`: Next.js route handlers
- `components/*`: React client components
- `lib/triage.js`: shared emergency and triage logic
- `lib/store.js`: local JSON persistence
- `data/store.json`: demo request database
- `USER-GUIDE.md`: usage guide for patients and nurses

## MVP workflow

1. Open the patient interface.
2. Enter patient name, room, language, and a request.
3. Choose `General Mode` or `Emergency`.
4. Submit the request.
5. Open the nurse dashboard to watch the queue update.
6. Acknowledge, move in progress, or resolve from the dashboard.

## Safety note

This MVP is a demo for workflow validation. It is not a medical device, does not diagnose, and should not be used in real clinical care without clinical governance, privacy review, and integration hardening.
