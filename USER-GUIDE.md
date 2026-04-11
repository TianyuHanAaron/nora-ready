# NORA User Guide

NORA stands for Nurse Operations and Response Assistance.

This guide explains how to use the bedside patient interface and the nurse dashboard in the current MVP.

## 1. Start The App

From the project folder:

```bash
npm install
npm run dev
```

Open:

- Patient interface: `http://localhost:3000`
- Nurse dashboard: `http://localhost:3000/nurse`

## 2. Patient Interface

The patient screen is designed like a simple bedside calling system.

It has two main buttons:

- `General`
- `Emergency`

### General button

Use `General` for non-urgent needs such as:

- asking for water, blankets, or help getting comfortable,
- asking hospital questions,
- translation help,
- asking for emotional support,
- asking to speak with staff.

### Emergency button

Use `Emergency` for urgent problems such as:

- chest pain,
- breathing trouble,
- severe pain,
- fall or injury,
- feeling unsafe,
- any situation where a nurse is needed immediately.

## 3. How A Patient Uses It

1. Press and hold the `General` or `Emergency` button.
2. Speak while still holding the button.
3. Release the button when finished.
4. NORA will transcribe the speech and send the request automatically.
5. The screen will show what was received and what happens next.

## 4. What The Patient Will See

After the request is sent, NORA shows:

- the request priority,
- whether it was sent as `General` or `Emergency`,
- the current request status,
- a short AI summary,
- the message relayed to nurses,
- the suggested next action,
- the latest vitals snapshot used in the MVP.

For emergency requests, the message should clearly say that staff were notified immediately.

## 5. Language Support

The patient can speak in their preferred language.

In this MVP:

- the bedside details area includes a `Preferred language` field,
- NORA uses that field to set speech recognition behavior,
- if an OpenAI API key is configured, NORA can enrich the request with stronger AI translation and summarization,
- without an API key, the app still runs in demo mode with rule-based behavior.

## 6. If Microphone Input Does Not Work

Some browsers do not support live speech recognition.

If that happens:

- NORA will show a fallback text input area,
- the user can type the request instead,
- the request can still be sent as `General` or `Emergency`.

Also make sure:

- the browser has microphone permission,
- the device microphone is working,
- the button is held down while speaking.

## 7. Bedside Details

The patient screen is intentionally minimal.

If needed, use `Edit bedside details` to change:

- patient name,
- room number,
- preferred language.

These details help NORA attach context to the request, but they are hidden by default so the main interaction stays simple.

## 8. Nurse Dashboard

Open the nurse dashboard at:

`http://localhost:3000/nurse`

The dashboard shows:

- all patient requests,
- request priority,
- room and patient information,
- transcript and English relay,
- AI summary,
- recommended action,
- mental-health indicators,
- vitals snapshot,
- audit history.

## 9. How Nurses Use It

1. Open the dashboard.
2. Review requests at the top of the queue first.
3. Look for `P1 Critical` items first.
4. Read the patient statement, summary, and recommended action.
5. Use the action buttons to update the request:
   - `Acknowledge`
   - `In progress`
   - `Resolve`
6. Optionally enter the nurse name in the `Assign updates as` field.

## 10. Priority Meaning

NORA uses these priority levels:

- `P1 Critical`: immediate attention needed
- `P2 Urgent`: should be reviewed very soon
- `P3 Routine`: normal nurse workflow
- `P4 Self-service`: low-risk informational request

## 11. Important Safety Note

This MVP is a demo for workflow validation.

It is not a medical device and should not be used as real clinical software without:

- clinical review,
- privacy review,
- hospital approval,
- real integration and testing.

NORA helps capture and triage requests, but it does not replace nurses or doctors.
