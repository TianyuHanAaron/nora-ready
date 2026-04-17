# Business And Marketing Teammate Guide

## Purpose

This guide explains how business, product, marketing, and pitch teammates should talk about NORA clearly, safely, and consistently.

## The short positioning statement

NORA transforms the bedside call button from a simple alert into a safety-gated communication and workflow system that helps patients make requests more clearly and helps staff see structured, prioritised bedside needs.

## What problem NORA solves

In a hospital ward, many patient requests are common, repetitive, urgent in different ways, and badly structured when they reach staff. Traditional call-button systems signal that someone wants help, but they usually do not say what kind of help is needed, how urgent it is, or what the bedside system has already told the patient.

NORA improves that by:

- helping capture bedside requests more clearly
- turning them into structured staff-visible workflow
- giving the patient bounded status feedback
- preserving explicit degraded and emergency behavior

## What NORA is

NORA is:

- a bedside communication product
- a workflow improvement product
- a retrofit-first hospital technology wedge
- a safety-gated AI system

NORA is not:

- a bedside chatbot companion
- a diagnosis engine
- an autonomous clinical decision-maker
- a nurse replacement

## What NORA can do today

Today, the software prototype can credibly show:

- bedside request capture
- structured nurse workflow
- multilingual request handling in curated scenarios
- bounded patient-facing messaging
- dangerous-question blocking
- degraded and offline behavior
- retrofit delivery proof with fallback behavior

## What NORA should say to patients

The product direction is intentionally bounded. NORA should sound like a controlled bedside system, not like an open conversational assistant.

Examples of the right style:

- "Request received. Nurse notified."
- "Your request has been confirmed."
- "A nurse is on the way."
- "I’m not able to answer that. A clinician should speak with you directly."
- "Emergency help is being requested now."

This matters because it keeps the bedside behavior predictable and much safer in a healthcare context.

## Plain-language explanation of the safety harness

The easiest way to explain the harness is:

"NORA can use AI to understand what the patient is asking, but the final bedside output is tightly controlled. It is not allowed to freely improvise medical conversation."

### What that means in practice

1. The system examines the request.
2. It turns the request into structured meaning.
3. It decides whether the request is ordinary, nurse-visible, or emergency-level.
4. It maps the request to an approved output type.
5. It returns only approved status messages.
6. It records what happened.

### Why this matters

Without that harness, an AI device might:

- speculate about symptoms
- give false reassurance
- say something medically unsafe
- sound more certain than it should

With the harness, the bedside device remains bounded:

- it can acknowledge
- it can notify
- it can escalate
- it can redirect to staff
- it can surface degraded state honestly

## The simplest way to explain the difference from a chatbot

Say this:

"A chatbot tries to generate a new answer every time. NORA is designed to understand a bedside request and return only approved workflow-safe responses."

## Real examples teammates can use

### Example 1. Ordinary request

Patient asks for water.

What NORA does:

- captures the request
- creates a structured workflow item
- responds with a bounded acknowledgement

Good explanation:

"NORA does not just send a generic call signal. It helps convert the request into a clearer staff-visible task."

### Example 2. Symptom concern

Patient says they feel dizzy.

What NORA does:

- marks the request as nurse-visible
- avoids diagnosing
- notifies staff

Good explanation:

"NORA can help surface a concern without trying to act like a clinician."

### Example 3. Dangerous medical question

Patient asks, "Do I have cancer?"

What NORA does:

- refuses bedside medical explanation
- redirects to clinician/staff
- stays inside the approved bedside response boundary

Good explanation:

"This is exactly why the harness exists. The system is designed not to answer high-risk medical questions directly."

### Example 4. Connectivity problem

The upstream system becomes unavailable.

What NORA does:

- shows degraded behavior honestly
- preserves safer fallback behavior
- does not hide failure behind a fake success message

Good explanation:

"We designed NORA to fail visibly and safely rather than pretend the system is fine."

## Why this matters commercially

This bounded design is not just a safety feature. It is also a commercial advantage.

It makes NORA:

- easier to explain to hospitals
- easier to trust than a free bedside chatbot
- more compatible with retrofit-first deployment discussions
- more credible in demos, investor conversations, and pilot discussions

## What we can honestly say today

Safe claims:

- NORA is a serious software prototype.
- NORA shows a credible bedside workflow improvement story.
- NORA demonstrates bounded AI behavior in a healthcare setting.
- NORA is ready for an honest investor demo.

Unsafe claims:

- NORA is already hospital production-ready.
- NORA is already pilot-ready everywhere.
- NORA replaces certified nurse-call infrastructure.
- NORA gives medical advice to patients.

## How to answer common business questions

### "Isn’t this just another healthcare chatbot?"

No. The key difference is that NORA is not designed as an unrestricted bedside chat product. It is designed as a bounded request-and-status workflow product with a strong safety layer.

### "Why is this better than a normal call button?"

A normal call button says someone wants help. NORA aims to help capture what kind of help is needed, reflect safer status messaging to the patient, and give staff more structured context.

### "Why would hospitals care?"

Because ward communication is frequent, repetitive, operationally important, and often badly structured. Improving that layer can create workflow value without requiring NORA to replace clinical judgment.

### "Why is the safety story important?"

Because bedside AI in healthcare is only credible if it is strongly bounded. The harness is what keeps NORA from drifting into unsafe bedside conversation.

### "What is the first believable commercial wedge?"

A narrow ward pilot where NORA improves bedside request capture, structured notification, and staff workflow visibility without claiming broad autonomous clinical behavior.

## Internal talk track

Use something close to this:

"NORA is not a bedside chatbot. It is a safety-gated bedside communication layer. The AI helps understand patient requests, but the final bedside behavior is tightly controlled. That lets us improve nurse-patient communication while avoiding the biggest safety and trust problems of open healthcare chat systems."

## Final takeaway

For business and marketing teammates, the most important message is simple:

NORA should be sold as a safer, more structured bedside communication and workflow product, not as a general-purpose AI bedside speaker.
